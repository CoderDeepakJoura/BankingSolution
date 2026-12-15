using BankingPlatform.API.Common;
using BankingPlatform.API.Common.CommonFunctions;
using BankingPlatform.API.DTO.Inventory;
using BankingPlatform.API.Services;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.GST;
using BankingPlatform.Infrastructure.Models.Inventory;
using BankingPlatform.Infrastructure.Models.voucher;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Service.Inventory;

public class StockVoucherService
{
    private readonly BankingDbContext _db;
    private readonly CommonFunctions _cf;
    private readonly MemberService _memberService;

    public StockVoucherService(BankingDbContext db, CommonFunctions cf, MemberService memberService)
    {
        _db = db;
        _cf = cf;
        _memberService = memberService;
    }

    // ── Account Settings ──────────────────────────────────────────────────────

    public async Task<StockAccountSettingsDTO?> GetSettingsAsync(int branchId)
    {
        var row = await _db.stockaccountsettings.AsNoTracking()
            .FirstOrDefaultAsync(x => x.branchid == branchId);
        if (row == null) return null;

        return new StockAccountSettingsDTO
        {
            BranchId = row.branchid,
            PurchaseAccId = row.purchaseaccid,
            SalesAccId = row.salesaccid,
            IssueAccId = row.issueaccid,
            AdjustmentAccId = row.adjustmentaccid,
            CreateVoucherWithBill = row.createvoucherwithbill,
            PurchaseAccName = await GetAccName(row.purchaseaccid, branchId),
            SalesAccName = await GetAccName(row.salesaccid, branchId),
            IssueAccName = await GetAccName(row.issueaccid, branchId),
            AdjustmentAccName = await GetAccName(row.adjustmentaccid, branchId),
        };
    }

    public async Task SaveSettingsAsync(StockAccountSettingsDTO dto)
    {
        var row = await _db.stockaccountsettings.FirstOrDefaultAsync(x => x.branchid == dto.BranchId);
        if (row == null)
        {
            await _db.stockaccountsettings.AddAsync(new StockAccountSettings
            {
                branchid = dto.BranchId,
                purchaseaccid = dto.PurchaseAccId,
                salesaccid = dto.SalesAccId,
                issueaccid = dto.IssueAccId,
                adjustmentaccid = dto.AdjustmentAccId,
                createvoucherwithbill = dto.CreateVoucherWithBill,
            });
        }
        else
        {
            row.purchaseaccid = dto.PurchaseAccId;
            row.salesaccid = dto.SalesAccId;
            row.issueaccid = dto.IssueAccId;
            row.adjustmentaccid = dto.AdjustmentAccId;
            row.createvoucherwithbill = dto.CreateVoucherWithBill;
        }
        await _db.SaveChangesAsync();
    }

    // ── Group-wise GL line builder ────────────────────────────────────────────

    /// <summary>Public wrapper for SaleBillController to call.</summary>
    public async Task<List<(int AccId, string EntryType, decimal Amount)>> GetGroupWiseGLLinesAsync(
        int branchId, int subType, StockAccountSettings settings,
        int partyAccId, IEnumerable<(int ItemId, decimal NetAmount)> itemLines)
        => await BuildGroupWiseGLLinesAsync(branchId, subType, settings, partyAccId, itemLines);

    private async Task<List<(int AccId, string EntryType, decimal Amount)>> BuildGroupWiseGLLinesAsync(
        int branchId, int subType, StockAccountSettings settings,
        int partyAccId, IEnumerable<(int ItemId, decimal NetAmount)> itemLines)
    {
        var linesList = itemLines.ToList();
        var ids = linesList.Select(x => x.ItemId).Distinct().ToList();

        var itemGroupMap = await _db.itemmaster.AsNoTracking()
            .Where(x => ids.Contains(x.id) && x.branchid == branchId)
            .ToDictionaryAsync(x => x.id, x => x.stockgroupid);

        var groupIds = itemGroupMap.Values.Where(g => g > 0).Distinct().ToList();
        var groupMap = groupIds.Count > 0
            ? await _db.stockgroup.AsNoTracking()
                .Where(x => groupIds.Contains(x.id) && x.branchid == branchId)
                .ToDictionaryAsync(x => x.id)
            : new Dictionary<int, StockGroup>();

        var byAcc = new Dictionary<int, decimal>();
        decimal grandTotal = 0;

        foreach (var (itemId, netAmt) in linesList)
        {
            grandTotal += netAmt;
            int gid = itemGroupMap.GetValueOrDefault(itemId);
            groupMap.TryGetValue(gid, out var grp);
            int accId = ResolveGroupAcc(subType, grp, settings);
            byAcc[accId] = byAcc.GetValueOrDefault(accId) + netAmt;
        }

        var lines = new List<(int AccId, string EntryType, decimal Amount)>();

        switch (subType)
        {
            case (int)Enums.VoucherSubType.StockPurchase:
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Dr", amt));
                lines.Add((partyAccId, "Cr", grandTotal));
                break;
            case (int)Enums.VoucherSubType.StockSale:
                lines.Add((partyAccId, "Dr", grandTotal));
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Cr", amt));
                break;
            case (int)Enums.VoucherSubType.StockPurchaseReturn:
                lines.Add((partyAccId, "Dr", grandTotal));
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Cr", amt));
                break;
            case (int)Enums.VoucherSubType.StockSaleReturn:
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Dr", amt));
                lines.Add((partyAccId, "Cr", grandTotal));
                break;
            case (int)Enums.VoucherSubType.StockIssue:
                lines.Add((settings.issueaccid, "Dr", grandTotal));
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Cr", amt));
                break;
            case (int)Enums.VoucherSubType.StockAdjustmentIn:
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Dr", amt));
                lines.Add((settings.adjustmentaccid, "Cr", grandTotal));
                break;
            case (int)Enums.VoucherSubType.StockAdjustmentOut:
                lines.Add((settings.adjustmentaccid, "Dr", grandTotal));
                foreach (var (acc, amt) in byAcc) lines.Add((acc, "Cr", amt));
                break;
            case (int)Enums.VoucherSubType.StockTransfer:
                foreach (var (acc, amt) in byAcc)
                {
                    lines.Add((acc, "Dr", amt));
                    lines.Add((acc, "Cr", amt));
                }
                break;
        }

        return lines;
    }

