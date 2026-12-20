using BankingPlatform.API.Common;
using BankingPlatform.API.Common.CommonFunctions;
using BankingPlatform.API.DTO.Salary;
using BankingPlatform.API.DTO.Voucher;
using BankingPlatform.API.Services;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.Salary;
using BankingPlatform.Infrastructure.Models.voucher;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Service.Salary
{
    public class SalaryCreationService
    {
        private readonly BankingDbContext _db;
        private readonly CommonFunctions _commonfunctions;
        private readonly MemberService _memberService;

        public SalaryCreationService(BankingDbContext db, CommonFunctions commonfunctions, MemberService memberService)
        {
            _db = db;
            _commonfunctions = commonfunctions;
            _memberService = memberService;
        }

        // ── Formula engine — resolve one employee's salary ────────────────────

        public async Task<SalaryCreationResponseDTO?> GetSalaryCreationDataAsync(SalaryCreationRequestDTO req)
        {
            if (!DateTime.TryParse(req.SalaryDate, out var salaryDate)) return null;
            if (!DateTime.TryParse(req.DateFrom, out var dateFrom)) return null;
            if (!DateTime.TryParse(req.DateTo, out var dateTo)) return null;

            int daysInMonth = (int)(dateTo - dateFrom).TotalDays + 1;

            var emp = await _db.employeemaster.AsNoTracking()
                .FirstOrDefaultAsync(x => x.id == req.EmpId && x.branchid == req.BranchId);
            if (emp == null) return null;

            var desig = emp.designationid > 0
                ? await _db.employeedesignation.AsNoTracking()
                    .FirstOrDefaultAsync(x => x.id == emp.designationid && x.branchid == req.BranchId)
                : null;

            var settings = await _db.payrollsettings.AsNoTracking()
                .FirstOrDefaultAsync(x => x.branchid == req.BranchId);

            var ptSlabs = await _db.payrollptslab.AsNoTracking()
                .Where(x => x.branchid == req.BranchId)
                .OrderBy(x => x.seqno).ToListAsync();

            var allComponents = await _db.salarycomponent.AsNoTracking()
                .Where(x => x.branchid == req.BranchId)
                .OrderBy(x => x.seqno).ToListAsync();

            // Attendance for the salary month
            var attMonth = new DateTime(dateFrom.Year, dateFrom.Month, 1);
            var attendance = await _db.employeeattendance.AsNoTracking()
                .FirstOrDefaultAsync(x => x.branchid == req.BranchId && x.empid == req.EmpId
                    && x.attmonth.Year == attMonth.Year && x.attmonth.Month == attMonth.Month);

            decimal lwpDays  = attendance?.lwp  ?? 0;
            decimal elDays   = attendance?.el   ?? 0;
            decimal clDays   = attendance?.cl   ?? 0;
            decimal mlslDays = attendance?.mlsl ?? 0;
            int workingDays  = daysInMonth; // could be customised via settings.startdayofmonth

            // Employee-wise fixed amounts: latest date <= salaryDate per component
            var empWiseAmounts = await _db.salarycompempwise.AsNoTracking()
                .Where(x => x.branchid == req.BranchId && x.empid == req.EmpId && x.date <= salaryDate)
                .ToListAsync();

            var empAmountByComp = empWiseAmounts
                .GroupBy(x => x.compid)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.date).First());

            // ── Evaluate formulas in seqno order ─────────────────────────────
            // resolvedAmounts[compId] = final amount for that component
            var resolvedAmounts = new Dictionary<int, decimal>();

            var lines    = new List<SalaryComponentLineDTO>();
            var erLines  = new List<SalaryComponentLineDTO>();

            foreach (var comp in allComponents)
            {
                decimal amount     = 0;
                bool autoCalc      = false;
                string formulaType = string.IsNullOrWhiteSpace(comp.formulatype) ? "FIXED" : comp.formulatype;

                switch (formulaType)
                {
                    case "FIXED":
                    default:
                        if (empAmountByComp.TryGetValue(comp.id, out var empAmt))
                            amount = empAmt.isactive == 1 ? empAmt.amount : 0;
                        break;

                    case "PERCENT_OF":
                        // % of a specific base component
                        if (comp.formulabasecompid.HasValue
                            && resolvedAmounts.TryGetValue(comp.formulabasecompid.Value, out var baseAmt))
                        {
                            amount    = Math.Round(baseAmt * comp.formulaperc / 100m, 2);
                            autoCalc  = true;
                        }
                        break;

                    case "GROSS_PERCENT":
                        // % of total earnings computed so far (special allowance pattern)
                        decimal grossSoFar = GetEarningsTotal(resolvedAmounts, allComponents);
                        amount   = Math.Round(grossSoFar * comp.formulaperc / 100m, 2);
                        autoCalc = true;
                        break;

                    case "LWP_DEDUCT":
                        // (base component / working days) × LWP days
                        if (comp.formulabasecompid.HasValue
                            && resolvedAmounts.TryGetValue(comp.formulabasecompid.Value, out var lwpBase)
                            && workingDays > 0 && lwpDays > 0)
                        {
                            amount   = Math.Round(lwpBase / workingDays * lwpDays, 2);
                            autoCalc = true;
                        }
                        break;

                    case "PF_EMP":
                    case "PF_ER":
                    {
                        decimal pfBasis = 0;
                        if (comp.formulabasecompid.HasValue
                            && resolvedAmounts.TryGetValue(comp.formulabasecompid.Value, out var pfBase))
                        {
                            decimal ceiling = settings?.maxsalaryforpf ?? 15000m;
                            pfBasis = Math.Min(pfBase, ceiling);
                        }
                        amount   = Math.Round(pfBasis * 12m / 100m, 2);
                        autoCalc = true;
                        break;
                    }

                    case "ESIC_EMP":
                    {
                        decimal gross     = GetEarningsTotal(resolvedAmounts, allComponents);
                        decimal esicLimit = settings?.esiclimit ?? 21000m;
                        if (gross <= esicLimit && gross > 0)
                        {
                            amount   = Math.Round(gross * 0.75m / 100m, 2);
                            autoCalc = true;
                        }
                        break;
                    }

                    case "ESIC_ER":
                    {
                        decimal gross     = GetEarningsTotal(resolvedAmounts, allComponents);
                        decimal esicLimit = settings?.esiclimit ?? 21000m;
                        decimal erPerc    = settings?.employeresicperc ?? 3.25m;
                        if (gross <= esicLimit && gross > 0)
                        {
                            amount   = Math.Round(gross * erPerc / 100m, 2);
                            autoCalc = true;
                        }
                        break;
                    }

                    case "PT":
                    {
                        decimal gross = GetEarningsTotal(resolvedAmounts, allComponents);
                        var slab = ptSlabs.FirstOrDefault(s => gross >= s.fromamt
                            && (s.toamt == 0 || gross <= s.toamt));
                        amount   = slab?.ptamt ?? 0;
                        autoCalc = true;
                        break;
                    }
                }

                resolvedAmounts[comp.id] = amount;

                var line = new SalaryComponentLineDTO
                {
                    ComponentId            = comp.id,
                    Name                   = comp.description,
                    Alias                  = comp.alias,
                    IsActive               = (short)(amount > 0 || formulaType == "FIXED" ? 1 : 0),
                    Amount                 = amount,
                    AccId                  = comp.accid,
                    ComponentType          = comp.type,
                    IsDeduction            = comp.isdeduction,
                    IsEmployerContribution = comp.isemployercontribution,
                    FormulaType            = formulaType,
                    IsAutoCalculated       = autoCalc,
                    IsEditable             = autoCalc ? (short)0 : comp.iseditable,
                };

                if (comp.isemployercontribution == 1)
                    erLines.Add(line);
                else
                    lines.Add(line);
            }

            return new SalaryCreationResponseDTO
            {
                EmpId                = emp.id,
                EmployeeName         = $"{emp.firstname} {emp.lastname}".Trim(),
                DesignationName      = desig?.description ?? "",
                EmpType              = emp.emptype,
                DaysInMonth          = daysInMonth,
                WorkingDays          = workingDays,
                LwpDays              = lwpDays,
                ElDays               = elDays,
                ClDays               = clDays,
                MlslDays             = mlslDays,
                Components           = lines,
                EmployerContributions = erLines,
            };
        }

        // ── Bulk: preview all active employees for a month ────────────────────

        public async Task<BulkSalaryPreviewResponseDTO> GetBulkSalaryPreviewAsync(BulkSalaryCreationRequestDTO req)
        {
            if (!DateTime.TryParse(req.SalaryMonth, out var monthDate))
                throw new ArgumentException("Invalid salary month.");

            var dateFrom   = new DateTime(monthDate.Year, monthDate.Month, 1);
            var dateTo     = new DateTime(monthDate.Year, monthDate.Month,
                                DateTime.DaysInMonth(monthDate.Year, monthDate.Month));
            var salaryDate = dateTo.ToString("yyyy-MM-dd");

            var employees = await _db.employeemaster.AsNoTracking()
                .Where(x => x.branchid == req.BranchId && x.status == 1 && !x.isleave)
                .OrderBy(x => x.code)
                .ToListAsync();

            var rows = new List<BulkSalaryPreviewRowDTO>();
            foreach (var emp in employees)
            {
                var singleReq = new SalaryCreationRequestDTO
                {
                    BranchId   = req.BranchId,
                    EmpId      = emp.id,
                    SalaryDate = salaryDate,
                    DateFrom   = dateFrom.ToString("yyyy-MM-dd"),
                    DateTo     = dateTo.ToString("yyyy-MM-dd"),
                };
                var detail = await GetSalaryCreationDataAsync(singleReq);
                if (detail == null) continue;

                decimal totalGross = detail.Components
                    .Where(c => c.IsDeduction == 0 && c.IsEmployerContribution == 0 && c.IsActive == 1)
                    .Sum(c => c.Amount);
                decimal totalDeduction = detail.Components
                    .Where(c => c.IsDeduction == 1 && c.IsEmployerContribution == 0 && c.IsActive == 1)
                    .Sum(c => c.Amount);
                decimal totalEmployerCost = detail.EmployerContributions
                    .Where(c => c.IsActive == 1)
                    .Sum(c => c.Amount);
                decimal netPay = totalGross - totalDeduction;

                var desig = emp.designationid > 0
                    ? await _db.employeedesignation.AsNoTracking()
                        .FirstOrDefaultAsync(x => x.id == emp.designationid && x.branchid == req.BranchId)
                    : null;

                rows.Add(new BulkSalaryPreviewRowDTO
                {
                    EmpId            = emp.id,
                    EmpCode          = emp.code,
                    EmpName          = $"{emp.firstname} {emp.lastname}".Trim(),
                    Designation      = desig?.description ?? "",
                    TotalGross       = totalGross,
                    TotalDeduction   = totalDeduction,
                    TotalEmployerCost = totalEmployerCost,
                    NetPay           = netPay,
                    LwpDays          = detail.LwpDays,
                    Detail           = detail,
                });
            }

            return new BulkSalaryPreviewResponseDTO
            {
                SalaryMonth      = dateFrom.ToString("MMMM yyyy"),
                Rows             = rows,
                TotalGross       = rows.Sum(r => r.TotalGross),
                TotalDeduction   = rows.Sum(r => r.TotalDeduction),
                TotalNetPay      = rows.Sum(r => r.NetPay),
                TotalEmployerCost = rows.Sum(r => r.TotalEmployerCost),
            };
        }

        // ── Save processed monthly salary ─────────────────────────────────────

        public async Task<(string result, int salaryVoucherId)> SaveMonthlySalaryAsync(SaveMonthlySalaryDTO dto)
        {
            if (!DateTime.TryParse(dto.SalaryMonth, out var salaryMonth))
                return ("Invalid salary month.", 0);

            var exists = await _db.monthlysalary.AnyAsync(x => x.branchid == dto.BranchId
                && x.salarymonth.Year == salaryMonth.Year && x.salarymonth.Month == salaryMonth.Month);
            if (exists)
                return ("Salary for this month is already processed. Delete first to re-process.", 0);

            var header = new MonthlySalary
            {
                branchid    = dto.BranchId,
                salarymonth = salaryMonth,
                processdate = DateTime.Now,
                sessionid   = dto.SessionId,
                processedby = dto.ProcessedBy,
                status      = "Processed",
            };
            await _db.monthlysalary.AddAsync(header);
            await _db.SaveChangesAsync();

            foreach (var emp in dto.Employees)
            {
                var empDetail = new MonthlySalaryEmpDetail
                {
                    branchid         = dto.BranchId,
                    monthlysalaryid  = header.id,
                    empid            = emp.EmpId,
                    totalgross       = emp.TotalGross,
                    totaldeduction   = emp.TotalDeduction,
                    netpay           = emp.NetPay,
                };
                await _db.monthlysalaryempdetail.AddAsync(empDetail);
                await _db.SaveChangesAsync();

                foreach (var comp in emp.Components)
                {
                    await _db.monthlysalarycompdetail.AddAsync(new MonthlySalaryCompDetail
                    {
                        branchid               = dto.BranchId,
                        monthlysalaryempid     = empDetail.id,
                        compid                 = comp.CompId,
                        amount                 = comp.Amount,
                        isdeduction            = comp.IsDeduction,
                        isemployercontribution = comp.IsEmployerContribution,
                    });
                }
            }

            await _db.SaveChangesAsync();
            return ("Success", header.id);
        }

        public async Task<List<object>> GetProcessedSalariesAsync(int branchId)
        {
            var records = await _db.monthlysalary.AsNoTracking()
                .Where(x => x.branchid == branchId)
                .OrderByDescending(x => x.salarymonth)
                .Select(x => new { x.id, x.salarymonth, x.processdate, x.processedby })
                .ToListAsync();
            return records.Cast<object>().ToList();
        }

        // Returns months with status = "Processed" (saved but not yet voucher-posted)
        public async Task<List<PendingSalaryMonthDTO>> GetPendingVoucherMonthsAsync(int branchId)
        {
            var headers = await _db.monthlysalary.AsNoTracking()
                .Where(x => x.branchid == branchId && x.status == "Processed")
                .OrderByDescending(x => x.salarymonth)
                .ToListAsync();

            var result = new List<PendingSalaryMonthDTO>();
            foreach (var h in headers)
            {
                var empDetails = await _db.monthlysalaryempdetail.AsNoTracking()
                    .Where(x => x.monthlysalaryid == h.id && x.branchid == branchId)
                    .ToListAsync();

                var empRows = new List<PendingSalaryEmpRow>();
                foreach (var e in empDetails)
                {
                    var emp = await _db.employeemaster.AsNoTracking()
                        .Where(x => x.id == e.empid && x.branchid == branchId)
                        .Select(x => new { x.code, x.firstname, x.lastname, x.designationid })
                        .FirstOrDefaultAsync();

                    string desigName = "";
                    if (emp?.designationid > 0)
                    {
                        desigName = await _db.employeedesignation.AsNoTracking()
                            .Where(x => x.id == emp.designationid && x.branchid == branchId)
                            .Select(x => x.description)
                            .FirstOrDefaultAsync() ?? "";
                    }

                    empRows.Add(new PendingSalaryEmpRow
                    {
                        EmpId             = e.empid,
                        EmpCode           = emp?.code ?? "",
                        EmpName           = $"{emp?.firstname ?? ""} {emp?.lastname ?? ""}".Trim(),
                        Designation       = desigName,
                        DesignationName   = desigName,
                        TotalGross        = e.totalgross,
                        TotalDeduction    = e.totaldeduction,
                        NetPay            = e.netpay,
                        TotalEmployerCost = 0, // ER cost not stored in empdetail yet
                    });
                }

                result.Add(new PendingSalaryMonthDTO
                {
                    SalaryId            = h.id,
                    SalaryMonth         = h.salarymonth.ToString("yyyy-MM-01"),
                    SalaryMonthDisplay  = h.salarymonth.ToString("MMMM yyyy"),
                    ProcessDate         = h.processdate.ToString("dd-MMM-yyyy"),
                    EmployeeCount = empRows.Count,
                    TotalGross    = empRows.Sum(x => x.TotalGross),
                    TotalDeduction = empRows.Sum(x => x.TotalDeduction),
                    TotalNetPay   = empRows.Sum(x => x.NetPay),
                    Employees     = empRows,
                });
            }

            return result;
        }

        // ── Post salary journal voucher ────────────────────────────────────────

        public async Task<(string result, int voucherNo)> PostSalaryVoucherAsync(PostSalaryVoucherDTO dto)
        {
            if (!DateTime.TryParse(dto.VoucherDate, out var voucherDate))
                return ("Invalid voucher date.", 0);

            if (!DateTime.TryParse(dto.SalaryMonth, out var salaryMonthDate))
                return ("Invalid salary month.", 0);

            var headers = await _db.monthlysalary
                .Where(x => x.branchid == dto.BranchId
                         && x.salarymonth.Month == salaryMonthDate.Month
                         && x.salarymonth.Year == salaryMonthDate.Year
                         && x.status == "Processed")
                .ToListAsync();
            if (!headers.Any())
                return ("No processed salary records found for this month.", 0);

            var settings = await _db.payrollsettings
                .FirstOrDefaultAsync(x => x.branchid == dto.BranchId);
            if (settings == null || settings.salaryaccid == 0)
                return ("Payroll settings not configured. Please set the Salary Expense Account.", 0);
            if (settings.netpayaccid == 0)
                return ("Net Pay Account not configured in Payroll Settings.", 0);

            var headerIds = headers.Select(h => h.id).ToList();
            var empDetails = await _db.monthlysalaryempdetail
                .Where(x => headerIds.Contains(x.monthlysalaryid) && x.branchid == dto.BranchId)
                .ToListAsync();
            if (!empDetails.Any())
                return ("No employee salary records found.", 0);

            decimal totalGross  = empDetails.Sum(e => e.totalgross);
            decimal totalNetPay = empDetails.Sum(e => e.netpay);

            if (totalGross == 0)
                return ("Total gross salary is zero. Nothing to post.", 0);

            using var transaction = await _db.Database.BeginTransactionAsync();
            try
            {
                using var vrLease = await _commonfunctions.ReserveVoucherNoAsync(dto.BranchId, voucherDate);
                int nextVrNo = vrLease.VoucherNo;
                bool autoVerify = await _commonfunctions.IsAutoVerification(dto.BranchId);
                string voucherStatus = autoVerify ? "V" : "A";
                string narration = string.IsNullOrWhiteSpace(dto.Narration)
                    ? $"Salary payment for {salaryMonthDate:MMMM yyyy} — {empDetails.Count} employees"
                    : dto.Narration;

                DateTime vDate      = DateTime.SpecifyKind(voucherDate, DateTimeKind.Unspecified);
                DateTime valueDate  = DateTime.SpecifyKind(voucherDate, DateTimeKind.Utc);
                int addedBy         = int.Parse(_commonfunctions.GetCurrentUserId()!);
                int verifiedBy      = autoVerify ? addedBy : 0;

                var voucherEntity = new VoucherDTO
                {
                    ActualTime       = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                    VoucherDate      = vDate,
                    AddedBy          = addedBy,
                    BrID             = dto.BranchId,
                    ModifiedBy       = 0,
                    VerifiedBy       = verifiedBy,
                    VoucherNarration = narration,
                    OtherBrID        = 0,
                    VoucherNo        = nextVrNo,
                    VoucherStatus    = voucherStatus,
                    VoucherType      = (int)Enums.VoucherType.Journal,
                    VoucherSubType   = (int)Enums.VoucherSubType.Transfer,
                };

                var voucherInfo = _memberService.MapToEntity(voucherEntity);
                await _db.voucher.AddAsync(voucherInfo);
                await _db.SaveChangesAsync();

                // Dr: Salary Expense Account — total gross
                long drHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(settings.salaryaccid, dto.BranchId);
                var drEntry = _memberService.voucherCreditDebitDetails(
                    drHeadCode, settings.salaryaccid, dto.BranchId, "Dr",
                    narration, totalGross, voucherStatus, valueDate, "Dr", voucherInfo.Id, 1);
                await _db.vouchercreditdebitdetails.AddAsync(drEntry);

                // Cr: Salary Payable Account — total gross (balances Dr; net pay + deductions tracked in salary records)
                long crNetHeadCode = await _commonfunctions.GetAccountHeadCodeFromAccId(settings.netpayaccid, dto.BranchId);
                var crNetEntry = _memberService.voucherCreditDebitDetails(
                    crNetHeadCode, settings.netpayaccid, dto.BranchId, "Cr",
                    narration, totalGross, voucherStatus, valueDate, "Cr", voucherInfo.Id, 2);
                await _db.vouchercreditdebitdetails.AddAsync(crNetEntry);

                await _db.SaveChangesAsync();

                // Update all monthlysalary records for this month
                foreach (var hdr in headers)
                {
                    hdr.status      = "VoucherPosted";
                    hdr.voucherid   = voucherInfo.Id;
                    hdr.voucherdate = vDate;
                }
                await _db.SaveChangesAsync();

                await transaction.CommitAsync();
                return ("Success", nextVrNo);
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // ── Helper: sum of all earnings resolved so far ───────────────────────

        private static decimal GetEarningsTotal(Dictionary<int, decimal> resolved,
            List<SalaryComponent> allComps)
        {
            decimal total = 0;
            foreach (var kv in resolved)
            {
                var comp = allComps.FirstOrDefault(c => c.id == kv.Key);
                if (comp != null && comp.isdeduction == 0 && comp.isemployercontribution == 0)
                    total += kv.Value;
            }
            return total;
        }
    }
}
