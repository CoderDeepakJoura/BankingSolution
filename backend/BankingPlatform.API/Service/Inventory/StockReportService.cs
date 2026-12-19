using BankingPlatform.API.Common;
using BankingPlatform.API.DTO.Inventory;
using BankingPlatform.Infrastructure.Models.Inventory;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Service.Inventory;

public class StockReportService
{
    private readonly BankingDbContext _db;

    public StockReportService(BankingDbContext db) => _db = db;

    // ── Shared helpers ────────────────────────────────────────────────────────

    private static string SubTypeLabel(int subType) => subType switch
    {
        (int)Enums.VoucherSubType.StockPurchase       => "Purchase",
        (int)Enums.VoucherSubType.StockSale           => "Sale",
        (int)Enums.VoucherSubType.StockIssue          => "Issue",
        (int)Enums.VoucherSubType.StockPurchaseReturn => "Purchase Return",
        (int)Enums.VoucherSubType.StockSaleReturn     => "Sale Return",
        (int)Enums.VoucherSubType.StockAdjustmentIn   => "Adj In",
        (int)Enums.VoucherSubType.StockAdjustmentOut  => "Adj Out",
        (int)Enums.VoucherSubType.StockTransfer       => "Transfer",
        _ => "Stock",
    };

    // Returns the IGST voucher IDs from a list (batch query)
    private async Task<HashSet<int>> GetIgstVoucherIdsAsync(int branchId, List<int> voucherIds)
    {
        if (!voucherIds.Any()) return [];

        var taxTypes = await _db.taxtype.AsNoTracking()
            .Where(t => t.BrId == branchId).ToListAsync();

        var igstAccIds = taxTypes
            .SelectMany(t => new[] { t.IgstInAccId ?? 0, t.IgstOutAccId ?? 0 })
            .Where(id => id > 0).ToHashSet();

        if (!igstAccIds.Any()) return [];

        var ids = await _db.vouchercreditdebitdetails.AsNoTracking()
            .Where(e => e.BrId == branchId
                     && voucherIds.Contains(e.VoucherID)
                     && igstAccIds.Contains(e.AccountId))
            .Select(e => e.VoucherID).Distinct().ToListAsync();

        return ids.ToHashSet();
    }

    // Returns party accountId per voucher from GL entries
    private async Task<(Dictionary<int, int> partyPerVoucher, Dictionary<int, string> accNames)>
        GetPartyInfoAsync(int branchId, List<int> voucherIds, bool stockIsDr)
    {
        if (!voucherIds.Any()) return ([], []);

        var glEntries = await _db.vouchercreditdebitdetails.AsNoTracking()
            .Where(e => e.BrId == branchId && voucherIds.Contains(e.VoucherID))
            .ToListAsync();

        var glByVoucher = glEntries.GroupBy(e => e.VoucherID)
            .ToDictionary(g => g.Key, g => g.ToList());

        var partyPerVoucher = new Dictionary<int, int>();
        var partyAccIds = new HashSet<int>();

        foreach (var vId in voucherIds)
        {
            if (!glByVoucher.TryGetValue(vId, out var vgl)) continue;
            var party = stockIsDr
                ? vgl.Where(e => e.VoucherEntryType == "Cr")
                     .OrderByDescending(e => e.VoucherAmount).FirstOrDefault()
                : vgl.Where(e => e.VoucherEntryType == "Dr")
                     .OrderByDescending(e => e.VoucherAmount).FirstOrDefault();
            if (party == null) continue;
            partyPerVoucher[vId] = party.AccountId;
            partyAccIds.Add(party.AccountId);
        }

        var accNames = partyAccIds.Count > 0
            ? await _db.accountmaster.AsNoTracking()
                .Where(a => partyAccIds.Contains(a.ID) && a.BranchId == branchId)
                .ToDictionaryAsync(a => a.ID, a => a.AccountName ?? "")
            : new Dictionary<int, string>();

        return (partyPerVoucher, accNames);
    }

    // Build FIFO lot queue for items (from opening stock + all purchases chronologically)
    // Returns: itemId → List of (qty, rate) lots in FIFO order
    private async Task<Dictionary<int, List<(decimal qty, decimal rate)>>> BuildFifoLotsAsync(
        int branchId, HashSet<int> itemIds, DateTime throughDate, int locationId)
    {
        // Opening stock lots
        var openingQuery = _db.itemopeningstock.AsNoTracking()
            .Where(o => o.branchid == branchId && itemIds.Contains(o.itemid));
        if (locationId > 0)
            openingQuery = openingQuery.Where(o => o.locationid == locationId);
        var openingRows = await openingQuery.ToListAsync();

        // All inflow transactions up to throughDate
        var inflowSubTypes = new[]
        {
            (int)Enums.VoucherSubType.StockPurchase,
            (int)Enums.VoucherSubType.StockSaleReturn,
            (int)Enums.VoucherSubType.StockAdjustmentIn,
            (int)Enums.VoucherSubType.StockTransfer,  // tolocationid side
        };

        var inflowVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && inflowSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate <= throughDate)
            .OrderBy(v => v.VoucherDate).ThenBy(v => v.VoucherNo).ThenBy(v => v.Id)
            .ToListAsync();