    /// <summary>
    /// GL builder for Purchase/Sale that correctly splits taxable amount (→ stock/sale account)
    /// from tax amount (→ InAccId/OutAccId per TaxType). Used for StockPurchase and StockSale.
    /// </summary>
    private async Task<List<(int AccId, string EntryType, decimal Amount)>> BuildGSTSplitGLLinesAsync(
        int branchId, int subType, StockAccountSettings settings, int partyAccId,
        IEnumerable<(int ItemId, decimal TaxableAmt, decimal TaxAmt, int? TaxTypeId)> items,
        string taxMode = "CGST+SGST")
    {
        var list = items.ToList();
        bool isIgst = taxMode == "IGST";
        // PurchaseReturn uses input GST accounts (same as Purchase); SaleReturn uses output accounts (same as Sale)
        bool isPurchase = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockPurchaseReturn;

        var ids = list.Select(x => x.ItemId).Distinct().ToList();
        var itemGroupMap = await _db.itemmaster.AsNoTracking()
            .Where(x => ids.Contains(x.id) && x.branchid == branchId)
            .ToDictionaryAsync(x => x.id, x => x.stockgroupid);

        var groupIds = itemGroupMap.Values.Where(g => g > 0).Distinct().ToList();
        var groupMap = groupIds.Count > 0
            ? await _db.stockgroup.AsNoTracking()
                .Where(x => groupIds.Contains(x.id) && x.branchid == branchId)
                .ToDictionaryAsync(x => x.id)
            : new Dictionary<int, StockGroup>();

        var taxTypeIds = list.Where(x => x.TaxTypeId.HasValue && x.TaxTypeId.Value > 0)
            .Select(x => x.TaxTypeId!.Value).Distinct().ToList();
        var taxTypeMap = taxTypeIds.Count > 0
            ? await _db.taxtype.AsNoTracking()
                .Where(x => taxTypeIds.Contains(x.Id) && x.BrId == branchId)
                .ToDictionaryAsync(x => x.Id)
            : new Dictionary<int, TaxType>();

        var byStockAcc = new Dictionary<int, decimal>();
        var byGstAcc   = new Dictionary<int, decimal>();
        decimal grandTotal = 0;

        foreach (var (itemId, taxable, tax, taxTypeId) in list)
        {
            grandTotal += taxable + tax;
            int gid = itemGroupMap.GetValueOrDefault(itemId);
            groupMap.TryGetValue(gid, out var grp);
            int stockAccId = ResolveGroupAcc(subType, grp, settings);

            bool gstPosted = false;
            if (tax > 0 && taxTypeId.HasValue && taxTypeId.Value > 0
                && taxTypeMap.TryGetValue(taxTypeId.Value, out var tt))
            {
                if (isIgst)
                {
                    int igstAccId = isPurchase ? (tt.IgstInAccId ?? 0) : (tt.IgstOutAccId ?? 0);
                    int fallback  = isPurchase ? tt.InAccId : tt.OutAccId;
                    int acc = igstAccId > 0 ? igstAccId : fallback;
                    if (acc > 0)
                    {
                        byGstAcc[acc] = byGstAcc.GetValueOrDefault(acc) + tax;
                        gstPosted = true;
                    }
                }
                else
                {
                    // CGST + SGST: half each
                    decimal half      = Math.Round(tax / 2, 2);
                    decimal otherHalf = tax - half;
                    int cgstAccId = isPurchase ? tt.InAccId : tt.OutAccId;
                    int sgstAccId = (isPurchase ? tt.SgstInAccId : tt.SgstOutAccId) ?? 0;
                    if (cgstAccId > 0 || sgstAccId > 0)
                    {
                        if (cgstAccId > 0) byGstAcc[cgstAccId] = byGstAcc.GetValueOrDefault(cgstAccId) + half;
                        if (sgstAccId > 0) byGstAcc[sgstAccId] = byGstAcc.GetValueOrDefault(sgstAccId) + otherHalf;
                        else if (cgstAccId > 0) byGstAcc[cgstAccId] = byGstAcc.GetValueOrDefault(cgstAccId) + otherHalf;
                        gstPosted = true;
                    }
                }
            }

            // If no dedicated GST account resolved, lump tax into the stock account so Dr = Cr
            byStockAcc[stockAccId] = byStockAcc.GetValueOrDefault(stockAccId) + taxable + (gstPosted ? 0 : tax);
        }

        var lines = new List<(int AccId, string EntryType, decimal Amount)>();

        // Purchase / SaleReturn: Dr stock+GST, Cr party
        // Sale / PurchaseReturn: Dr party, Cr stock+GST
        bool stockDr = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn;
        if (stockDr)
        {
            foreach (var (acc, amt) in byStockAcc) if (acc > 0 && amt > 0) lines.Add((acc, "Dr", amt));
            foreach (var (acc, amt) in byGstAcc)   if (acc > 0 && amt > 0) lines.Add((acc, "Dr", amt));
            if (partyAccId > 0) lines.Add((partyAccId, "Cr", grandTotal));
        }
        else
        {
            if (partyAccId > 0) lines.Add((partyAccId, "Dr", grandTotal));
            foreach (var (acc, amt) in byStockAcc) if (acc > 0 && amt > 0) lines.Add((acc, "Cr", amt));
            foreach (var (acc, amt) in byGstAcc)   if (acc > 0 && amt > 0) lines.Add((acc, "Cr", amt));
        }

        return lines;
    }

