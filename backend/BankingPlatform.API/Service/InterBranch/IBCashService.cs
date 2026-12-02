using BankingPlatform.API.Common;
using BankingPlatform.API.DTO;
using BankingPlatform.API.DTO.InterBranch;
using BankingPlatform.API.DTO.Voucher;
using BankingPlatform.API.Services;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.Miscalleneous;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Service.InterBranch
{
    public class IBCashService
    {
        private readonly BankingDbContext _context;
        private readonly CommonFunctions _commonfunctions;
        private readonly MemberService _memberService;

        public IBCashService(BankingDbContext context, CommonFunctions commonfunctions, MemberService memberService)
        {
            _context = context;
            _commonfunctions = commonfunctions;
            _memberService = memberService;
        }

        // ── Step 1 — Source branch initiates (always BranchToBranch) ────────────
        // Dr: IB-Ref account (source branch's HO reference — from otherbranchaccounts)
        // Cr: Cash in Hand
        public async Task<(bool success, string message, int ibVoucherId)> CreateStep1Async(IBCashStep1DTO dto)
        {
            if (dto.Amount <= 0)
                return (false, "Amount must be greater than zero.", 0);
            if (dto.DestBrId == dto.BrId)
                return (false, "Destination branch cannot be the same as the source branch.", 0);

            // Validate DrAccId is a configured IB reference account for this branch
            var refAcc = await _context.otherbranchaccounts
                .FirstOrDefaultAsync(x => x.BrId == dto.BrId && x.AccId == dto.DrAccId);
            if (refAcc == null)
                return (false, "Debit account is not a configured reference account for this branch.", 0);

            var drAcc = await _context.accountmaster
                .FirstOrDefaultAsync(x => x.ID == dto.DrAccId && x.BranchId == dto.BrId);
            if (drAcc == null)
                return (false, "IB reference (debit) account not found at source branch.", 0);

            var crAcc = await _context.accountmaster
                .FirstOrDefaultAsync(x => x.ID == dto.CrAccId && x.BranchId == dto.BrId);
            if (crAcc == null)
                return (false, "Cash (credit) account not found at source branch.", 0);

            var destBranch = await _context.branchmaster.FirstOrDefaultAsync(x => x.id == dto.DestBrId);
            if (destBranch == null)
                return (false, "Destination branch not found.", 0);

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                int branchId = dto.BrId;
                DateTime voucherDate = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Unspecified);
                DateTime valueDate   = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Utc);
                string narration = dto.Narration ?? $"IB Cash Voucher — {branchId} to {dto.DestBrId}";
                string userId    = dto.UserId ?? _commonfunctions.GetCurrentUserId() ?? "0";

                using var _vrLease = await _commonfunctions.ReserveVoucherNoAsync(branchId, voucherDate);

                int nextVrNo = _vrLease.VoucherNo;
                bool isAutoVerification = await _commonfunctions.IsAutoVerification(branchId);
                string voucherStatus = isAutoVerification ? "V" : "A";

                var voucherDTO = new VoucherDTO
                {
                    ActualTime       = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                    VoucherDate      = voucherDate,
                    AddedBy          = int.Parse(userId),
                    BrID             = branchId,
                    ModifiedBy       = 0,
                    VerifiedBy       = isAutoVerification ? int.Parse(userId) : 0,
                    VoucherNarration = narration,
                    OtherBrID        = 0,
                    VoucherNo        = nextVrNo,
                    VoucherStatus    = voucherStatus,
                    VoucherType      = (int)Enums.VoucherType.InterBranch,
                    VoucherSubType   = (int)Enums.VoucherSubType.IBBrCashStep1,
                    TotalDebit       = dto.Amount,
                    DebitAccountId   = dto.DrAccId,
                    CreditAccountId  = dto.CrAccId,
                };

                var voucherEntity = _memberService.MapToEntity(voucherDTO);
                await _context.voucher.AddAsync(voucherEntity);
                await _context.SaveChangesAsync();

                long drHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(dto.DrAccId, branchId);
                long crHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(dto.CrAccId, branchId);

                int row = 1;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(
                        drHeadCode, dto.DrAccId, branchId,
                        Enums.VoucherStatus.Dr.ToString(), narration,
                        dto.Amount, voucherStatus, valueDate, "Dr", voucherEntity.Id, row));
                row++;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(
                        crHeadCode, dto.CrAccId, branchId,
                        Enums.VoucherStatus.Cr.ToString(), narration,
                        dto.Amount, voucherStatus, valueDate, "Cr", voucherEntity.Id, row));
                await _context.SaveChangesAsync();

                DateTime.TryParse(dto.WorkingDate, out DateTime parsedWorkingDate);

                var ibRecord = new InterBranchVoucher
                {
                    VoucherType  = "IBCash",
                    FlowType     = "BranchToBranch",
                    Amount       = dto.Amount,
                    Narration    = narration,
                    EntryDate    = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                    Status       = "Pending",
                    FromBrId     = dto.BrId,
                    DestBrId     = dto.DestBrId,
                    DestAccId    = 0,
                    DestAccNo    = "",
                    DestAccName  = destBranch.branchmaster_name,
                    DestMemberId = null,

                    Step1VoucherId   = voucherEntity.Id,
                    Step1BrId        = dto.BrId,
                    Step1DrAccId     = dto.DrAccId,
                    Step1DrAccName   = drAcc.AccountName,
                    Step1DrHeadCode  = drHeadCode,
                    Step1CrAccId     = dto.CrAccId,
                    Step1CrAccName   = crAcc.AccountName,
                    Step1CrHeadCode  = crHeadCode,
                    Step1Date        = voucherDate,
                    Step1WorkingDate = parsedWorkingDate == default ? voucherDate : parsedWorkingDate,
                    Step1UserId      = userId,
                };

                await _context.interbranchvoucher.AddAsync(ibRecord);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return (true, "IB Cash Voucher recorded successfully.", ibRecord.Id);
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return (false, ex.Message ?? "An error occurred while saving the IB cash voucher.", 0);
            }
        }

        // ── Step 2 — HO settles ───────────────────────────────────────────────────
        // Dr: HO's ref account for source branch (from otherbranchaccounts)
        // Cr: HO's ref account for destination branch (from otherbranchaccounts)
        public async Task<(bool success, string message)> CreateHOSettlementAsync(int ibVoucherId, IBCashStep2DTO dto)
        {
            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var ibRecord = await _context.interbranchvoucher
                    .FromSqlInterpolated($"SELECT * FROM interbranchvoucher WHERE id = {ibVoucherId} FOR UPDATE")
                    .FirstOrDefaultAsync();
                if (ibRecord == null)
                    return (false, "IB Cash Voucher not found.");
                if (ibRecord.VoucherType != "IBCash")
                    return (false, "This voucher is not an IB Cash voucher.");
                if (ibRecord.Step2VoucherId.HasValue)
                    return (false, "HO has already settled this voucher.");

                // Dr = HO's reference for the source branch
                var drMapping = await _context.otherbranchaccounts
                    .FirstOrDefaultAsync(x => x.BrId == dto.HoBrId && x.OtherBrId == ibRecord.FromBrId);
                if (drMapping == null)
                    return (false, $"No reference account configured at HO for source branch (ID {ibRecord.FromBrId}).");

                // Cr = HO's reference for the destination branch
                var crMapping = await _context.otherbranchaccounts
                    .FirstOrDefaultAsync(x => x.BrId == dto.HoBrId && x.OtherBrId == ibRecord.DestBrId);
                if (crMapping == null)
                    return (false, $"No reference account configured at HO for destination branch (ID {ibRecord.DestBrId}).");

                var drAcc = await _context.accountmaster.FirstOrDefaultAsync(x => x.ID == drMapping.AccId && x.BranchId == dto.HoBrId);
                var crAcc = await _context.accountmaster.FirstOrDefaultAsync(x => x.ID == crMapping.AccId && x.BranchId == dto.HoBrId);
                if (drAcc == null || crAcc == null)
                    return (false, "One or more reference accounts not found at HO.");

                int branchId = dto.HoBrId;
                DateTime voucherDate = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
                DateTime valueDate   = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Utc);
                string narration = !string.IsNullOrWhiteSpace(dto.Narration)
                    ? dto.Narration
                    : ibRecord.Narration ?? $"IB Cash Settlement — Br{ibRecord.FromBrId} → Br{ibRecord.DestBrId}";
                string userId = dto.UserId ?? _commonfunctions.GetCurrentUserId() ?? "0";

                using var _vrLease = await _commonfunctions.ReserveVoucherNoAsync(branchId, voucherDate);

                int nextVrNo = _vrLease.VoucherNo;
                bool isAutoVerification = await _commonfunctions.IsAutoVerification(branchId);
                string voucherStatus = isAutoVerification ? "V" : "A";

                var voucherDTO = new VoucherDTO
                {
                    ActualTime       = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                    VoucherDate      = voucherDate,
                    AddedBy          = int.Parse(userId),
                    BrID             = branchId,
                    ModifiedBy       = 0,
                    VerifiedBy       = isAutoVerification ? int.Parse(userId) : 0,
                    VoucherNarration = narration,
                    OtherBrID        = 0,
                    VoucherNo        = nextVrNo,
                    VoucherStatus    = voucherStatus,
                    VoucherType      = (int)Enums.VoucherType.InterBranch,
                    VoucherSubType   = (int)Enums.VoucherSubType.IBBrCashHOStep2,
                    TotalDebit       = ibRecord.Amount,
                    DebitAccountId   = drMapping.AccId,
                    CreditAccountId  = crMapping.AccId,
                };

                var voucherEntity = _memberService.MapToEntity(voucherDTO);
                await _context.voucher.AddAsync(voucherEntity);
                await _context.SaveChangesAsync();

                long drHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(drMapping.AccId, branchId);
                long crHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(crMapping.AccId, branchId);

                int row = 1;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(drHeadCode, drMapping.AccId, branchId,
                        Enums.VoucherStatus.Dr.ToString(), narration, ibRecord.Amount, voucherStatus, valueDate, "Dr", voucherEntity.Id, row));
                row++;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(crHeadCode, crMapping.AccId, branchId,
                        Enums.VoucherStatus.Cr.ToString(), narration, ibRecord.Amount, voucherStatus, valueDate, "Cr", voucherEntity.Id, row));
                await _context.SaveChangesAsync();

                DateTime.TryParse(dto.WorkingDate, out DateTime parsedWorkingDate);

                ibRecord.Status           = ibRecord.Step3VoucherId.HasValue ? "Completed" : "HOConfirmed";
                ibRecord.Step2VoucherId   = voucherEntity.Id;
                ibRecord.Step2BrId        = branchId;
                ibRecord.Step2DrAccId     = drMapping.AccId;
                ibRecord.Step2DrAccName   = drAcc.AccountName;
                ibRecord.Step2DrHeadCode  = drHeadCode;
                ibRecord.Step2CrAccId     = crMapping.AccId;
                ibRecord.Step2CrAccName   = crAcc.AccountName;
                ibRecord.Step2CrHeadCode  = crHeadCode;
                ibRecord.Step2Date        = voucherDate;
                ibRecord.Step2WorkingDate = parsedWorkingDate == default ? voucherDate : parsedWorkingDate;
                ibRecord.Step2UserId      = userId;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
                return (true, "HO Cash settlement confirmed successfully.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return (false, ex.Message ?? "An error occurred during HO cash settlement.");
            }
        }

        // ── Step 3 — Destination branch completes ────────────────────────────────
        // Dr: user-selected General account (AccountType = 3) at dest branch
        // Cr: dest branch's HO reference account (from otherbranchaccounts)
        public async Task<(bool success, string message)> CompleteStep3Async(int ibVoucherId, IBCashStep3DTO dto)
        {
            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var ibRecord = await _context.interbranchvoucher
                    .FromSqlInterpolated($"SELECT * FROM interbranchvoucher WHERE id = {ibVoucherId} FOR UPDATE")
                    .FirstOrDefaultAsync();
                if (ibRecord == null)
                    return (false, "IB Cash Voucher not found.");
                if (ibRecord.VoucherType != "IBCash")
                    return (false, "This voucher is not an IB Cash voucher.");
                if (ibRecord.DestBrId != dto.DestBrId)
                    return (false, "This branch is not the destination branch for this voucher.");
                if (ibRecord.Step3VoucherId.HasValue)
                    return (false, "This voucher has already been completed at the destination branch.");

                // Validate Dr account: must be a General account (AccountType = 3) at dest branch
                var drAcc = await _context.accountmaster
                    .FirstOrDefaultAsync(x => x.ID == dto.DrAccId && x.BranchId == dto.DestBrId);
                if (drAcc == null)
                    return (false, "Debit account not found at the destination branch.");
                if (drAcc.AccTypeId != (int)Enums.AccountTypes.General)
                    return (false, "Debit account must be a General account (Account Type 3).");

                // Cr = dest branch's HO reference account
                // Look up: otherbranchaccounts where BrId=DestBr, OtherBrId=HO
                // For BranchToBranch, the source (Step1) branch's HO is identified via Step2BrId.
                // If Step2 not yet done, we find the HO from otherbranchaccounts for this branch.
                int hoBrId = ibRecord.Step2BrId ?? 0;
                OtherBranchAccount? crMapping = null;

                if (hoBrId > 0)
                {
                    crMapping = await _context.otherbranchaccounts
                        .FirstOrDefaultAsync(x => x.BrId == dto.DestBrId && x.OtherBrId == hoBrId);
                }

                if (crMapping == null)
                {
                    // Step 2 not done yet — look up any configured reference account for this branch
                    crMapping = await _context.otherbranchaccounts
                        .FirstOrDefaultAsync(x => x.BrId == dto.DestBrId);
                    if (crMapping == null)
                        return (false, "No HO reference account configured for this branch.");
                }

                var crAcc = await _context.accountmaster
                    .FirstOrDefaultAsync(x => x.ID == crMapping.AccId && x.BranchId == dto.DestBrId);
                if (crAcc == null)
                    return (false, "HO reference (credit) account not found at destination branch.");

                int branchId = dto.DestBrId;
                DateTime voucherDate = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
                DateTime valueDate   = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Utc);
                string narration = !string.IsNullOrWhiteSpace(dto.Narration)
                    ? dto.Narration
                    : ibRecord.Narration ?? $"IB Cash — received from {ibRecord.FromBrId}";
                string userId = dto.UserId ?? _commonfunctions.GetCurrentUserId() ?? "0";

                using var _vrLease = await _commonfunctions.ReserveVoucherNoAsync(branchId, voucherDate);

                int nextVrNo = _vrLease.VoucherNo;
                bool isAutoVerification = await _commonfunctions.IsAutoVerification(branchId);
                string voucherStatus = isAutoVerification ? "V" : "A";

                var voucherDTO = new VoucherDTO
                {
                    ActualTime       = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                    VoucherDate      = voucherDate,
                    AddedBy          = int.Parse(userId),
                    BrID             = branchId,
                    ModifiedBy       = 0,
                    VerifiedBy       = isAutoVerification ? int.Parse(userId) : 0,
                    VoucherNarration = narration,
                    OtherBrID        = 0,
                    VoucherNo        = nextVrNo,
                    VoucherStatus    = voucherStatus,
                    VoucherType      = (int)Enums.VoucherType.InterBranch,
                    VoucherSubType   = (int)Enums.VoucherSubType.IBBrCashStep3,
                    TotalDebit       = ibRecord.Amount,
                    DebitAccountId   = dto.DrAccId,
                    CreditAccountId  = crMapping.AccId,
                };

                var voucherEntity = _memberService.MapToEntity(voucherDTO);
                await _context.voucher.AddAsync(voucherEntity);
                await _context.SaveChangesAsync();

                long drHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(dto.DrAccId, branchId);
                long crHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(crMapping.AccId, branchId);

                int row = 1;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(drHeadCode, dto.DrAccId, branchId,
                        Enums.VoucherStatus.Dr.ToString(), narration, ibRecord.Amount, voucherStatus, valueDate, "Dr", voucherEntity.Id, row));
                row++;
                await _context.vouchercreditdebitdetails.AddAsync(
                    _memberService.voucherCreditDebitDetails(crHeadCode, crMapping.AccId, branchId,
                        Enums.VoucherStatus.Cr.ToString(), narration, ibRecord.Amount, voucherStatus, valueDate, "Cr", voucherEntity.Id, row));
                await _context.SaveChangesAsync();

                DateTime.TryParse(dto.WorkingDate, out DateTime parsedWorkingDate);

                ibRecord.Status           = ibRecord.Step2VoucherId.HasValue ? "Completed" : "BranchCompleted";
                ibRecord.Step3VoucherId   = voucherEntity.Id;
                ibRecord.Step3BrId        = branchId;
                ibRecord.Step3DrAccId     = dto.DrAccId;
                ibRecord.Step3DrAccName   = drAcc.AccountName;
                ibRecord.Step3DrHeadCode  = drHeadCode;
                ibRecord.Step3CrAccId     = crMapping.AccId;
                ibRecord.Step3CrAccName   = crAcc.AccountName;
                ibRecord.Step3CrHeadCode  = crHeadCode;
                ibRecord.Step3Date        = voucherDate;
                ibRecord.Step3WorkingDate = parsedWorkingDate == default ? voucherDate : parsedWorkingDate;
                ibRecord.Step3UserId      = userId;

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
                return (true, "IB Cash Voucher completed successfully at destination branch.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return (false, ex.Message ?? "An error occurred while completing the IB cash voucher.");
            }
        }

        // ── Queries ───────────────────────────────────────────────────────────────

        public async Task<List<IBVoucherListDTO>> GetIncomingForBranchAsync(int brId)
        {
            var records = await _context.interbranchvoucher
                .Where(x => x.VoucherType == "IBCash"
                         && x.DestBrId == brId
                         && x.Step3VoucherId == null
                         && x.Status != "Completed")
                .OrderByDescending(x => x.EntryDate)
                .ToListAsync();

            return records.Select(MapToListDTO).ToList();
        }

        public async Task<List<IBVoucherListDTO>> GetPendingForHOAsync(int hoBrId)
        {
            var hoMappedBrIds = await _context.otherbranchaccounts
                .Where(x => x.BrId == hoBrId)
                .Select(x => x.OtherBrId)
                .ToListAsync();

            var records = await _context.interbranchvoucher
                .Where(x => x.VoucherType == "IBCash"
                         && x.Step2VoucherId == null
                         && x.Status != "Completed"
                         && hoMappedBrIds.Contains(x.FromBrId)
                         && hoMappedBrIds.Contains(x.DestBrId))
                .OrderByDescending(x => x.EntryDate)
                .ToListAsync();

            return records.Select(r =>
            {
                var dto = MapToListDTO(r);
                // HO Step 2: Dr=Source-Ref, Cr=Dest-Ref
                dto.Step2DrAccName = $"[{r.FromBrId}] Source Ref A/c";
                dto.Step2CrAccName = $"[{r.DestBrId}] Dest Ref A/c";
                return dto;
            }).ToList();
        }

        public async Task<IBNotificationDTO> GetNotificationsAsync(int brId)
        {
            var hoMappedBrIds = await _context.otherbranchaccounts
                .Where(x => x.BrId == brId)
                .Select(x => x.OtherBrId)
                .ToListAsync();

            var incoming = await _context.interbranchvoucher
                .Where(x => x.VoucherType == "IBCash"
                         && x.DestBrId == brId
                         && x.Step3VoucherId == null
                         && x.Status != "Completed")
                .ToListAsync();

            var pendingHO = await _context.interbranchvoucher
                .Where(x => x.VoucherType == "IBCash"
                         && x.Step2VoucherId == null
                         && x.Status != "Completed"
                         && hoMappedBrIds.Contains(x.FromBrId)
                         && hoMappedBrIds.Contains(x.DestBrId))
                .ToListAsync();

            var items = incoming.Select(x => new IBNotificationItemDTO
            {
                Id          = x.Id,
                Type        = "incoming",
                VoucherType = x.VoucherType,
                Amount      = x.Amount,
                FromBrName  = x.FromBrId.ToString(),
                DestBrName  = x.DestBrId.ToString(),
                DestAccName = x.DestAccName,
            })
            .Concat(pendingHO.Select(x => new IBNotificationItemDTO
            {
                Id          = x.Id,
                Type        = "pendingHO",
                VoucherType = x.VoucherType,
                Amount      = x.Amount,
                FromBrName  = x.FromBrId.ToString(),
                DestBrName  = x.DestBrId.ToString(),
                DestAccName = x.DestAccName,
            }))
            .ToList();

            return new IBNotificationDTO
            {
                IncomingCount  = incoming.Count,
                PendingHOCount = pendingHO.Count,
                Items          = items,
            };
        }

        private static IBVoucherListDTO MapToListDTO(InterBranchVoucher r) => new()
        {
            Id              = r.Id,
            VoucherType     = r.VoucherType,
            FlowType        = r.FlowType,
            Amount          = r.Amount,
            Narration       = r.Narration,
            EntryDate       = r.EntryDate,
            Status          = r.Status,
            FromBrId        = r.FromBrId,
            DestBrId        = r.DestBrId,
            DestAccId       = r.DestAccId,
            DestAccNo       = r.DestAccNo ?? "",
            DestAccName     = r.DestAccName,
            Step1DrAccName  = r.Step1DrAccName,
            Step1CrAccName  = r.Step1CrAccName,
            Step2VoucherId  = r.Step2VoucherId,
            Step2DrAccName  = r.Step2DrAccName,
            Step2CrAccName  = r.Step2CrAccName,
            Step3VoucherId  = r.Step3VoucherId,
            Step3DrAccName  = r.Step3DrAccName,
            Step3CrAccName  = r.Step3CrAccName,
        };
    }
}