        var inflowVIds = inflowVouchers.Select(v => v.Id).ToList();
        var inflowDetails = new List<StockVoucherDetail>();
        if (inflowVIds.Any())
        {
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && inflowVIds.Contains(d.voucherid)
                         && itemIds.Contains(d.itemid));
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId || d.tolocationid == locationId);
            inflowDetails = await q.ToListAsync();
        }

        // All outflow transactions up to throughDate
        var outflowSubTypes = new[]
        {
            (int)Enums.VoucherSubType.StockSale,
            (int)Enums.VoucherSubType.StockPurchaseReturn,
            (int)Enums.VoucherSubType.StockIssue,
            (int)Enums.VoucherSubType.StockAdjustmentOut,
            (int)Enums.VoucherSubType.StockTransfer,  // fromlocationid side
        };

        var outflowVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && outflowSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate <= throughDate)
            .OrderBy(v => v.VoucherDate).ThenBy(v => v.VoucherNo).ThenBy(v => v.Id)
            .ToListAsync();

        var outflowVIds = outflowVouchers.Select(v => v.Id).ToList();
        var outflowDetails = new List<StockVoucherDetail>();
        if (outflowVIds.Any())
        {
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && outflowVIds.Contains(d.voucherid)
                         && itemIds.Contains(d.itemid));
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId || d.fromlocationid == locationId);
            outflowDetails = await q.ToListAsync();
        }

        // Build combined chronological event list
        var events = new List<(DateTime date, int seq, bool isInflow, int itemId, decimal qty, decimal rate)>();

        foreach (var o in openingRows)
        {
            if (o.qty > 0)
                events.Add((DateTime.MinValue, 0, true, o.itemid, o.qty, o.qty > 0 ? o.value / o.qty : 0));
        }

        var inflowVMap = inflowVouchers.ToDictionary(v => v.Id);
        foreach (var d in inflowDetails)
        {
            if (!inflowVMap.TryGetValue(d.voucherid, out var v)) continue;
            bool isTransferIn = v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer;
            if (isTransferIn && locationId > 0 && d.tolocationid != locationId) continue;
            events.Add((v.VoucherDate, v.VoucherNo, true, d.itemid, d.qty, d.rate));
        }

        var outflowVMap = outflowVouchers.ToDictionary(v => v.Id);
        foreach (var d in outflowDetails)
        {
            if (!outflowVMap.TryGetValue(d.voucherid, out var v)) continue;
            bool isTransferOut = v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer;
            if (isTransferOut && locationId > 0 && d.fromlocationid != locationId) continue;
            events.Add((v.VoucherDate, v.VoucherNo, false, d.itemid, d.qty, 0));
        }

        // Sort: opening first, then chronological
        events = events
            .OrderBy(e => e.date)
            .ThenBy(e => e.seq)
            .ThenBy(e => e.isInflow ? 0 : 1)
            .ToList();

        // Build FIFO queues per item
        var fifo = new Dictionary<int, List<(decimal qty, decimal rate)>>();
        foreach (var iId in itemIds)
            fifo[iId] = new List<(decimal qty, decimal rate)>();

        foreach (var (_, _, isInflow, itemId, qty, rate) in events)
        {
            if (!fifo.ContainsKey(itemId)) continue;
            var lots = fifo[itemId];

            if (isInflow)
            {
                lots.Add((qty, rate));
            }
            else
            {
                // Consume from front
                decimal remaining = qty;
                while (remaining > 0 && lots.Count > 0)
                {
                    var (lotQty, lotRate) = lots[0];
                    if (lotQty <= remaining)
                    {
                        remaining -= lotQty;
                        lots.RemoveAt(0);
                    }
                    else
                    {
                        lots[0] = (lotQty - remaining, lotRate);
                        remaining = 0;
                    }
                }
            }
        }

        return fifo;
    }

    private static decimal GetFifoValue(List<(decimal qty, decimal rate)> lots, decimal qty)
    {
        decimal value = 0;
        decimal remaining = qty;
        foreach (var (lotQty, lotRate) in lots)
        {
            if (remaining <= 0) break;
            decimal take = Math.Min(remaining, lotQty);
            value += take * lotRate;
            remaining -= take;
        }
        return value;
    }

    private static decimal ConsumeFifo(List<(decimal qty, decimal rate)> lots, decimal qty)
    {
        decimal cost = 0;
        decimal remaining = qty;
        while (remaining > 0 && lots.Count > 0)
        {
            var (lotQty, lotRate) = lots[0];
            if (lotQty <= remaining)
            {
                cost += lotQty * lotRate;
                remaining -= lotQty;
                lots.RemoveAt(0);
            }
            else
            {
                cost += remaining * lotRate;
                lots[0] = (lotQty - remaining, lotRate);
                remaining = 0;
            }
        }
        return cost;
    }

    // ── Report 01-04: Purchase / Sale / Purchase Return / Sale Return ─────────

    public async Task<List<decimal>> GetDistinctGstRatesAsync(int branchId)
    {
        int[] stockSubTypes = {
            (int)Enums.VoucherSubType.StockPurchase,
            (int)Enums.VoucherSubType.StockSale,
            (int)Enums.VoucherSubType.StockPurchaseReturn,
            (int)Enums.VoucherSubType.StockSaleReturn,
        };

        var vIds = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && stockSubTypes.Contains(v.VoucherSubType))
            .Select(v => v.Id).ToListAsync();

        if (!vIds.Any()) return [];

        var details = await _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId
                     && vIds.Contains(d.voucherid)
                     && d.amount > 0)
            .Select(d => new { d.amount, d.taxamount })
            .ToListAsync();

        return details
            .Select(d => Math.Round(d.taxamount / d.amount * 100, 0))
            .Distinct()
            .OrderBy(r => r)
            .ToList();
    }

    public async Task<List<StockTransactionRowDTO>> GetTransactionReportAsync(
        int branchId, int subType, DateTime fromDate, DateTime toDate,
        int locationId = 0, int groupId = 0, int itemId = 0,
        int partyAccId = 0, string? gstType = null, bool consolidate = false,
        decimal? gstRate = null)
    {
        var vouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && v.VoucherSubType == subType
                     && v.VoucherDate >= fromDate
                     && v.VoucherDate <= toDate)
            .OrderBy(v => v.VoucherDate).ThenBy(v => v.VoucherNo)
            .ToListAsync();

        if (!vouchers.Any()) return [];

        var voucherIds = vouchers.Select(v => v.Id).ToList();

        // Details
        var detailQuery = _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && voucherIds.Contains(d.voucherid));
        if (locationId > 0)
            detailQuery = detailQuery.Where(d => d.locationid == locationId);
        if (itemId > 0)
            detailQuery = detailQuery.Where(d => d.itemid == itemId);
        var details = await detailQuery.ToListAsync();
        if (!details.Any()) return [];

        // Load items
        var allItemIds = details.Select(d => d.itemid).Distinct().ToList();
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => allItemIds.Contains(x.id) && x.branchid == branchId)
            .ToListAsync();

        if (groupId > 0)
        {
            var filteredItemIds = items.Where(i => i.stockgroupid == groupId).Select(i => i.id).ToHashSet();
            details = details.Where(d => filteredItemIds.Contains(d.itemid)).ToList();
            items = items.Where(i => i.stockgroupid == groupId).ToList();
            if (!details.Any()) return [];
        }

        var groupIds = items.Select(i => i.stockgroupid).Distinct().ToList();
        var groups = await _db.stockgroup.AsNoTracking()
            .Where(g => groupIds.Contains(g.id) && g.branchid == branchId)
            .ToDictionaryAsync(g => g.id, g => g.name);

        var unitIds = items.Select(i => i.unitid).Distinct().ToList();
        var units = await _db.unit.AsNoTracking()
            .Where(u => unitIds.Contains(u.id) && u.branchid == branchId)
            .ToDictionaryAsync(u => u.id, u => u.name);

        var locIds = details.Select(d => d.locationid ?? 0).Where(x => x > 0).Distinct().ToList();
        var locs = locIds.Count > 0
            ? await _db.inventorylocation.AsNoTracking()
                .Where(l => locIds.Contains(l.id) && l.branchid == branchId)
                .ToDictionaryAsync(l => l.id, l => l.name)
            : new Dictionary<int, string>();

        var itemMap = items.ToDictionary(i => i.id);

        // Active voucher IDs after all filtering
        var activeVIds = details.Select(d => d.voucherid).Distinct().ToList();

        // Party info
        // Purchase/SaleReturn: stock is Dr → party is Cr
        // Sale/PurchaseReturn: stock is Cr → party is Dr
        bool stockIsDr = subType == (int)Enums.VoucherSubType.StockPurchase
                      || subType == (int)Enums.VoucherSubType.StockSaleReturn;

        var (partyPerVoucher, accNames) = await GetPartyInfoAsync(branchId, activeVIds, stockIsDr);

        // Filter by party
        if (partyAccId > 0)
        {
            var keep = partyPerVoucher.Where(kv => kv.Value == partyAccId).Select(kv => kv.Key).ToHashSet();
            details = details.Where(d => keep.Contains(d.voucherid)).ToList();
            if (!details.Any()) return [];
            activeVIds = details.Select(d => d.voucherid).Distinct().ToList();
        }

        // IGST detection
        var igstVIds = await GetIgstVoucherIdsAsync(branchId, activeVIds);

        var voucherMap = vouchers.ToDictionary(v => v.Id);

        // Build rows
        var rows = new List<StockTransactionRowDTO>();
        foreach (var d in details)
        {
            if (!voucherMap.TryGetValue(d.voucherid, out var v)) continue;
            itemMap.TryGetValue(d.itemid, out var itm);

            bool isIgst = igstVIds.Contains(d.voucherid);
            if (gstType == "IGST" && !isIgst) continue;
            if (gstType == "CGST+SGST" && isIgst) continue;

            decimal gstPct = d.amount > 0 ? Math.Round(d.taxamount / d.amount * 100, 2) : 0;
            if (gstRate.HasValue && Math.Round(gstPct, 0) != Math.Round(gstRate.Value, 0)) continue;

            decimal cgst = isIgst ? 0 : Math.Round(d.taxamount / 2, 2);
            decimal sgst = isIgst ? 0 : d.taxamount - cgst;
            decimal igstAmt = isIgst ? d.taxamount : 0;

            partyPerVoucher.TryGetValue(d.voucherid, out var pAId);
            string partyName = pAId > 0 && accNames.TryGetValue(pAId, out var pn) ? pn : "";

            rows.Add(new StockTransactionRowDTO
            {
                Date = v.VoucherDate,
                VoucherId = v.Id,
                VoucherNo = v.VoucherNo,
                Party = partyName,
                ItemId = d.itemid,
                Item = itm?.name ?? "",
                Unit = itm != null && units.TryGetValue(itm.unitid, out var un) ? un : "",
                HsnCode = itm?.hsncode ?? "",
                StockGroup = itm != null && groups.TryGetValue(itm.stockgroupid, out var gn) ? gn : "",
                Location = d.locationid.HasValue && locs.TryGetValue(d.locationid.Value, out var ln) ? ln : "",
                Qty = d.qty,
                Rate = d.rate,
                Taxable = d.amount,
                GstRate = gstPct,
                Cgst = cgst,
                Sgst = sgst,
                Igst = igstAmt,
                Total = d.netamount,
                GstType = isIgst ? "IGST" : "CGST+SGST",
            });
        }

        if (!consolidate) return rows;

        return rows
            .GroupBy(r => new { r.ItemId, r.GstType })
            .Select(g =>
            {
                decimal totalTaxable = g.Sum(r => r.Taxable);
                decimal totalQty = g.Sum(r => r.Qty);
                return new StockTransactionRowDTO
                {
                    Date = g.Min(r => r.Date),
                    ItemId = g.Key.ItemId,
                    Item = g.First().Item,
                    Unit = g.First().Unit,
                    HsnCode = g.First().HsnCode,
                    StockGroup = g.First().StockGroup,
                    Qty = totalQty,
                    Rate = totalQty > 0 ? Math.Round(totalTaxable / totalQty, 4) : 0,
                    Taxable = totalTaxable,
                    GstRate = g.First().GstRate,
                    Cgst = g.Sum(r => r.Cgst),
                    Sgst = g.Sum(r => r.Sgst),
                    Igst = g.Sum(r => r.Igst),
                    Total = g.Sum(r => r.Total),
                    GstType = g.Key.GstType,
                };
            })
            .OrderBy(r => r.StockGroup).ThenBy(r => r.Item)
            .ToList();
    }

    // ── Report 05: Stock Transfer ──────────────────────────────────────────────

    public async Task<List<StockTransferRowDTO>> GetTransferReportAsync(
        int branchId, DateTime fromDate, DateTime toDate,
        int fromLocId = 0, int toLocId = 0, int groupId = 0, int itemId = 0)
    {
        var transferSubType = (int)Enums.VoucherSubType.StockTransfer;

        var vouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && v.VoucherSubType == transferSubType
                     && v.VoucherDate >= fromDate
                     && v.VoucherDate <= toDate)
            .OrderBy(v => v.VoucherDate).ThenBy(v => v.VoucherNo)
            .ToListAsync();

        if (!vouchers.Any()) return [];

        var vIds = vouchers.Select(v => v.Id).ToList();

        var detailQuery = _db.stockvoucherdetail.AsNoTracking()
            .Where(d => d.branchid == branchId && vIds.Contains(d.voucherid));
        if (fromLocId > 0) detailQuery = detailQuery.Where(d => d.fromlocationid == fromLocId);
        if (toLocId > 0)   detailQuery = detailQuery.Where(d => d.tolocationid == toLocId);
        if (itemId > 0)    detailQuery = detailQuery.Where(d => d.itemid == itemId);
        var details = await detailQuery.ToListAsync();
        if (!details.Any()) return [];

        var allItemIds = details.Select(d => d.itemid).Distinct().ToList();
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => allItemIds.Contains(x.id) && x.branchid == branchId)
            .ToListAsync();

        if (groupId > 0)
        {
            var keep = items.Where(i => i.stockgroupid == groupId).Select(i => i.id).ToHashSet();
            details = details.Where(d => keep.Contains(d.itemid)).ToList();
            items = items.Where(i => i.stockgroupid == groupId).ToList();
            if (!details.Any()) return [];
        }

        var groupIds = items.Select(i => i.stockgroupid).Distinct().ToList();
        var groups = await _db.stockgroup.AsNoTracking()
            .Where(g => groupIds.Contains(g.id) && g.branchid == branchId)
            .ToDictionaryAsync(g => g.id, g => g.name);
        var unitIds = items.Select(i => i.unitid).Distinct().ToList();
        var units = await _db.unit.AsNoTracking()
            .Where(u => unitIds.Contains(u.id) && u.branchid == branchId)
            .ToDictionaryAsync(u => u.id, u => u.name);

        // All location IDs
        var locIdSet = details
            .SelectMany(d => new[] { d.fromlocationid ?? 0, d.tolocationid ?? 0 })
            .Where(x => x > 0).Distinct().ToList();
        var locs = locIdSet.Count > 0
            ? await _db.inventorylocation.AsNoTracking()
                .Where(l => locIdSet.Contains(l.id) && l.branchid == branchId)
                .ToDictionaryAsync(l => l.id, l => l.name)
            : new Dictionary<int, string>();

        // FIFO cost: use weighted average of purchases up to each transfer date as approximation
        // For each item, compute WAC from all purchases up to ToDate
        var wacByItem = new Dictionary<int, decimal>();
        var purchaseSubType = (int)Enums.VoucherSubType.StockPurchase;
        var purchaseVIds = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && v.VoucherSubType == purchaseSubType
                     && v.VoucherDate <= toDate)
            .Select(v => v.Id).ToListAsync();

        if (purchaseVIds.Any())
        {
            var purchaseDetails = await _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && purchaseVIds.Contains(d.voucherid)
                         && allItemIds.Contains(d.itemid))
                .GroupBy(d => d.itemid)
                .Select(g => new { ItemId = g.Key, TotalQty = g.Sum(d => d.qty), TotalAmt = g.Sum(d => d.amount) })
                .ToListAsync();

            foreach (var p in purchaseDetails)
                wacByItem[p.ItemId] = p.TotalQty > 0 ? Math.Round(p.TotalAmt / p.TotalQty, 4) : 0;
        }

        var itemMap = items.ToDictionary(i => i.id);
        var voucherMap = vouchers.ToDictionary(v => v.Id);

        var rows = new List<StockTransferRowDTO>();
        foreach (var d in details)
        {
            if (!voucherMap.TryGetValue(d.voucherid, out var v)) continue;
            itemMap.TryGetValue(d.itemid, out var itm);
            decimal cost = wacByItem.TryGetValue(d.itemid, out var wac) ? wac : d.rate;

            rows.Add(new StockTransferRowDTO
            {
                Date = v.VoucherDate,
                VoucherNo = v.VoucherNo,
                FromLocation = d.fromlocationid.HasValue && locs.TryGetValue(d.fromlocationid.Value, out var fl) ? fl : "",
                ToLocation = d.tolocationid.HasValue && locs.TryGetValue(d.tolocationid.Value, out var tl) ? tl : "",
                StockGroup = itm != null && groups.TryGetValue(itm.stockgroupid, out var gn) ? gn : "",
                Item = itm?.name ?? "",
                Unit = itm != null && units.TryGetValue(itm.unitid, out var un) ? un : "",
                Qty = d.qty,
                FifoCost = cost,
                Value = Math.Round(d.qty * cost, 2),
            });
        }

        return rows;
    }

    // ── Report 06: Stock Group Detail ─────────────────────────────────────────

    public async Task<List<StockGroupDetailDTO>> GetStockGroupDetailAsync(
        int branchId, DateTime fromDate, DateTime toDate,
        int locationId = 0, int groupId = 0, int itemId = 0, string valuationMethod = "WeightedAverage")
    {
        // Load all items (optionally filtered by group and/or item)
        var itemQuery = _db.itemmaster.AsNoTracking().Where(x => x.branchid == branchId && x.isactive);
        if (groupId > 0) itemQuery = itemQuery.Where(x => x.stockgroupid == groupId);
        if (itemId > 0)  itemQuery = itemQuery.Where(x => x.id == itemId);
        var items = await itemQuery.ToListAsync();
        if (!items.Any()) return [];

        var allItemIds = items.Select(i => i.id).ToHashSet();
        var groupIds = items.Select(i => i.stockgroupid).Distinct().ToList();
        var groups = await _db.stockgroup.AsNoTracking()
            .Where(g => groupIds.Contains(g.id) && g.branchid == branchId)
            .ToDictionaryAsync(g => g.id);
        var unitIds = items.Select(i => i.unitid).Distinct().ToList();
        var units = await _db.unit.AsNoTracking()
            .Where(u => unitIds.Contains(u.id) && u.branchid == branchId)
            .ToDictionaryAsync(u => u.id, u => u.name);

        // Opening stock (original opening entries — base for start-of-year)
        var openingQuery = _db.itemopeningstock.AsNoTracking()
            .Where(o => o.branchid == branchId && allItemIds.Contains(o.itemid));
        if (locationId > 0) openingQuery = openingQuery.Where(o => o.locationid == locationId);
        var openingRows = await openingQuery.ToListAsync();
        // openingByItem is mutable — we'll add pre-period transactions into it below
        var openingByItem = openingRows.GroupBy(o => o.itemid)
            .ToDictionary(g => g.Key, g => (qty: g.Sum(x => x.qty), val: g.Sum(x => x.value)));

        // All transactions within the period for movement data
        int[] allSubTypes = {
            (int)Enums.VoucherSubType.StockPurchase,
            (int)Enums.VoucherSubType.StockSale,
            (int)Enums.VoucherSubType.StockPurchaseReturn,
            (int)Enums.VoucherSubType.StockSaleReturn,
            (int)Enums.VoucherSubType.StockIssue,
            (int)Enums.VoucherSubType.StockAdjustmentIn,
            (int)Enums.VoucherSubType.StockAdjustmentOut,
            (int)Enums.VoucherSubType.StockTransfer,
        };

        // Pre-period transactions: adjust openingByItem so that items purchased (or sold)
        // before fromDate show the correct effective opening balance for the report period.
        var prePeriodVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && allSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate < fromDate)
            .Select(v => new { v.Id, v.VoucherSubType })
            .ToListAsync();

        if (prePeriodVouchers.Any())
        {
            var preVIds = prePeriodVouchers.Select(v => v.Id).ToList();
            var preVMap = prePeriodVouchers.ToDictionary(v => v.Id, v => v.VoucherSubType);
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && preVIds.Contains(d.voucherid)
                         && allItemIds.Contains(d.itemid));
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId
                              || d.fromlocationid == locationId
                              || d.tolocationid == locationId);
            var preDetails = await q.ToListAsync();

            foreach (var d in preDetails)
            {
                if (!preVMap.TryGetValue(d.voucherid, out var subType)) continue;
                bool isTransfer = subType == (int)Enums.VoucherSubType.StockTransfer;
                bool isIn = subType is
                    (int)Enums.VoucherSubType.StockPurchase or
                    (int)Enums.VoucherSubType.StockSaleReturn or
                    (int)Enums.VoucherSubType.StockAdjustmentIn
                    || (isTransfer && (locationId <= 0 || d.tolocationid == locationId));
                bool isOut = subType is
                    (int)Enums.VoucherSubType.StockSale or
                    (int)Enums.VoucherSubType.StockPurchaseReturn or
                    (int)Enums.VoucherSubType.StockIssue or
                    (int)Enums.VoucherSubType.StockAdjustmentOut
                    || (isTransfer && locationId > 0 && d.fromlocationid == locationId);

                openingByItem.TryGetValue(d.itemid, out var cur);
                if (isIn)
                    openingByItem[d.itemid] = (cur.qty + d.qty, cur.val + d.amount);
                else if (isOut)
                    openingByItem[d.itemid] = (cur.qty - d.qty, Math.Max(0, cur.val - d.amount));
            }
        }

        var periodVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && allSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate >= fromDate
                     && v.VoucherDate <= toDate)
            .ToListAsync();

        var periodVIds = periodVouchers.Select(v => v.Id).ToList();
        var periodDetails = new List<StockVoucherDetail>();
        if (periodVIds.Any())
        {
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && periodVIds.Contains(d.voucherid)
                         && allItemIds.Contains(d.itemid));
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId
                              || d.fromlocationid == locationId
                              || d.tolocationid == locationId);
            periodDetails = await q.ToListAsync();
        }

        var periodVMap = periodVouchers.ToDictionary(v => v.Id);

        // For valuation, compute closing rates per item
        Dictionary<int, decimal> closingRates;

        if (valuationMethod == "LastPurchaseRate")
        {
            var lastPurchaseVIds = await _db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId
                         && v.VoucherType == 11
                         && v.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase
                         && v.VoucherDate <= toDate)
                .Select(v => v.Id).ToListAsync();

            closingRates = new Dictionary<int, decimal>();
            if (lastPurchaseVIds.Any())
            {
                // Last purchase rate = rate from the most recent purchase for each item
                var lastPurchaseDetails = await _db.stockvoucherdetail.AsNoTracking()
                    .Where(d => d.branchid == branchId
                             && lastPurchaseVIds.Contains(d.voucherid)
                             && allItemIds.Contains(d.itemid))
                    .Join(_db.voucher.AsNoTracking(),
                          d => d.voucherid, v => v.Id,
                          (d, v) => new { d.itemid, d.rate, v.VoucherDate, v.Id })
                    .ToListAsync();

                closingRates = lastPurchaseDetails
                    .GroupBy(x => x.itemid)
                    .ToDictionary(g => g.Key,
                                  g => g.OrderByDescending(x => x.VoucherDate).ThenByDescending(x => x.Id)
                                        .First().rate);
            }
        }
        else if (valuationMethod == "FIFO")
        {
            var fifoLots = await BuildFifoLotsAsync(branchId, allItemIds, toDate, locationId);
            closingRates = new Dictionary<int, decimal>();
            foreach (var (iId, lots) in fifoLots)
            {
                decimal totalQty = lots.Sum(l => l.qty);
                decimal totalVal = lots.Sum(l => l.qty * l.rate);
                closingRates[iId] = totalQty > 0 ? totalVal / totalQty : 0;
            }
        }
        else // WeightedAverage
        {
            var allPurchaseVIds = await _db.voucher.AsNoTracking()
                .Where(v => v.BrID == branchId
                         && v.VoucherType == 11
                         && v.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase
                         && v.VoucherDate <= toDate)
                .Select(v => v.Id).ToListAsync();

            closingRates = new Dictionary<int, decimal>();
            if (allPurchaseVIds.Any())
            {
                var pDetails = await _db.stockvoucherdetail.AsNoTracking()
                    .Where(d => d.branchid == branchId
                             && allPurchaseVIds.Contains(d.voucherid)
                             && allItemIds.Contains(d.itemid))
                    .GroupBy(d => d.itemid)
                    .Select(g => new { Id = g.Key, Qty = g.Sum(x => x.qty), Amt = g.Sum(x => x.amount) })
                    .ToListAsync();

                foreach (var p in pDetails)
                    closingRates[p.Id] = p.Qty > 0 ? Math.Round(p.Amt / p.Qty, 4) : 0;
            }
        }

        // Aggregate movements per item within period
        var movsByItem = new Dictionary<int, (decimal purQty, decimal purAmt,
            decimal purRetQty, decimal purRetAmt,
            decimal saleQty, decimal saleAmt,
            decimal saleRetQty, decimal saleRetAmt,
            decimal inQty, decimal inAmt,
            decimal outQty, decimal outAmt)>();

        foreach (var d in periodDetails)
        {
            if (!periodVMap.TryGetValue(d.voucherid, out var v)) continue;
            if (!movsByItem.ContainsKey(d.itemid))
                movsByItem[d.itemid] = (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
            var m = movsByItem[d.itemid];

            switch (v.VoucherSubType)
            {
                case (int)Enums.VoucherSubType.StockPurchase:
                    movsByItem[d.itemid] = m with { purQty = m.purQty + d.qty, purAmt = m.purAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockPurchaseReturn:
                    movsByItem[d.itemid] = m with { purRetQty = m.purRetQty + d.qty, purRetAmt = m.purRetAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockSale:
                    movsByItem[d.itemid] = m with { saleQty = m.saleQty + d.qty, saleAmt = m.saleAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockSaleReturn:
                    movsByItem[d.itemid] = m with { saleRetQty = m.saleRetQty + d.qty, saleRetAmt = m.saleRetAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockAdjustmentIn:
                    movsByItem[d.itemid] = m with { inQty = m.inQty + d.qty, inAmt = m.inAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockIssue:
                case (int)Enums.VoucherSubType.StockAdjustmentOut:
                    movsByItem[d.itemid] = m with { outQty = m.outQty + d.qty, outAmt = m.outAmt + d.amount };
                    break;
                case (int)Enums.VoucherSubType.StockTransfer:
                    // Count transfer-in toward inQty, transfer-out toward outQty
                    bool isToThis = locationId <= 0 || d.tolocationid == locationId;
                    bool isFromThis = locationId <= 0 || d.fromlocationid == locationId;
                    if (isToThis)
                        movsByItem[d.itemid] = m with { inQty = m.inQty + d.qty, inAmt = m.inAmt + d.amount };
                    if (isFromThis && locationId > 0)
                        movsByItem[d.itemid] = m with { outQty = m.outQty + d.qty, outAmt = m.outAmt + d.amount };
                    break;
            }
            m = movsByItem[d.itemid]; // refresh for transfer dual-direction
        }

        // Group items by stock group and build result
        var resultByGroup = new Dictionary<int, StockGroupDetailDTO>();

        foreach (var itm in items)
        {
            movsByItem.TryGetValue(itm.id, out var mov);
            openingByItem.TryGetValue(itm.id, out var opening);

            decimal closingQty = opening.qty + mov.purQty + mov.saleRetQty + mov.inQty
                                - mov.purRetQty - mov.saleQty - mov.outQty;
            decimal closingRate = closingRates.TryGetValue(itm.id, out var cr) ? cr : 0;
            decimal closingAmt = Math.Round(closingQty * closingRate, 2);

            var row = new StockGroupDetailItemDTO
            {
                ItemId = itm.id,
                Item = itm.name,
                Unit = units.TryGetValue(itm.unitid, out var un) ? un : "",
                HsnCode = itm.hsncode,
                Opening = new StockMovementDTO { Qty = opening.qty, Amount = opening.val },
                Purchase = new StockMovementDTO { Qty = mov.purQty, Amount = mov.purAmt },
                PurchaseReturn = new StockMovementDTO { Qty = mov.purRetQty, Amount = mov.purRetAmt },
                Sale = new StockMovementDTO { Qty = mov.saleQty, Amount = mov.saleAmt },
                SaleReturn = new StockMovementDTO { Qty = mov.saleRetQty, Amount = mov.saleRetAmt },
                StockIn = new StockMovementDTO { Qty = mov.inQty, Amount = mov.inAmt },
                StockOut = new StockMovementDTO { Qty = mov.outQty, Amount = mov.outAmt },
                Closing = new StockMovementDTO { Qty = closingQty, Amount = closingAmt },
            };

            if (!resultByGroup.TryGetValue(itm.stockgroupid, out var grpDto))
            {
                groups.TryGetValue(itm.stockgroupid, out var grp);
                grpDto = new StockGroupDetailDTO
                {
                    GroupId = itm.stockgroupid,
                    GroupName = grp?.name ?? "",
                };
                resultByGroup[itm.stockgroupid] = grpDto;
            }
            grpDto.Items.Add(row);
        }

        // Compute group totals
        foreach (var grpDto in resultByGroup.Values)
        {
            var tot = new StockGroupDetailItemDTO { Item = "Total" };
            foreach (var r in grpDto.Items)
            {
                tot.Opening.Qty += r.Opening.Qty;    tot.Opening.Amount += r.Opening.Amount;
                tot.Purchase.Qty += r.Purchase.Qty;  tot.Purchase.Amount += r.Purchase.Amount;
                tot.PurchaseReturn.Qty += r.PurchaseReturn.Qty; tot.PurchaseReturn.Amount += r.PurchaseReturn.Amount;
                tot.Sale.Qty += r.Sale.Qty;          tot.Sale.Amount += r.Sale.Amount;
                tot.SaleReturn.Qty += r.SaleReturn.Qty; tot.SaleReturn.Amount += r.SaleReturn.Amount;
                tot.StockIn.Qty += r.StockIn.Qty;    tot.StockIn.Amount += r.StockIn.Amount;
                tot.StockOut.Qty += r.StockOut.Qty;  tot.StockOut.Amount += r.StockOut.Amount;
                tot.Closing.Qty += r.Closing.Qty;    tot.Closing.Amount += r.Closing.Amount;
            }
            grpDto.GroupTotal = tot;
        }

        return resultByGroup.Values.OrderBy(g => g.GroupName).ToList();
    }

    // ── Report 07: Item Wise Stock Register ───────────────────────────────────

    public async Task<List<StockRegisterRowDTO>> GetItemStockRegisterAsync(
        int branchId, int itemId, DateTime fromDate, DateTime toDate,
        int locationId = 0, int stockGroupId = 0, string valuationMethod = "LastPurchaseRate")
    {
        // If stockGroupId filter provided but item doesn't belong to that group, return empty
        if (stockGroupId > 0 && itemId > 0)
        {
            var itemGroup = await _db.itemmaster.AsNoTracking()
                .Where(x => x.id == itemId && x.branchid == branchId)
                .Select(x => x.stockgroupid).FirstOrDefaultAsync();
            if (itemGroup != stockGroupId) return new List<StockRegisterRowDTO>();
        }

        // Opening entry
        var openingQuery = _db.itemopeningstock.AsNoTracking()
            .Where(o => o.branchid == branchId && o.itemid == itemId);
        if (locationId > 0) openingQuery = openingQuery.Where(o => o.locationid == locationId);
        var openingRows = await openingQuery.ToListAsync();
        decimal openingQty = openingRows.Sum(o => o.qty);
        decimal openingVal = openingRows.Sum(o => o.value);

        // All transactions up to ToDate for FIFO building
        int[] allSubTypes = {
            (int)Enums.VoucherSubType.StockPurchase,
            (int)Enums.VoucherSubType.StockSale,
            (int)Enums.VoucherSubType.StockPurchaseReturn,
            (int)Enums.VoucherSubType.StockSaleReturn,
            (int)Enums.VoucherSubType.StockIssue,
            (int)Enums.VoucherSubType.StockAdjustmentIn,
            (int)Enums.VoucherSubType.StockAdjustmentOut,
            (int)Enums.VoucherSubType.StockTransfer,
        };

        var allVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && allSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate <= toDate)
            .OrderBy(v => v.VoucherDate).ThenBy(v => v.VoucherNo).ThenBy(v => v.Id)
            .ToListAsync();

        var allVIds = allVouchers.Select(v => v.Id).ToList();
        var allDetails = new List<StockVoucherDetail>();
        if (allVIds.Any())
        {
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && allVIds.Contains(d.voucherid)
                         && d.itemid == itemId);
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId
                              || d.fromlocationid == locationId
                              || d.tolocationid == locationId);
            allDetails = await q.ToListAsync();
        }

        // Party names
        var vIdsForParty = allDetails.Select(d => d.voucherid).Distinct().ToList();
        var glEntries = vIdsForParty.Any()
            ? await _db.vouchercreditdebitdetails.AsNoTracking()
                .Where(e => e.BrId == branchId && vIdsForParty.Contains(e.VoucherID))
                .ToListAsync()
            : [];
        var accIds2 = glEntries.Select(e => e.AccountId).Distinct().ToList();
        var accNames2 = accIds2.Any()
            ? await _db.accountmaster.AsNoTracking()
                .Where(a => accIds2.Contains(a.ID) && a.BranchId == branchId)
                .ToDictionaryAsync(a => a.ID, a => a.AccountName ?? "")
            : new Dictionary<int, string>();
        var glByV2 = glEntries.GroupBy(e => e.VoucherID).ToDictionary(g => g.Key, g => g.ToList());

        string GetPartyForVoucher(int vId, bool stockIsDr)
        {
            if (!glByV2.TryGetValue(vId, out var vgl)) return "";
            var entry = stockIsDr
                ? vgl.Where(e => e.VoucherEntryType == "Cr").OrderByDescending(e => e.VoucherAmount).FirstOrDefault()
                : vgl.Where(e => e.VoucherEntryType == "Dr").OrderByDescending(e => e.VoucherAmount).FirstOrDefault();
            return entry != null && accNames2.TryGetValue(entry.AccountId, out var n) ? n : "";
        }

        // Valuation state
        bool useFifo = valuationMethod == "FIFO";
        bool useWA   = valuationMethod == "WeightedAverage";
        // For LastPurchaseRate: track last purchase rate seen
        decimal lastPurchaseRate = openingQty > 0 ? openingVal / openingQty : 0;
        decimal waRate = lastPurchaseRate; // weighted-average rate

        var fifoLots = new List<(decimal qty, decimal rate)>();
        if (openingQty > 0)
            fifoLots.Add((openingQty, openingQty > 0 ? openingVal / openingQty : 0));

        decimal runQty = openingQty;
        decimal runVal = openingVal;

        var voucherMap = allVouchers.ToDictionary(v => v.Id);
        var detailsByVoucher = allDetails.GroupBy(d => d.voucherid)
            .ToDictionary(g => g.Key, g => g.ToList());

        var rows = new List<StockRegisterRowDTO>();

        // Opening row (before period — but only shown as first row)
        rows.Add(new StockRegisterRowDTO
        {
            Date = fromDate.Date,
            VoucherNo = 0,
            VoucherType = "Opening",
            Particulars = "Opening Balance",
            IsOpening = true,
            InQty = openingQty,
            InRate = openingQty > 0 ? Math.Round(openingVal / openingQty, 4) : 0,
            InAmt = openingVal,
            ClosingQty = openingQty,
            ClosingAmt = openingVal,
        });

        // Process transactions before period to build FIFO state (without outputting rows)
        foreach (var v in allVouchers.Where(v => v.VoucherDate < fromDate))
        {
            if (!detailsByVoucher.TryGetValue(v.Id, out var dlist)) continue;
            foreach (var d in dlist)
            {
                bool isTransfer = v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer;
                bool isIn = v.VoucherSubType is
                    (int)Enums.VoucherSubType.StockPurchase or
                    (int)Enums.VoucherSubType.StockSaleReturn or
                    (int)Enums.VoucherSubType.StockAdjustmentIn
                    || (isTransfer && (locationId <= 0 || d.tolocationid == locationId));
                bool isOut = v.VoucherSubType is
                    (int)Enums.VoucherSubType.StockSale or
                    (int)Enums.VoucherSubType.StockPurchaseReturn or
                    (int)Enums.VoucherSubType.StockIssue or
                    (int)Enums.VoucherSubType.StockAdjustmentOut
                    || (isTransfer && locationId > 0 && d.fromlocationid == locationId);

                if (isIn)
                {
                    fifoLots.Add((d.qty, d.rate));
                    if (useFifo) { runQty += d.qty; runVal += d.amount; }
                    else if (useWA)
                    {
                        decimal totalQty = runQty + d.qty;
                        waRate = totalQty > 0 ? (runQty * waRate + d.qty * d.rate) / totalQty : d.rate;
                        runQty = totalQty; runVal = runQty * waRate;
                    }
                    else // LastPurchaseRate
                    {
                        if (v.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase) lastPurchaseRate = d.rate;
                        runQty += d.qty; runVal = runQty * lastPurchaseRate;
                    }
                }
                else if (isOut)
                {
                    ConsumeFifo(fifoLots, d.qty);
                    runQty -= d.qty;
                    if (useFifo) runVal = fifoLots.Sum(l => l.qty * l.rate);
                    else if (useWA) { runVal = runQty * waRate; }
                    else { runVal = runQty * lastPurchaseRate; }
                }
            }
        }

        // Update opening row to reflect pre-period state
        decimal periodOpenQty = runQty;
        decimal periodOpenVal = runVal;
        rows[0].InQty      = periodOpenQty;
        rows[0].InAmt      = periodOpenVal;
        rows[0].ClosingQty = periodOpenQty;
        rows[0].ClosingAmt = periodOpenVal;
        rows[0].InRate     = periodOpenQty > 0 ? Math.Round(periodOpenVal / periodOpenQty, 4) : 0;

        // Now process period transactions and output rows
        foreach (var v in allVouchers.Where(v => v.VoucherDate >= fromDate))
        {
            if (!detailsByVoucher.TryGetValue(v.Id, out var dlist)) continue;
            foreach (var d in dlist)
            {
                bool isTransfer = v.VoucherSubType == (int)Enums.VoucherSubType.StockTransfer;
                bool isIn = v.VoucherSubType is
                    (int)Enums.VoucherSubType.StockPurchase or
                    (int)Enums.VoucherSubType.StockSaleReturn or
                    (int)Enums.VoucherSubType.StockAdjustmentIn
                    || (isTransfer && (locationId <= 0 || d.tolocationid == locationId));
                bool isOut = !isIn && (v.VoucherSubType is
                    (int)Enums.VoucherSubType.StockSale or
                    (int)Enums.VoucherSubType.StockPurchaseReturn or
                    (int)Enums.VoucherSubType.StockIssue or
                    (int)Enums.VoucherSubType.StockAdjustmentOut
                    || (isTransfer && locationId > 0 && d.fromlocationid == locationId));

                decimal cost = 0;
                if (isIn)
                {
                    fifoLots.Add((d.qty, d.rate));
                    if (useFifo) { runQty += d.qty; }
                    else if (useWA)
                    {
                        decimal totalQty = runQty + d.qty;
                        waRate = totalQty > 0 ? (runQty * waRate + d.qty * d.rate) / totalQty : d.rate;
                        runQty = totalQty;
                    }
                    else // LastPurchaseRate
                    {
                        if (v.VoucherSubType == (int)Enums.VoucherSubType.StockPurchase) lastPurchaseRate = d.rate;
                        runQty += d.qty;
                    }
                }
                else if (isOut)
                {
                    cost = ConsumeFifo(fifoLots, d.qty);
                    runQty -= d.qty;
                    if (!useFifo) cost = d.qty * (useWA ? waRate : lastPurchaseRate);
                }

                if (useFifo) runVal = fifoLots.Sum(l => l.qty * l.rate);
                else if (useWA) runVal = runQty * waRate;
                else runVal = runQty * lastPurchaseRate;

                bool stockDr = v.VoucherSubType is
                    (int)Enums.VoucherSubType.StockPurchase or
                    (int)Enums.VoucherSubType.StockSaleReturn or
                    (int)Enums.VoucherSubType.StockAdjustmentIn;
                string particulars = GetPartyForVoucher(v.Id, stockDr);
                if (string.IsNullOrEmpty(particulars))
                    particulars = isTransfer
                        ? (isIn ? $"Transfer In" : $"Transfer Out")
                        : SubTypeLabel(v.VoucherSubType);

                rows.Add(new StockRegisterRowDTO
                {
                    Date = v.VoucherDate,
                    VoucherNo = v.VoucherNo,
                    VoucherType = SubTypeLabel(v.VoucherSubType),
                    Particulars = particulars,
                    InQty = isIn ? d.qty : 0,
                    InRate = isIn ? d.rate : 0,
                    InAmt = isIn ? (useFifo ? d.amount : d.qty * (useWA ? waRate : lastPurchaseRate)) : 0,
                    OutQty = isOut ? d.qty : 0,
                    OutRate = isOut ? (d.qty > 0 ? Math.Round(cost / d.qty, 4) : 0) : 0,
                    OutAmt = isOut ? cost : 0,
                    ClosingQty = runQty,
                    ClosingAmt = runVal,
                });
            }
        }

        return rows;
    }

    // ── Report 09: Location-wise Trading Account ──────────────────────────────

    public async Task<LocationTradingAccountDTO> GetLocationTradingAccountAsync(
        int branchId, DateTime fromDate, DateTime toDate,
        int locationId = 0, int groupId = 0, string valuationMethod = "LastPurchaseRate")
    {
        // Reuse GetStockGroupDetailAsync — it already computes all movements per group
        // with effective opening (pre-period transactions included) and chosen valuation.
        var detail = await GetStockGroupDetailAsync(
            branchId, fromDate, toDate, locationId, groupId, 0, valuationMethod);

        var groups = detail.Select(g => new LocationTradingGroupDTO
        {
            GroupId        = g.GroupId,
            GroupName      = g.GroupName,
            Opening        = Math.Round(g.GroupTotal.Opening.Amount, 2),
            Purchase       = Math.Round(g.GroupTotal.Purchase.Amount, 2),
            PurchaseReturn = Math.Round(g.GroupTotal.PurchaseReturn.Amount, 2),
            Sale           = Math.Round(g.GroupTotal.Sale.Amount, 2),
            SaleReturn     = Math.Round(g.GroupTotal.SaleReturn.Amount, 2),
            StockIn        = Math.Round(g.GroupTotal.StockIn.Amount, 2),
            StockOut       = Math.Round(g.GroupTotal.StockOut.Amount, 2),
            Closing        = Math.Round(g.GroupTotal.Closing.Amount, 2),
        }).ToList();

        decimal totOpen    = groups.Sum(g => g.Opening);
        decimal totPur     = groups.Sum(g => g.Purchase);
        decimal totPurRet  = groups.Sum(g => g.PurchaseReturn);
        decimal totSale    = groups.Sum(g => g.Sale);
        decimal totSaleRet = groups.Sum(g => g.SaleReturn);
        decimal totClose   = groups.Sum(g => g.Closing);
        decimal totStockIn = groups.Sum(g => g.StockIn);
        decimal totStockOut= groups.Sum(g => g.StockOut);

        decimal netPurchase = totPur - totPurRet;
        decimal netSales    = totSale - totSaleRet;

        decimal debitTotal  = totOpen   + netPurchase  + totStockOut;
        decimal creditTotal = netSales  + totClose     + totStockIn;

        decimal grossProfit = creditTotal > debitTotal ? Math.Round(creditTotal - debitTotal, 2) : 0;
        decimal grossLoss   = debitTotal > creditTotal ? Math.Round(debitTotal  - creditTotal, 2) : 0;
        decimal grandTotal  = debitTotal + grossProfit;   // == creditTotal + grossLoss

        return new LocationTradingAccountDTO
        {
            Groups             = groups,
            TotalOpening       = Math.Round(totOpen, 2),
            TotalPurchase      = Math.Round(totPur, 2),
            TotalPurchaseReturn= Math.Round(totPurRet, 2),
            NetPurchase        = Math.Round(netPurchase, 2),
            TotalSale          = Math.Round(totSale, 2),
            TotalSaleReturn    = Math.Round(totSaleRet, 2),
            NetSales           = Math.Round(netSales, 2),
            TotalClosing       = Math.Round(totClose, 2),
            TotalStockIn       = Math.Round(totStockIn, 2),
            TotalStockOut      = Math.Round(totStockOut, 2),
            GrossProfit        = grossProfit,
            GrossLoss          = grossLoss,
            GrandTotal         = Math.Round(grandTotal, 2),
        };
    }

    // ── Report 08: Trading Account ────────────────────────────────────────────

    public async Task<TradingAccountDTO> GetTradingAccountAsync(
        int branchId, DateTime fromDate, DateTime toDate,
        int locationId = 0, string valuationMethod = "WeightedAverage")
    {
        // Opening stock value
        var openingQuery = _db.itemopeningstock.AsNoTracking()
            .Where(o => o.branchid == branchId);
        if (locationId > 0) openingQuery = openingQuery.Where(o => o.locationid == locationId);
        decimal openingStockValue = await openingQuery.SumAsync(o => o.value);

        // Load all items
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => x.branchid == branchId && x.isactive)
            .ToListAsync();
        var allItemIds = items.Select(i => i.id).ToHashSet();
        var groupIds = items.Select(i => i.stockgroupid).Distinct().ToList();
        var groups = await _db.stockgroup.AsNoTracking()
            .Where(g => groupIds.Contains(g.id) && g.branchid == branchId)
            .ToDictionaryAsync(g => g.id, g => g.name);
        var itemToGroup = items.ToDictionary(i => i.id, i => i.stockgroupid);

        int[] allSubTypes = {
            (int)Enums.VoucherSubType.StockPurchase,
            (int)Enums.VoucherSubType.StockSale,
            (int)Enums.VoucherSubType.StockPurchaseReturn,
            (int)Enums.VoucherSubType.StockSaleReturn,
            (int)Enums.VoucherSubType.StockIssue,
            (int)Enums.VoucherSubType.StockAdjustmentIn,
            (int)Enums.VoucherSubType.StockAdjustmentOut,
            (int)Enums.VoucherSubType.StockTransfer,
        };

        var periodVouchers = await _db.voucher.AsNoTracking()
            .Where(v => v.BrID == branchId
                     && v.VoucherType == 11
                     && allSubTypes.Contains(v.VoucherSubType)
                     && v.VoucherDate >= fromDate
                     && v.VoucherDate <= toDate)
            .ToListAsync();

        var periodVIds = periodVouchers.Select(v => v.Id).ToList();
        var periodDetails = new List<StockVoucherDetail>();
        if (periodVIds.Any())
        {
            var q = _db.stockvoucherdetail.AsNoTracking()
                .Where(d => d.branchid == branchId
                         && periodVIds.Contains(d.voucherid)
                         && allItemIds.Contains(d.itemid));
            if (locationId > 0)
                q = q.Where(d => d.locationid == locationId
                              || d.fromlocationid == locationId
                              || d.tolocationid == locationId);
            periodDetails = await q.ToListAsync();
        }

        var periodVMap = periodVouchers.ToDictionary(v => v.Id);

        // Aggregate per group
        var groupAggs = new Dictionary<int, (decimal pur, decimal purRet, decimal sale, decimal saleRet, decimal expOut, decimal incIn)>();

        foreach (var d in periodDetails)
        {
            if (!periodVMap.TryGetValue(d.voucherid, out var v)) continue;
            int gId = itemToGroup.TryGetValue(d.itemid, out var g) ? g : 0;
            if (!groupAggs.ContainsKey(gId)) groupAggs[gId] = (0, 0, 0, 0, 0, 0);
            var agg = groupAggs[gId];

            switch (v.VoucherSubType)
            {
                case (int)Enums.VoucherSubType.StockPurchase:
                    groupAggs[gId] = agg with { pur = agg.pur + d.amount }; break;
                case (int)Enums.VoucherSubType.StockPurchaseReturn:
                    groupAggs[gId] = agg with { purRet = agg.purRet + d.amount }; break;
                case (int)Enums.VoucherSubType.StockSale:
                    groupAggs[gId] = agg with { sale = agg.sale + d.amount }; break;
                case (int)Enums.VoucherSubType.StockSaleReturn:
                    groupAggs[gId] = agg with { saleRet = agg.saleRet + d.amount }; break;
                case (int)Enums.VoucherSubType.StockIssue:
                case (int)Enums.VoucherSubType.StockAdjustmentOut:
                    groupAggs[gId] = agg with { expOut = agg.expOut + d.amount }; break;
                case (int)Enums.VoucherSubType.StockAdjustmentIn:
                    groupAggs[gId] = agg with { incIn = agg.incIn + d.amount }; break;
            }
        }

        // Compute opening and closing stock via valuation
        // groupDetail now has effective opening (itemopeningstock + pre-period transactions) built in
        var groupDetail = await GetStockGroupDetailAsync(branchId, fromDate, toDate, locationId, 0, 0, valuationMethod);
        decimal closingStockValue = groupDetail.Sum(g => g.GroupTotal.Closing.Amount);
        // Use the effective opening from groupDetail so it matches the closing calculation
        decimal effectiveOpeningStockValue = groupDetail.Sum(g => g.GroupTotal.Opening.Amount);
        if (effectiveOpeningStockValue > 0) openingStockValue = effectiveOpeningStockValue;
        var closingByGroup = groupDetail.ToDictionary(g => g.GroupId, g => g.GroupTotal.Closing.Amount);
        var openingByGroup  = groupDetail.ToDictionary(g => g.GroupId, g => g.GroupTotal.Opening.Amount);

        decimal totalPur = groupAggs.Values.Sum(a => a.pur);
        decimal totalPurRet = groupAggs.Values.Sum(a => a.purRet);
        decimal totalSale = groupAggs.Values.Sum(a => a.sale);
        decimal totalSaleRet = groupAggs.Values.Sum(a => a.saleRet);
        decimal totalExpOut = groupAggs.Values.Sum(a => a.expOut);
        decimal totalIncIn = groupAggs.Values.Sum(a => a.incIn);

        decimal netPurchase = totalPur - totalPurRet;
        decimal netSales = totalSale - totalSaleRet;

        // Also include groups that have opening/closing stock but no period transactions
        foreach (var gd in groupDetail)
        {
            if (!groupAggs.ContainsKey(gd.GroupId))
                groupAggs[gd.GroupId] = (0, 0, 0, 0, 0, 0);
        }

        // Build group rows
        var groupRows = groupAggs
            .Select(kv =>
            {
                groups.TryGetValue(kv.Key, out var gname);
                closingByGroup.TryGetValue(kv.Key, out var cs);
                openingByGroup.TryGetValue(kv.Key, out var os);
                return new TradingAccountGroupDTO
                {
                    GroupName = gname ?? "",
                    OpeningStock = os,
                    Purchase = kv.Value.pur,
                    PurchaseReturn = kv.Value.purRet,
                    Sale = kv.Value.sale,
                    SaleReturn = kv.Value.saleRet,
                    TradeExpenses = kv.Value.expOut,
                    TradeIncome = kv.Value.incIn,
                    ClosingStock = cs,
                };
            })
            .OrderBy(g => g.GroupName)
            .ToList();

        // Location name + direct accounts
        string locationName = "All Locations";
        var directExpenses = new List<DirectAccountItemDTO>();
        var directIncome   = new List<DirectAccountItemDTO>();
        if (locationId > 0)
        {
            var loc = await _db.inventorylocation.AsNoTracking()
                .FirstOrDefaultAsync(l => l.id == locationId && l.branchid == branchId);
            if (loc != null)
            {
                locationName = loc.name;
                (directExpenses, directIncome) = await GetDirectAccountAmountsAsync(
                    branchId, new[] { loc }, fromDate, toDate);
            }
        }
        else
        {
            var allLocs = await _db.inventorylocation.AsNoTracking()
                .Where(l => l.branchid == branchId).ToListAsync();
            if (allLocs.Any())
                (directExpenses, directIncome) = await GetDirectAccountAmountsAsync(
                    branchId, allLocs, fromDate, toDate);
        }

        decimal totalDirectExp = directExpenses.Sum(x => x.Amount);
        decimal totalDirectInc = directIncome.Sum(x => x.Amount);

        // Recompute totals with direct accounts included
        decimal debitSubTotalFinal  = openingStockValue + netPurchase + totalExpOut + totalDirectExp;
        decimal creditSubTotalFinal = netSales + closingStockValue + totalIncIn + totalDirectInc;
        decimal grossProfitFinal = creditSubTotalFinal > debitSubTotalFinal ? creditSubTotalFinal - debitSubTotalFinal : 0;
        decimal grossLossFinal   = debitSubTotalFinal > creditSubTotalFinal ? debitSubTotalFinal - creditSubTotalFinal : 0;

        return new TradingAccountDTO
        {
            LocationName = locationName,
            OpeningStockValue = openingStockValue,
            Purchase = totalPur,
            PurchaseReturn = totalPurRet,
            NetPurchase = netPurchase,
            TradeExpenses = totalExpOut,
            DirectExpenses = directExpenses,
            TotalDirectExpenses = totalDirectExp,
            GrossProfit = grossProfitFinal,
            Sales = totalSale,
            SaleReturn = totalSaleRet,
            NetSales = netSales,
            TradeIncome = totalIncIn,
            ClosingStockValue = closingStockValue,
            DirectIncome = directIncome,
            TotalDirectIncome = totalDirectInc,
            GrossLoss = grossLossFinal,
            TotalDebit  = debitSubTotalFinal  + grossProfitFinal,
            TotalCredit = creditSubTotalFinal + grossLossFinal,
            Groups = groupRows,
        };
    }

    // Accepts one or more locations so the same method works for single-location and All-Locations.
    // Uses voucher.VoucherDate for the date filter instead of ValueDate, which can be null on GL entries.
    private async Task<(List<DirectAccountItemDTO> expenses, List<DirectAccountItemDTO> income)>
        GetDirectAccountAmountsAsync(int branchId, IEnumerable<InventoryLocation> locations, DateTime fromDate, DateTime toDate)
    {
        var expenseAccIds = new HashSet<int>();
        var incomeAccIds  = new HashSet<int>();
        var roundoffIds   = new HashSet<int>();

        foreach (var loc in locations)
        {
            if (loc.loadingaccid.HasValue)            expenseAccIds.Add(loc.loadingaccid.Value);
            if (loc.salesmanaccid.HasValue)           expenseAccIds.Add(loc.salesmanaccid.Value);
            if (loc.otherdirectexpenseaccid.HasValue) expenseAccIds.Add(loc.otherdirectexpenseaccid.Value);
            if (loc.otherdirectincomeaccid.HasValue)  incomeAccIds.Add(loc.otherdirectincomeaccid.Value);
            if (loc.roundoffaccid.HasValue)           roundoffIds.Add(loc.roundoffaccid.Value);
        }

        var allAccIds = expenseAccIds.Concat(incomeAccIds).Concat(roundoffIds).ToHashSet();
        if (!allAccIds.Any()) return ([], []);

        // Step 1: load ALL GL entries for these account IDs (no date filter yet —
        // ValueDate is nullable and unreliable on inventory/journal voucher GL rows).
        var allGlForAccs = await _db.vouchercreditdebitdetails.AsNoTracking()
            .Where(e => e.BrId == branchId && allAccIds.Contains(e.AccountId))
            .ToListAsync();

        if (!allGlForAccs.Any()) return ([], []);

        // Step 2: look up VoucherDate from the voucher table for those voucher IDs.
        var vIdsFromGl = allGlForAccs.Select(e => e.VoucherID).Distinct().ToList();
        var voucherDateMap = await _db.voucher.AsNoTracking()
            .Where(v => vIdsFromGl.Contains(v.Id))
            .ToDictionaryAsync(v => v.Id, v => v.VoucherDate);

        // Step 3: filter to the period in memory — avoids LINQ join translation issues
        // and EntryStatus quirks (some voucher types leave it null).
        var glEntries = allGlForAccs
            .Where(e => voucherDateMap.TryGetValue(e.VoucherID, out var vd)
                     && vd >= fromDate && vd <= toDate)
            .ToList();

        if (!glEntries.Any()) return ([], []);

        var nameMap = await _db.accountmaster.AsNoTracking()
            .Where(a => allAccIds.Contains(a.ID) && a.BranchId == branchId)
            .ToDictionaryAsync(a => a.ID, a => a.AccountName ?? "");

        var drByAcc = glEntries.Where(e => e.VoucherEntryType == "Dr")
            .GroupBy(e => e.AccountId).ToDictionary(g => g.Key, g => g.Sum(e => e.VoucherAmount));
        var crByAcc = glEntries.Where(e => e.VoucherEntryType == "Cr")
            .GroupBy(e => e.AccountId).ToDictionary(g => g.Key, g => g.Sum(e => e.VoucherAmount));

        var expenses = new List<DirectAccountItemDTO>();
        var income   = new List<DirectAccountItemDTO>();

        foreach (var id in expenseAccIds)
        {
            drByAcc.TryGetValue(id, out var dr);
            crByAcc.TryGetValue(id, out var cr);
            decimal net = Math.Round(dr - cr, 2);
            if (net != 0)
                expenses.Add(new DirectAccountItemDTO { Name = nameMap.GetValueOrDefault(id, $"Acc#{id}"), Amount = Math.Abs(net) });
        }

        foreach (var id in incomeAccIds)
        {
            drByAcc.TryGetValue(id, out var dr);
            crByAcc.TryGetValue(id, out var cr);
            decimal net = Math.Round(cr - dr, 2);
            if (net != 0)
                income.Add(new DirectAccountItemDTO { Name = nameMap.GetValueOrDefault(id, $"Acc#{id}"), Amount = Math.Abs(net) });
        }

        foreach (var rid in roundoffIds)
        {
            drByAcc.TryGetValue(rid, out var rDr);
            crByAcc.TryGetValue(rid, out var rCr);
            decimal rNet = Math.Round(rDr - rCr, 2);
            string rName = nameMap.GetValueOrDefault(rid, "Round-off");
            if (rNet > 0) expenses.Add(new DirectAccountItemDTO { Name = rName + " (Loss)", Amount = rNet });
            else if (rNet < 0) income.Add(new DirectAccountItemDTO { Name = rName + " (Gain)", Amount = Math.Abs(rNet) });
        }

        return (expenses, income);
    }
}