    // ── Save Voucher ──────────────────────────────────────────────────────────

    public async Task<(string result, int voucherNo)> SaveAsync(StockVoucherSaveDTO dto)
    {
        if (dto.Items == null || dto.Items.Count == 0)
            return ("At least one item is required.", 0);

        var settings = await _db.stockaccountsettings.AsNoTracking()
            .FirstOrDefaultAsync(x => x.branchid == dto.BranchId);
        if (settings == null)
            return ("Stock account settings not configured. Please set up accounts first.", 0);

        int subType = dto.VoucherSubType;
        bool needsParty = subType is (int)Enums.VoucherSubType.StockPurchase
            or (int)Enums.VoucherSubType.StockSale
            or (int)Enums.VoucherSubType.StockPurchaseReturn
            or (int)Enums.VoucherSubType.StockSaleReturn;

        if (needsParty && dto.PartyAccId <= 0)
            return ("Party account is required for this transaction type.", 0);

        // Calculate totals
        decimal subtotal = 0, totalTax = 0;
        foreach (var item in dto.Items)
        {
            item.Qty = Math.Abs(item.Qty);
            decimal amt = item.Qty * item.Rate;
            decimal tax = Math.Round(amt * item.TaxPercent / 100, 2);
            subtotal += amt;
            totalTax += tax;
        }
        decimal grandTotal = subtotal + totalTax;

        using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            using var lease = await _cf.ReserveVoucherNoAsync(dto.BranchId, dto.VoucherDate);
            int voucherNo = lease.VoucherNo;
            bool autoVerify = await _cf.IsAutoVerification(dto.BranchId);
            string voucherStatus = autoVerify ? "V" : "A";
            DateTime vDate = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Unspecified);
            DateTime valueDate = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Utc);
            int userId = int.Parse(_cf.GetCurrentUserId()!);
            string narration = dto.Narration ?? SubTypeName(subType);

            // 1. Insert voucher header
            var voucher = new Voucher
            {
                BrID = dto.BranchId,
                VoucherNo = voucherNo,
                VoucherType = (int)Enums.VoucherType.Stock,
                VoucherSubType = subType,
                VoucherDate = vDate,
                ActualTime = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
                VoucherNarration = narration,
                VoucherStatus = voucherStatus,
                AddedBy = userId,
                ModifiedBy = 0,
                VerifiedBy = autoVerify ? userId : 0,
                OtherBrID = 0,
            };
            await _db.voucher.AddAsync(voucher);
            await _db.SaveChangesAsync();

            // 1b. Validate stock availability for all outward movements
            {
                var outwardCheck = subType switch
                {
                    (int)Enums.VoucherSubType.StockSale           => ("Sale",             false),
                    (int)Enums.VoucherSubType.StockPurchaseReturn  => ("Purchase Return",  false),
                    (int)Enums.VoucherSubType.StockIssue           => ("Issue",            false),
                    (int)Enums.VoucherSubType.StockAdjustmentOut   => ("Adjustment Out",   false),
                    (int)Enums.VoucherSubType.StockTransfer        => ("Transfer",         true),
                    _ => ((string?)null, false)
                };
                if (outwardCheck.Item1 != null)
                {
                    foreach (var item in dto.Items)
                    {
                        int checkLocId = outwardCheck.Item2
                            ? (item.FromLocationId ?? 0)   // Transfer: check the from-location
                            : (item.LocationId ?? 0);
                        var available = await CalculateAvailableQtyAsync(dto.BranchId, item.ItemId, checkLocId);
                        if (item.Qty > available)
                        {
                            var itemName = await _db.itemmaster.AsNoTracking()
                                .Where(x => x.id == item.ItemId && x.branchid == dto.BranchId)
                                .Select(x => x.name).FirstOrDefaultAsync() ?? $"Item #{item.ItemId}";
                            return ($"Insufficient Stock! {outwardCheck.Item1} Quantity ({item.Qty}) exceeds Available Stock ({available}) for item '{itemName}'.", 0);
                        }
                    }
                }
            }

            // 2. Insert stock item detail rows
            foreach (var item in dto.Items)
            {
                decimal amt = item.Qty * item.Rate;
                decimal tax = Math.Round(amt * item.TaxPercent / 100, 2);
                await _db.stockvoucherdetail.AddAsync(new StockVoucherDetail
                {
                    branchid = dto.BranchId,
                    voucherid = voucher.Id,
                    itemid = item.ItemId,
                    locationid = item.LocationId,
                    fromlocationid = item.FromLocationId,
                    tolocationid = item.ToLocationId,
                    qty = item.Qty,
                    rate = item.Rate,
                    amount = amt,
                    taxtypeid = item.TaxTypeId > 0 ? item.TaxTypeId : null,
                    taxamount = tax,
                    netamount = amt + tax,
                });
            }

            // 3. Build GL entries — split taxable vs GST for purchase/sale/returns
            int row = 1;
            List<(int AccId, string EntryType, decimal Amount)> glLines;
            if (subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSale
                or (int)Enums.VoucherSubType.StockSaleReturn or (int)Enums.VoucherSubType.StockPurchaseReturn)
            {
                var splitItems = dto.Items.Select(i => { decimal a = i.Qty * i.Rate; decimal t = Math.Round(a * i.TaxPercent / 100, 2); return (i.ItemId, a, t, i.TaxTypeId); });
                glLines = await BuildGSTSplitGLLinesAsync(dto.BranchId, subType, settings, dto.PartyAccId, splitItems, dto.TaxMode);

                // Adjust party line for OtherAccounts (round-off, freight, discount)
                if (dto.OtherAccounts?.Count > 0)
                {
                    decimal adjNet = dto.OtherAccounts.Sum(o => o.ChargeType == "+" ? o.Amount : -o.Amount);
                    // Purchase/SaleReturn: party is Cr; Sale/PurchaseReturn: party is Dr
                    string partyType = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn ? "Cr" : "Dr";
                    for (int k = 0; k < glLines.Count; k++)
                    {
                        if (glLines[k].AccId == dto.PartyAccId && glLines[k].EntryType == partyType)
                        {
                            glLines[k] = (glLines[k].AccId, glLines[k].EntryType, glLines[k].Amount + adjNet);
                            break;
                        }
                    }
                    foreach (var oa in dto.OtherAccounts)
                    {
                        if (oa.AccId <= 0 || oa.Amount == 0) continue;
                        // Purchase/SaleReturn: "+" → Dr, "-" → Cr; Sale/PurchaseReturn: "+" → Cr, "-" → Dr
                        bool drFirst = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn;
                        string oeType = drFirst
                            ? (oa.ChargeType == "+" ? "Dr" : "Cr")
                            : (oa.ChargeType == "+" ? "Cr" : "Dr");
                        glLines.Add((oa.AccId, oeType, oa.Amount));
                    }
                }
            }
            else
            {
                var itemNetLines = dto.Items.Select(i => { decimal a = i.Qty * i.Rate; return (i.ItemId, a + Math.Round(a * i.TaxPercent / 100, 2)); });
                glLines = await BuildGroupWiseGLLinesAsync(dto.BranchId, subType, settings, dto.PartyAccId, itemNetLines);
            }
            foreach (var (accId, entryType, amount) in glLines)
            {
                if (accId <= 0 || amount == 0) continue;
                long headCode = await _cf.GetAccountHeadCodeFromAccId(accId, dto.BranchId);
                string entryStatus = entryType == "Cr"
                    ? Enums.VoucherStatus.Cr.ToString()
                    : Enums.VoucherStatus.Dr.ToString();
                var crDr = _memberService.voucherCreditDebitDetails(
                    headCode, accId, dto.BranchId, entryStatus,
                    narration, amount, voucherStatus, valueDate, entryType, voucher.Id, row);
                await _db.vouchercreditdebitdetails.AddAsync(crDr);
                row++;
            }

            await _db.SaveChangesAsync();
            await tx.CommitAsync();
            return ("success", voucherNo);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    // ── Get by ID ─────────────────────────────────────────────────────────────

    public async Task<StockVoucherDetailDTO?> GetByIdAsync(int voucherId, int branchId)
    {
        var v = await _db.voucher.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == voucherId && x.BrID == branchId
                && x.VoucherType == (int)Enums.VoucherType.Stock);
        if (v == null) return null;

        var details = await _db.stockvoucherdetail.AsNoTracking()
            .Where(x => x.voucherid == voucherId && x.branchid == branchId)
            .ToListAsync();

        // Enrich item names
        var itemIds = details.Select(d => d.itemid).Distinct().ToList();
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => itemIds.Contains(x.id) && x.branchid == branchId)
            .Select(x => new { x.id, x.code, x.name }).ToListAsync();

        // Derive party account from GL entries
        // Purchase/SaleReturn: party = single Cr entry; Sale/PurchaseReturn: party = single Dr entry
        var glEntries = await _db.vouchercreditdebitdetails.AsNoTracking()
            .Where(x => x.VoucherID == voucherId && x.BrId == branchId)
            .Select(x => new { x.AccountId, x.VoucherEntryType })
            .ToListAsync();
        int partyAccId = v.VoucherSubType switch
        {
            (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn =>
                glEntries.FirstOrDefault(e => e.VoucherEntryType == "Cr")?.AccountId ?? 0,
            (int)Enums.VoucherSubType.StockSale or (int)Enums.VoucherSubType.StockPurchaseReturn =>
                glEntries.FirstOrDefault(e => e.VoucherEntryType == "Dr")?.AccountId ?? 0,
            _ => 0
        };

        decimal subtotal = details.Sum(d => d.amount);
        decimal taxTotal = details.Sum(d => d.taxamount);

        return new StockVoucherDetailDTO
        {
            Id = voucherId,
            BranchId = branchId,
            VoucherId = voucherId,
            VoucherNo = v.VoucherNo,
            VoucherDate = v.VoucherDate,
            VoucherSubType = v.VoucherSubType,
            SubTypeName = SubTypeName(v.VoucherSubType),
            PartyAccId = partyAccId,
            Narration = v.VoucherNarration,
            Subtotal = subtotal,
            TaxAmount = taxTotal,
            TotalAmount = subtotal + taxTotal,
            Items = details.Select(d =>
            {
                var itm = items.FirstOrDefault(i => i.id == d.itemid);
                decimal taxPct = d.amount > 0 ? Math.Round(d.taxamount / d.amount * 100, 2) : 0;
                return new StockVoucherItemResultDTO
                {
                    ItemId = d.itemid,
                    ItemCode = itm?.code ?? "",
                    ItemName = itm?.name ?? "",
                    LocationId = d.locationid,
                    Qty = d.qty,
                    Rate = d.rate,
                    Amount = d.amount,
                    TaxTypeId = d.taxtypeid,
                    TaxPercent = taxPct,
                    TaxAmount = d.taxamount,
                    NetAmount = d.netamount,
                };
            }).ToList(),
        };
    }

    // ── Update Voucher (in-place: keep same voucherNo) ────────────────────────

    public async Task<(string result, int voucherNo)> UpdateAsync(int voucherId, StockVoucherSaveDTO dto)
    {
        if (dto.Items == null || dto.Items.Count == 0)
            return ("At least one item is required.", 0);

        var v = await _db.voucher
            .FirstOrDefaultAsync(x => x.Id == voucherId && x.BrID == dto.BranchId
                && x.VoucherType == (int)Enums.VoucherType.Stock);
        if (v == null) return ("Voucher not found.", 0);

        var settings = await _db.stockaccountsettings.AsNoTracking()
            .FirstOrDefaultAsync(x => x.branchid == dto.BranchId);
        if (settings == null) return ("Stock account settings not configured.", 0);

        int subType = dto.VoucherSubType;
        bool needsParty = subType is (int)Enums.VoucherSubType.StockPurchase
            or (int)Enums.VoucherSubType.StockSale
            or (int)Enums.VoucherSubType.StockPurchaseReturn
            or (int)Enums.VoucherSubType.StockSaleReturn;
        if (needsParty && dto.PartyAccId <= 0)
            return ("Party account is required for this transaction type.", 0);

        decimal subtotal = 0, totalTax = 0;
        foreach (var item in dto.Items)
        {
            item.Qty = Math.Abs(item.Qty);
            decimal amt = item.Qty * item.Rate;
            decimal tax = Math.Round(amt * item.TaxPercent / 100, 2);
            subtotal += amt;
            totalTax += tax;
        }
        decimal grandTotal = subtotal + totalTax;

        using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            // 1. Remove old detail rows and GL entries
            var oldDetails = _db.stockvoucherdetail.Where(x => x.voucherid == voucherId && x.branchid == dto.BranchId);
            _db.stockvoucherdetail.RemoveRange(oldDetails);

            var oldGL = _db.vouchercreditdebitdetails.Where(x => x.VoucherID == voucherId && x.BrId == dto.BranchId);
            _db.vouchercreditdebitdetails.RemoveRange(oldGL);

            await _db.SaveChangesAsync();

            // 2. Update voucher header
            int userId = int.Parse(_cf.GetCurrentUserId()!);
            string narration = dto.Narration ?? SubTypeName(subType);
            v.VoucherDate = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Unspecified);
            v.VoucherSubType = subType;
            v.VoucherNarration = narration;
            v.ModifiedBy = userId;

            // 2b. Validate stock availability for outward movements (old details already removed above)
            {
                var outwardCheck = subType switch
                {
                    (int)Enums.VoucherSubType.StockSale           => ("Sale",             false),
                    (int)Enums.VoucherSubType.StockPurchaseReturn  => ("Purchase Return",  false),
                    (int)Enums.VoucherSubType.StockIssue           => ("Issue",            false),
                    (int)Enums.VoucherSubType.StockAdjustmentOut   => ("Adjustment Out",   false),
                    (int)Enums.VoucherSubType.StockTransfer        => ("Transfer",         true),
                    _ => ((string?)null, false)
                };
                if (outwardCheck.Item1 != null)
                {
                    foreach (var item in dto.Items)
                    {
                        int checkLocId = outwardCheck.Item2
                            ? (item.FromLocationId ?? 0)
                            : (item.LocationId ?? 0);
                        var available = await CalculateAvailableQtyAsync(dto.BranchId, item.ItemId, checkLocId);
                        if (item.Qty > available)
                        {
                            var itemName = await _db.itemmaster.AsNoTracking()
                                .Where(x => x.id == item.ItemId && x.branchid == dto.BranchId)
                                .Select(x => x.name).FirstOrDefaultAsync() ?? $"Item #{item.ItemId}";
                            return ($"Insufficient Stock! {outwardCheck.Item1} Quantity ({item.Qty}) exceeds Available Stock ({available}) for item '{itemName}'.", 0);
                        }
                    }
                }
            }

            // 3. Insert new item detail rows
            foreach (var item in dto.Items)
            {
                decimal amt = item.Qty * item.Rate;
                decimal tax = Math.Round(amt * item.TaxPercent / 100, 2);
                await _db.stockvoucherdetail.AddAsync(new StockVoucherDetail
                {
                    branchid = dto.BranchId,
                    voucherid = voucherId,
                    itemid = item.ItemId,
                    locationid = item.LocationId,
                    fromlocationid = item.FromLocationId,
                    tolocationid = item.ToLocationId,
                    qty = item.Qty,
                    rate = item.Rate,
                    amount = amt,
                    taxtypeid = item.TaxTypeId > 0 ? item.TaxTypeId : null,
                    taxamount = tax,
                    netamount = amt + tax,
                });
            }

            // 4. Insert new GL entries — split taxable vs GST for purchase/sale/returns
            int row = 1;
            DateTime valueDate = DateTime.SpecifyKind(dto.VoucherDate, DateTimeKind.Utc);
            bool autoVerify = await _cf.IsAutoVerification(dto.BranchId);
            string voucherStatus = autoVerify ? "V" : "A";
            List<(int AccId, string EntryType, decimal Amount)> glLines;
            if (subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSale
                or (int)Enums.VoucherSubType.StockSaleReturn or (int)Enums.VoucherSubType.StockPurchaseReturn)
            {
                var splitItems = dto.Items.Select(i => { decimal a = i.Qty * i.Rate; decimal t = Math.Round(a * i.TaxPercent / 100, 2); return (i.ItemId, a, t, i.TaxTypeId); });
                glLines = await BuildGSTSplitGLLinesAsync(dto.BranchId, subType, settings, dto.PartyAccId, splitItems, dto.TaxMode);

                if (dto.OtherAccounts?.Count > 0)
                {
                    decimal adjNet = dto.OtherAccounts.Sum(o => o.ChargeType == "+" ? o.Amount : -o.Amount);
                    string partyType = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn ? "Cr" : "Dr";
                    for (int k = 0; k < glLines.Count; k++)
                    {
                        if (glLines[k].AccId == dto.PartyAccId && glLines[k].EntryType == partyType)
                        {
                            glLines[k] = (glLines[k].AccId, glLines[k].EntryType, glLines[k].Amount + adjNet);
                            break;
                        }
                    }
                    foreach (var oa in dto.OtherAccounts)
                    {
                        if (oa.AccId <= 0 || oa.Amount == 0) continue;
                        bool drFirst = subType is (int)Enums.VoucherSubType.StockPurchase or (int)Enums.VoucherSubType.StockSaleReturn;
                        string oeType = drFirst
                            ? (oa.ChargeType == "+" ? "Dr" : "Cr")
                            : (oa.ChargeType == "+" ? "Cr" : "Dr");
                        glLines.Add((oa.AccId, oeType, oa.Amount));
                    }
                }
            }
            else
            {
                var itemNetLinesUpd = dto.Items.Select(i => { decimal a = i.Qty * i.Rate; return (i.ItemId, a + Math.Round(a * i.TaxPercent / 100, 2)); });
                glLines = await BuildGroupWiseGLLinesAsync(dto.BranchId, subType, settings, dto.PartyAccId, itemNetLinesUpd);
            }
            foreach (var (accId, entryType, amount) in glLines)
            {
                if (accId <= 0 || amount == 0) continue;
                long headCode = await _cf.GetAccountHeadCodeFromAccId(accId, dto.BranchId);
                string entryStatus = entryType == "Cr"
                    ? Enums.VoucherStatus.Cr.ToString()
                    : Enums.VoucherStatus.Dr.ToString();
                var crDr = _memberService.voucherCreditDebitDetails(
                    headCode, accId, dto.BranchId, entryStatus,
                    narration, amount, voucherStatus, valueDate, entryType, voucherId, row);
                await _db.vouchercreditdebitdetails.AddAsync(crDr);
                row++;
            }

            await _db.SaveChangesAsync();
            await tx.CommitAsync();
            return ("success", v.VoucherNo);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    // ── Delete Voucher ────────────────────────────────────────────────────────

    public async Task<string> DeleteAsync(int voucherId, int branchId)
    {
        var v = await _db.voucher
            .FirstOrDefaultAsync(x => x.Id == voucherId && x.BrID == branchId
                && x.VoucherType == (int)Enums.VoucherType.Stock);
        if (v == null) return "Voucher not found.";

        // Delete child rows first
        var details = _db.stockvoucherdetail.Where(x => x.voucherid == voucherId && x.branchid == branchId);
        _db.stockvoucherdetail.RemoveRange(details);

        var glEntries = _db.vouchercreditdebitdetails.Where(x => x.VoucherID == voucherId && x.BrId == branchId);
        _db.vouchercreditdebitdetails.RemoveRange(glEntries);

        _db.voucher.Remove(v);
        await _db.SaveChangesAsync();
        return "success";
    }

    // ── Stock Balance ─────────────────────────────────────────────────────────

    public async Task<List<StockBalanceItemDTO>> GetStockBalanceAsync(int branchId)
    {
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => x.branchid == branchId && x.isactive)
            .ToListAsync();

        var unitMap = await _db.unit.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .ToDictionaryAsync(x => x.id, x => x.name);

        // All stock voucher details for this branch
        var allDetails = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId)
            .Join(_db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId && v.VoucherType == (int)Enums.VoucherType.Stock),
                d => d.voucherid, v => v.Id,
                (d, v) => new { d.itemid, d.qty, v.VoucherSubType })
            .ToListAsync();

        return items.Select(item =>
        {
            var rows = allDetails.Where(r => r.itemid == item.id).ToList();

            decimal purchaseQty = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase).Sum(r => r.qty);
            decimal saleQty = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockSale).Sum(r => r.qty);
            decimal issueQty = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockIssue).Sum(r => r.qty);
            decimal purchaseRetQty = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockPurchaseReturn).Sum(r => r.qty);
            decimal saleRetQty = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockSaleReturn).Sum(r => r.qty);
            decimal adjIn = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockAdjustmentIn).Sum(r => r.qty);
            decimal adjOut = rows.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockAdjustmentOut).Sum(r => r.qty);

            decimal closing = item.openingstock
                + purchaseQty + saleRetQty + adjIn
                - saleQty - issueQty - purchaseRetQty - adjOut;

            return new StockBalanceItemDTO
            {
                ItemId = item.id,
                ItemCode = item.code,
                ItemName = item.name,
                UnitName = unitMap.TryGetValue(item.unitid, out var uName) ? uName : "",
                OpeningQty = item.openingstock,
                PurchaseQty = purchaseQty,
                SaleQty = saleQty,
                IssueQty = issueQty,
                AdjustmentIn = adjIn,
                AdjustmentOut = adjOut,
                ClosingQty = closing,
                ClosingValue = closing * item.purchaseprice,
            };
        }).ToList();
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static int ResolveGroupAcc(int subType, StockGroup? grp, StockAccountSettings s)
        => subType switch
        {
            (int)Enums.VoucherSubType.StockPurchase or
            (int)Enums.VoucherSubType.StockIssue or
            (int)Enums.VoucherSubType.StockAdjustmentIn or
            (int)Enums.VoucherSubType.StockAdjustmentOut =>
                grp?.purchaseaccid > 0 ? grp!.purchaseaccid!.Value : s.purchaseaccid,
            (int)Enums.VoucherSubType.StockSale =>
                grp?.salesaccid > 0 ? grp!.salesaccid!.Value : s.salesaccid,
            (int)Enums.VoucherSubType.StockPurchaseReturn =>
                grp?.purchasereturnaccid > 0 ? grp!.purchasereturnaccid!.Value :
                grp?.purchaseaccid > 0 ? grp!.purchaseaccid!.Value : s.purchaseaccid,
            (int)Enums.VoucherSubType.StockSaleReturn =>
                grp?.salesreturnaccid > 0 ? grp!.salesreturnaccid!.Value :
                grp?.salesaccid > 0 ? grp!.salesaccid!.Value : s.salesaccid,
            (int)Enums.VoucherSubType.StockTransfer =>
                grp?.stocktransferaccid > 0 ? grp!.stocktransferaccid!.Value : s.purchaseaccid,
            _ => s.purchaseaccid
        };

    private static string SubTypeName(int subType) => subType switch
    {
        (int)Enums.VoucherSubType.StockPurchase => "Stock Purchase",
        (int)Enums.VoucherSubType.StockSale => "Stock Sale",
        (int)Enums.VoucherSubType.StockIssue => "Stock Issue",
        (int)Enums.VoucherSubType.StockPurchaseReturn => "Purchase Return",
        (int)Enums.VoucherSubType.StockSaleReturn => "Sale Return",
        (int)Enums.VoucherSubType.StockAdjustmentIn => "Stock Adjustment (In)",
        (int)Enums.VoucherSubType.StockAdjustmentOut => "Stock Adjustment (Out)",
        (int)Enums.VoucherSubType.StockTransfer => "Stock Transfer",
        _ => "Stock Voucher"
    };

    // ── Available Quantity ────────────────────────────────────────────────────

    public async Task<decimal> CalculateAvailableQtyAsync(int branchId, int itemId, int locationId)
    {
        decimal openingQty = await _db.itemopeningstock.AsNoTracking()
            .Where(x => x.branchid == branchId && x.itemid == itemId
                && (locationId <= 0 ? x.locationid == null : x.locationid == locationId))
            .SumAsync(x => (decimal?)x.qty) ?? 0;

        var allDetails = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && d.itemid == itemId
                && (locationId <= 0 ? d.locationid == null : d.locationid == locationId))
            .Join(_db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId && v.VoucherType == (int)Enums.VoucherType.Stock),
                d => d.voucherid, v => v.Id,
                (d, v) => new { d.qty, v.VoucherSubType })
            .ToListAsync();

        decimal purchaseQty     = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase).Sum(r => r.qty);
        decimal saleQty         = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockSale).Sum(r => r.qty);
        decimal issueQty        = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockIssue).Sum(r => r.qty);
        decimal purchaseRetQty  = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockPurchaseReturn).Sum(r => r.qty);
        decimal saleRetQty      = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockSaleReturn).Sum(r => r.qty);
        decimal adjIn           = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockAdjustmentIn).Sum(r => r.qty);
        decimal adjOut          = allDetails.Where(r => r.VoucherSubType == (int)Enums.VoucherSubType.StockAdjustmentOut).Sum(r => r.qty);

        // For transfer: items transferred IN to this location
        decimal transferIn = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && d.itemid == itemId
                && (locationId <= 0 ? d.tolocationid == null : d.tolocationid == locationId))
            .Join(_db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId && v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer),
                d => d.voucherid, v => v.Id,
                (d, v) => d.qty)
            .SumAsync(q => (decimal?)q) ?? 0;

        // For transfer: items transferred OUT from this location
        decimal transferOut = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && d.itemid == itemId
                && (locationId <= 0 ? d.fromlocationid == null : d.fromlocationid == locationId))
            .Join(_db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId && v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer),
                d => d.voucherid, v => v.Id,
                (d, v) => d.qty)
            .SumAsync(q => (decimal?)q) ?? 0;

        return openingQty + purchaseQty + saleRetQty + adjIn + transferIn
               - saleQty - issueQty - purchaseRetQty - adjOut - transferOut;
    }

    // ── Stock Balance by Location ─────────────────────────────────────────────

    public async Task<List<StockLocationBalanceDTO>> GetStockBalanceByLocationAsync(int branchId, int locationId)
    {
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => x.branchid == branchId && x.isactive)
            .ToListAsync();

        var unitMap = await _db.unit.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .ToDictionaryAsync(x => x.id, x => x.name);

        var result = new List<StockLocationBalanceDTO>();
        foreach (var item in items)
        {
            decimal available = await CalculateAvailableQtyAsync(branchId, item.id, locationId);
            if (available > 0)
            {
                result.Add(new StockLocationBalanceDTO
                {
                    ItemId = item.id,
                    ItemCode = item.code,
                    ItemName = item.name,
                    UnitName = unitMap.TryGetValue(item.unitid, out var uName) ? uName : "",
                    AvailableQty = available,
                });
            }
        }
        return result;
    }

    // ── Purchase Bills (for Purchase Return linking) ──────────────────────────

    public async Task<List<StockBillSummaryDTO>> GetPurchaseBillsAsync(int branchId, int locationId = 0)
    {
        IQueryable<Voucher> query = _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                && v.VoucherType == (int)Enums.VoucherType.Stock
                && v.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase);

        if (locationId > 0)
        {
            var voucherIds = await _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId && d.locationid == locationId)
                .Select(d => d.voucherid).Distinct().ToListAsync();
            query = query.Where(v => voucherIds.Contains(v.Id));
        }

        var vouchers = await query.OrderByDescending(v => v.VoucherDate).ToListAsync();

        var result = new List<StockBillSummaryDTO>();
        foreach (var v in vouchers)
        {
            var glEntries = await _db.vouchercreditdebitdetails.AsNoTracking()
                .Where(x => x.VoucherID == v.Id && x.BrId == branchId)
                .ToListAsync();
            int partyAccId2 = glEntries.FirstOrDefault(e => e.VoucherEntryType == "Cr")?.AccountId ?? 0;
            string partyName = partyAccId2 > 0
                ? (await _db.accountmaster.AsNoTracking()
                    .Where(x => x.ID == partyAccId2 && x.BranchId == branchId)
                    .Select(x => x.AccountName).FirstOrDefaultAsync() ?? "")
                : "";
            decimal total = await _db.stockvoucherdetail.AsNoTracking()
                .Where(x => x.voucherid == v.Id && x.branchid == branchId)
                .SumAsync(x => (decimal?)x.netamount) ?? 0;

            result.Add(new StockBillSummaryDTO
            {
                VoucherId = v.Id,
                VoucherNo = v.VoucherNo,
                VoucherDate = v.VoucherDate,
                PartyName = partyName,
                Total = total,
            });
        }
        return result;
    }

    public async Task<List<StockBillDetailDTO>> GetPurchaseBillDetailsAsync(int voucherId, int branchId, int locationId = 0)
        => await GetBillDetailsAsync(voucherId, branchId, (int)Enums.VoucherSubType.StockPurchaseReturn, locationId);

    // ── Sale Bills (for Sale Return linking) ──────────────────────────────────

    public async Task<List<StockBillSummaryDTO>> GetSaleBillsAsync(int branchId, int locationId = 0)
    {
        IQueryable<Voucher> query = _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                && v.VoucherType == (int)Enums.VoucherType.Stock
                && v.VoucherSubType == (int)Enums.VoucherSubType.StockSale);

        if (locationId > 0)
        {
            var voucherIds = await _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId && d.locationid == locationId)
                .Select(d => d.voucherid).Distinct().ToListAsync();
            query = query.Where(v => voucherIds.Contains(v.Id));
        }

        var vouchers = await query.OrderByDescending(v => v.VoucherDate).ToListAsync();

        var result = new List<StockBillSummaryDTO>();
        foreach (var v in vouchers)
        {
            var glEntries = await _db.vouchercreditdebitdetails.AsNoTracking()
                .Where(x => x.VoucherID == v.Id && x.BrId == branchId)
                .ToListAsync();
            int partyAccId3 = glEntries.FirstOrDefault(e => e.VoucherEntryType == "Dr")?.AccountId ?? 0;
            string partyName3 = partyAccId3 > 0
                ? (await _db.accountmaster.AsNoTracking()
                    .Where(x => x.ID == partyAccId3 && x.BranchId == branchId)
                    .Select(x => x.AccountName).FirstOrDefaultAsync() ?? "")
                : "";
            decimal total3 = await _db.stockvoucherdetail.AsNoTracking()
                .Where(x => x.voucherid == v.Id && x.branchid == branchId)
                .SumAsync(x => (decimal?)x.netamount) ?? 0;

            result.Add(new StockBillSummaryDTO
            {
                VoucherId = v.Id,
                VoucherNo = v.VoucherNo,
                VoucherDate = v.VoucherDate,
                PartyName = partyName3,
                Total = total3,
            });
        }
        return result;
    }

    public async Task<List<StockBillDetailDTO>> GetSaleBillDetailsAsync(int voucherId, int branchId, int locationId = 0)
        => await GetBillDetailsAsync(voucherId, branchId, (int)Enums.VoucherSubType.StockSaleReturn, locationId);

    private async Task<List<StockBillDetailDTO>> GetBillDetailsAsync(int voucherId, int branchId, int returnSubType, int locationId = 0)
    {
        var detailQuery = _db.stockvoucherdetail.AsNoTracking()
            .Where(x => x.voucherid == voucherId && x.branchid == branchId);
        if (locationId > 0)
            detailQuery = detailQuery.Where(x => x.locationid == locationId);
        var details = await detailQuery.ToListAsync();

        var itemIds = details.Select(d => d.itemid).Distinct().ToList();
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => itemIds.Contains(x.id) && x.branchid == branchId)
            .Select(x => new { x.id, x.name }).ToListAsync();

        var locIds = details.Where(d => d.locationid.HasValue).Select(d => d.locationid!.Value).Distinct().ToList();
        var locs = await _db.inventorylocation.AsNoTracking()
            .Where(x => locIds.Contains(x.id) && x.branchid == branchId)
            .Select(x => new { x.id, x.name }).ToListAsync();

        // Find already-returned quantities per item
        var returnedDetails = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && itemIds.Contains(d.itemid))
            .Join(_db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId && v.VoucherSubType == returnSubType),
                d => d.voucherid, v => v.Id,
                (d, v) => new { d.itemid, d.qty })
            .ToListAsync();

        var result = new List<StockBillDetailDTO>();
        foreach (var d in details)
        {
            var itm = items.FirstOrDefault(i => i.id == d.itemid);
            var loc = locs.FirstOrDefault(l => l.id == d.locationid);
            decimal alreadyRet = returnedDetails.Where(r => r.itemid == d.itemid).Sum(r => r.qty);
            decimal taxPct = d.amount > 0 ? Math.Round(d.taxamount / d.amount * 100, 2) : 0;
            decimal remainingFromOriginal = Math.Max(0, d.qty - alreadyRet);
            decimal availableInLocation = await CalculateAvailableQtyAsync(branchId, d.itemid, d.locationid ?? 0);
            result.Add(new StockBillDetailDTO
            {
                ItemId = d.itemid,
                ItemName = itm?.name ?? $"Item #{d.itemid}",
                LocationId = d.locationid,
                LocationName = loc?.name ?? "",
                OriginalQty = d.qty,
                AlreadyReturnedQty = alreadyRet,
                ReturnableQty = Math.Min(remainingFromOriginal, availableInLocation),
                Rate = d.rate,
                TaxTypeId = d.taxtypeid,
                TaxPercent = taxPct,
            });
        }
        return result;
    }

    private async Task<string?> GetAccName(int accId, int branchId)
    {
        if (accId <= 0) return null;
        return await _db.accountmaster.AsNoTracking()
            .Where(x => x.ID == accId && x.BranchId == branchId)
            .Select(x => x.AccountName)
            .FirstOrDefaultAsync();
    }
}
