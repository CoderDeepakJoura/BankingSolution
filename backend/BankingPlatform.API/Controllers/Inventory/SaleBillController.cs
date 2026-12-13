using BankingPlatform.API.Common;
using BankingPlatform.API.Common.CommonFunctions;
using BankingPlatform.API.DTO;
using BankingPlatform.API.DTO.Inventory;
using BankingPlatform.API.Service.Inventory;
using BankingPlatform.API.Services;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.GST;
using BankingPlatform.Infrastructure.Models.Inventory;
using BankingPlatform.Infrastructure.Models.voucher;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Controllers.Inventory;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class SaleBillController : ControllerBase
{
    private readonly BankingDbContext _db;
    private readonly StockVoucherService _svc;
    private readonly CommonFunctions _cf;
    private readonly MemberService _memberService;
    private readonly ILogger<SaleBillController> _logger;

    public SaleBillController(BankingDbContext db, StockVoucherService svc, CommonFunctions cf,
        MemberService memberService, ILogger<SaleBillController> logger)
    {
        _db = db;
        _svc = svc;
        _cf = cf;
        _memberService = memberService;
        _logger = logger;
    }

    // ── Next Bill Number ──────────────────────────────────────────────────────

    [HttpGet("next-bill-no/{branchId}")]
    public async Task<IActionResult> GetNextBillNo(int branchId)
    {
        int max = await _db.salebill.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .MaxAsync(x => (int?)x.billno) ?? 0;
        return Ok(new { Success = true, NextBillNo = max + 1 });
    }

    // ── Account GST Info (for auto-filling party details) ─────────────────────

    [HttpGet("account-gst-info/{branchId}/{accId}")]
    public async Task<IActionResult> GetAccountGstInfo(int branchId, int accId)
    {
        var gst = await _db.accgstinfo.AsNoTracking()
            .Where(x => x.BranchId == branchId && x.AccId == accId)
            .Select(x => new { x.GSTInNo, x.AddressLine1, x.AddressLine2, x.StateId })
            .FirstOrDefaultAsync();

        return Ok(new
        {
            Success = true,
            GstInNo = gst?.GSTInNo ?? "",
            AddressLine1 = gst?.AddressLine1 ?? "",
            AddressLine2 = gst?.AddressLine2 ?? "",
            StateId = gst?.StateId ?? 0,
        });
    }

    // ── List Bills ────────────────────────────────────────────────────────────

    [HttpGet("list/{branchId}")]
    public async Task<IActionResult> ListBills(int branchId, [FromQuery] bool? isPosted = null)
    {
        var query = _db.salebill.AsNoTracking()
            .Where(x => x.branchid == branchId);

        if (isPosted.HasValue)
            query = query.Where(x => x.isposted == isPosted.Value);

        var bills = await query
            .OrderByDescending(x => x.billdate)
            .ThenByDescending(x => x.billno)
            .Select(x => new
            {
                x.id, x.billno, x.billdate, x.customertype,
                x.customerid, x.customername, x.locationid,
                x.subtotal, x.taxamount, x.totalamount,
                x.isposted, x.voucherid, x.narration, x.createdat
            })
            .ToListAsync();

        return Ok(new { Success = true, Data = bills });
    }

    // ── Get Single Bill ───────────────────────────────────────────────────────

    [HttpGet("{id}/{branchId}")]
    public async Task<IActionResult> GetBill(int id, int branchId)
    {
        var bill = await _db.salebill.AsNoTracking()
            .FirstOrDefaultAsync(x => x.id == id && x.branchid == branchId);
        if (bill == null) return NotFound(new ResponseDto { Success = false, Message = "Bill not found." });

        var details = await _db.salebilldetail.AsNoTracking()
            .Where(x => x.billid == id && x.branchid == branchId)
            .ToListAsync();

        var itemIds = details.Select(d => d.itemid).Distinct().ToList();
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => itemIds.Contains(x.id) && x.branchid == branchId)
            .Select(x => new { x.id, x.name }).ToListAsync();

        var locName = bill.locationid.HasValue
            ? await _db.inventorylocation.AsNoTracking()
                .Where(x => x.id == bill.locationid && x.branchid == branchId)
                .Select(x => x.name).FirstOrDefaultAsync()
            : null;

        var adjustments = await _db.salebilladjustment.AsNoTracking()
            .Where(x => x.billid == id && x.branchid == branchId)
            .ToListAsync();

        var result = new SaleBillResultDTO
        {
            Id = bill.id, BranchId = bill.branchid, BillNo = bill.billno,
            BillDate = bill.billdate, CustomerType = bill.customertype,
            CustomerId = bill.customerid, CustomerName = bill.customername,
            LocationId = bill.locationid, LocationName = locName,
            Subtotal = bill.subtotal, TaxAmount = bill.taxamount, TotalAmount = bill.totalamount,
            SaleType = bill.saletype, CashPaid = bill.cashpaid,
            AdjAmount = bill.adjamount, NetBillAmount = bill.netbillamount,
            IsPosted = bill.isposted, VoucherId = bill.voucherid, Narration = bill.narration,
            CreatedAt = bill.createdat,
            Items = details.Select(d =>
            {
                var itm = items.FirstOrDefault(i => i.id == d.itemid);
                decimal taxPct = d.amount > 0 ? Math.Round(d.taxamount / d.amount * 100, 2) : 0;
                return new SaleBillDetailResultDTO
                {
                    ItemId = d.itemid, ItemName = itm?.name ?? $"Item #{d.itemid}",
                    LocationId = d.locationid, Qty = d.qty, Rate = d.rate, Amount = d.amount,
                    TaxTypeId = d.taxtypeid, TaxPercent = taxPct,
                    TaxAmount = d.taxamount, NetAmount = d.netamount,
                };
            }).ToList(),
            Adjustments = adjustments.Select(a => new SaleBillAdjustmentDTO
            {
                AdjType = a.adjtype, AccId = a.accid, Amount = a.amount, IsAdd = a.isadd,
            }).ToList(),
        };

        return Ok(new { Success = true, Data = result });
    }

    // ── Save Bill ─────────────────────────────────────────────────────────────

    [HttpPost("save")]
    public async Task<IActionResult> SaveBill([FromBody] SaleBillSaveDTO dto)
    {
        if (dto.Items == null || dto.Items.Count == 0)
            return BadRequest(new ResponseDto { Success = false, Message = "At least one item is required." });

        using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            // Use provided bill no or auto-generate
            int billNo;
            if (int.TryParse(dto.SaleBillNo, out int provided) && provided > 0)
                billNo = provided;
            else
            {
                int maxBillNo = await _db.salebill.AsNoTracking()
                    .Where(x => x.branchid == dto.BranchId)
                    .MaxAsync(x => (int?)x.billno) ?? 0;
                billNo = maxBillNo + 1;
            }

            decimal subtotal = 0, totalTax = 0;
            foreach (var item in dto.Items)
            {
                subtotal += item.Amount;
                totalTax += item.TaxAmount;
            }
            decimal grandTotal = subtotal + totalTax;

            // Compute adjustment total
            decimal adjAmount = 0;
            foreach (var adj in dto.Adjustments ?? new())
                adjAmount += adj.IsAdd ? adj.Amount : -adj.Amount;

            decimal netBillAmount = grandTotal + adjAmount;
            decimal cashPaid = dto.SaleType == "FullCash" ? netBillAmount
                             : dto.SaleType == "FullCredit" ? 0
                             : dto.CashPaid;

            var bill = new SaleBill
            {
                branchid    = dto.BranchId,
                billno      = billNo,
                billdate    = DateTime.SpecifyKind(dto.BillDate, DateTimeKind.Unspecified),
                customertype = dto.CustomerType,
                customerid  = dto.CustomerId,
                customername = dto.CustomerName?.Trim(),
                locationid  = dto.LocationId > 0 ? dto.LocationId : null,
                subtotal    = subtotal,
                taxamount   = totalTax,
                totalamount = grandTotal,
                saletype    = dto.SaleType,
                cashpaid    = cashPaid,
                adjamount   = adjAmount,
                netbillamount = netBillAmount,
                narration   = dto.Narration?.Trim(),
                taxmode     = string.IsNullOrWhiteSpace(dto.TaxMode) ? "CGST+SGST" : dto.TaxMode,
                createdat   = DateTime.Now,
            };
            await _db.salebill.AddAsync(bill);
            await _db.SaveChangesAsync();

            foreach (var item in dto.Items)
            {
                await _db.salebilldetail.AddAsync(new SaleBillDetail
                {
                    branchid   = dto.BranchId,
                    billid     = bill.id,
                    itemid     = item.ItemId,
                    locationid = item.LocationId > 0 ? item.LocationId : dto.LocationId,
                    qty        = item.Qty,
                    rate       = item.Rate,
                    amount     = item.Amount,
                    taxtypeid  = item.TaxTypeId > 0 ? item.TaxTypeId : null,
                    taxamount  = item.TaxAmount,
                    netamount  = item.NetAmount,
                });
            }

            foreach (var adj in dto.Adjustments ?? new())
            {
                await _db.salebilladjustment.AddAsync(new SaleBillAdjustment
                {
                    branchid = dto.BranchId,
                    billid   = bill.id,
                    adjtype  = adj.AdjType,
                    accid    = adj.AccId,
                    amount   = adj.Amount,
                    isadd    = adj.IsAdd,
                });
            }
            await _db.SaveChangesAsync();

            // Check if we should auto-post
            var settings = await _db.stockaccountsettings.AsNoTracking()
                .FirstOrDefaultAsync(x => x.branchid == dto.BranchId);
            if (settings?.createvoucherwithbill == true)
            {
                var postResult = await PostBillAsync(dto.BranchId, bill.id, grandTotal);
                if (postResult != null)
                {
                    await tx.CommitAsync();
                    return Ok(new { Success = true, Message = $"Sale bill #{bill.billno} saved and posted as voucher no. {postResult.Value}.", BillId = bill.id, BillNo = bill.billno });
                }
            }

            await tx.CommitAsync();
            return Ok(new { Success = true, Message = $"Sale bill #{bill.billno} saved successfully.", BillId = bill.id, BillNo = bill.billno });
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync();
            _logger.LogError(ex, "Error in SaveBill.");
            await _cf.LogErrors(ex, nameof(SaveBill), nameof(SaleBillController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ── Delete Bill ───────────────────────────────────────────────────────────

    [HttpDelete("{id}/{branchId}")]
    public async Task<IActionResult> DeleteBill(int id, int branchId)
    {
        var bill = await _db.salebill.FirstOrDefaultAsync(x => x.id == id && x.branchid == branchId);
        if (bill == null) return NotFound(new ResponseDto { Success = false, Message = "Bill not found." });

        using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            // If bill was posted, delete the linked accounting voucher and stock details
            // (deleting stockvoucherdetail rows automatically restores available qty)
            if (bill.isposted && bill.voucherid.HasValue)
            {
                int vid = bill.voucherid.Value;

                // stockvoucherdetail has no CASCADE from voucher — must delete before SaveChanges
                var stockDetails = _db.stockvoucherdetail.Where(x => x.voucherid == vid && x.branchid == branchId);
                _db.stockvoucherdetail.RemoveRange(stockDetails);
                await _db.SaveChangesAsync();

                // stockmain also has no CASCADE — delete if present (safety, matches VoucherOperationsService)
                var stockMains = await _db.stockmain.Where(x => x.VmId == vid && x.BrId == branchId).ToListAsync();
                foreach (var sm in stockMains)
                {
                    var td  = await _db.stocktaxdetail.Where(x => x.StockMainId == sm.Id).ToListAsync();
                    var sd  = await _db.gstservicedetail.Where(x => x.StockMainId == sm.Id).ToListAsync();
                    var smd = await _db.smdetail.Where(x => x.StockMainId == sm.Id).ToListAsync();
                    var bbd = await _db.stockbillbookdetail.Where(x => x.StockMainId == sm.Id).ToListAsync();
                    if (td.Any())  _db.stocktaxdetail.RemoveRange(td);
                    if (sd.Any())  _db.gstservicedetail.RemoveRange(sd);
                    if (smd.Any()) _db.smdetail.RemoveRange(smd);
                    if (bbd.Any()) _db.stockbillbookdetail.RemoveRange(bbd);
                }
                if (stockMains.Any()) { _db.stockmain.RemoveRange(stockMains); await _db.SaveChangesAsync(); }

                // vouchercreditdebitdetails has ON DELETE CASCADE from voucher — no manual remove needed
                var voucher = await _db.voucher.FirstOrDefaultAsync(x => x.Id == vid && x.BrID == branchId);
                if (voucher != null) _db.voucher.Remove(voucher);
                await _db.SaveChangesAsync();
            }

            var details = await _db.salebilldetail.Where(x => x.billid == id && x.branchid == branchId).ToListAsync();
            var adjs    = await _db.salebilladjustment.Where(x => x.billid == id && x.branchid == branchId).ToListAsync();
            if (details.Any()) _db.salebilldetail.RemoveRange(details);
            if (adjs.Any())    _db.salebilladjustment.RemoveRange(adjs);
            await _db.SaveChangesAsync();

            _db.salebill.Remove(bill);
            await _db.SaveChangesAsync();
            await tx.CommitAsync();

            string msg = bill.isposted
                ? "Bill and its accounting voucher deleted. Stock quantity restored."
                : "Bill deleted successfully.";
            return Ok(new ResponseDto { Success = true, Message = msg });
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync();
            _logger.LogError(ex, "Error in DeleteBill {Id}.", id);
            await _cf.LogErrors(ex, nameof(DeleteBill), nameof(SaleBillController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ── Post Bills ────────────────────────────────────────────────────────────

    [HttpPost("post")]
    public async Task<IActionResult> PostBills([FromBody] PostBillsDTO dto)
    {
        if (dto.BillIds == null || dto.BillIds.Count == 0)
            return BadRequest(new ResponseDto { Success = false, Message = "No bills selected." });

        var posted = new List<int>();
        var failed = new List<string>();

        foreach (int billId in dto.BillIds)
        {
            try
            {
                var bill = await _db.salebill.FirstOrDefaultAsync(x => x.id == billId && x.branchid == dto.BranchId);
                if (bill == null) { failed.Add($"Bill #{billId} not found."); continue; }
                if (bill.isposted) { failed.Add($"Bill #{bill.billno} already posted."); continue; }

                var voucherNo = await PostBillAsync(dto.BranchId, billId, bill.totalamount);
                if (voucherNo.HasValue)
                    posted.Add(bill.billno);
                else
                    failed.Add($"Bill #{bill.billno} failed to post.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in PostBills {BillId}.", billId);
                await _cf.LogErrors(ex, nameof(PostBills), nameof(SaleBillController));
                failed.Add($"Bill #{billId} error: {ex.Message}");
            }
        }

        string msg = $"Posted {posted.Count} bill(s).";
        if (failed.Count > 0) msg += $" Failed: {string.Join(", ", failed)}";
        return Ok(new { Success = failed.Count == 0, Message = msg, Posted = posted, Failed = failed });
    }

    // ── Internal: post one bill ───────────────────────────────────────────────

    private async Task<int?> PostBillAsync(int branchId, int billId, decimal grandTotal)
    {
        var bill = await _db.salebill.FirstOrDefaultAsync(x => x.id == billId && x.branchid == branchId);
        if (bill == null || bill.isposted) return null;
        // Use net bill amount (after freight/discount adjustments) for the Dr entry
        grandTotal = bill.netbillamount > 0 ? bill.netbillamount : grandTotal;

        var details = await _db.salebilldetail.AsNoTracking()
            .Where(x => x.billid == billId && x.branchid == branchId)
            .ToListAsync();

        var settings = await _db.stockaccountsettings.AsNoTracking()
            .FirstOrDefaultAsync(x => x.branchid == branchId);
        if (settings == null) return null;

        decimal subtotal = details.Sum(d => d.amount);
        decimal totalTax = details.Sum(d => d.taxamount);

        using var lease = await _cf.ReserveVoucherNoAsync(branchId, bill.billdate);
        int voucherNo = lease.VoucherNo;
        bool autoVerify = await _cf.IsAutoVerification(branchId);
        string voucherStatus = autoVerify ? "V" : "A";
        DateTime valueDate = DateTime.SpecifyKind(bill.billdate, DateTimeKind.Utc);
        int userId = int.Parse(_cf.GetCurrentUserId()!);
        string narration = bill.narration ?? $"Sale Bill #{bill.billno}";

        var voucher = new Voucher
        {
            BrID = branchId,
            VoucherNo = voucherNo,
            VoucherType = (int)Enums.VoucherType.Stock,
            VoucherSubType = (int)Enums.VoucherSubType.StockSale,
            VoucherDate = DateTime.SpecifyKind(bill.billdate, DateTimeKind.Unspecified),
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

        foreach (var d in details)
        {
            await _db.stockvoucherdetail.AddAsync(new StockVoucherDetail
            {
                branchid = branchId,
                voucherid = voucher.Id,
                itemid = d.itemid,
                locationid = d.locationid,
                qty = d.qty,
                rate = d.rate,
                amount = d.amount,
                taxtypeid = d.taxtypeid,
                taxamount = d.taxamount,
                netamount = d.netamount,
            });
        }

        // GL: Dr=Customer/Party, Cr=Taxable(by group), Cr=GST(by tax type), Cr/Dr=Adjustments
        int partyAccId = bill.customerid ?? 0;
        int glSeq = 1;

        if (partyAccId > 0)
        {
            long headCode = await _cf.GetAccountHeadCodeFromAccId(partyAccId, branchId);
            var drLine = _memberService.voucherCreditDebitDetails(
                headCode, partyAccId, branchId, Enums.VoucherStatus.Dr.ToString(),
                narration, grandTotal, voucherStatus, valueDate, "Dr", voucher.Id, glSeq++);
            await _db.vouchercreditdebitdetails.AddAsync(drLine);
        }

        // Build Cr lines: taxable per group + GST per tax type
        var detailItemIds = details.Select(d => d.itemid).Distinct().ToList();
        var itemGroupMap = await _db.itemmaster.AsNoTracking()
            .Where(x => detailItemIds.Contains(x.id) && x.branchid == branchId)
            .ToDictionaryAsync(x => x.id, x => x.stockgroupid);
        var groupIds = itemGroupMap.Values.Where(g => g > 0).Distinct().ToList();
        var groupMap = groupIds.Count > 0
            ? await _db.stockgroup.AsNoTracking()
                .Where(x => groupIds.Contains(x.id) && x.branchid == branchId)
                .ToDictionaryAsync(x => x.id)
            : new Dictionary<int, StockGroup>();
        var ttIds = details.Where(d => d.taxtypeid.HasValue).Select(d => d.taxtypeid!.Value).Distinct().ToList();
        var taxTypeMap = ttIds.Count > 0
            ? await _db.taxtype.AsNoTracking()
                .Where(x => ttIds.Contains(x.Id) && x.BrId == branchId)
                .ToDictionaryAsync(x => x.Id)
            : new Dictionary<int, TaxType>();

        bool isIgst = (bill.taxmode ?? "CGST+SGST") == "IGST";
        var byStockAcc = new Dictionary<int, decimal>();
        var byGstAcc   = new Dictionary<int, decimal>();
        foreach (var d in details)
        {
            int gid = itemGroupMap.GetValueOrDefault(d.itemid);
            groupMap.TryGetValue(gid, out var grp);
            int saleAccId = (grp?.salesaccid ?? 0) > 0 ? grp!.salesaccid!.Value : settings.salesaccid;
            byStockAcc[saleAccId] = byStockAcc.GetValueOrDefault(saleAccId) + d.amount;
            if (d.taxamount > 0 && d.taxtypeid.HasValue
                && taxTypeMap.TryGetValue(d.taxtypeid.Value, out var tt))
            {
                if (isIgst)
                {
                    int igstAccId = tt.IgstOutAccId ?? 0;
                    int acc = igstAccId > 0 ? igstAccId : tt.OutAccId;
                    if (acc > 0) byGstAcc[acc] = byGstAcc.GetValueOrDefault(acc) + d.taxamount;
                }
                else
                {
                    decimal half      = Math.Round(d.taxamount / 2, 2);
                    decimal otherHalf = d.taxamount - half;
                    int cgstAccId = tt.OutAccId;
                    int sgstAccId = tt.SgstOutAccId ?? 0;
                    if (cgstAccId > 0) byGstAcc[cgstAccId] = byGstAcc.GetValueOrDefault(cgstAccId) + half;
                    if (sgstAccId > 0)
                        byGstAcc[sgstAccId] = byGstAcc.GetValueOrDefault(sgstAccId) + otherHalf;
                    else if (cgstAccId > 0)
                        byGstAcc[cgstAccId] = byGstAcc.GetValueOrDefault(cgstAccId) + otherHalf;
                }
            }
        }

        foreach (var (accId, amt) in byStockAcc)
        {
            if (accId <= 0 || amt == 0) continue;
            long crHead = await _cf.GetAccountHeadCodeFromAccId(accId, branchId);
            var crLine = _memberService.voucherCreditDebitDetails(
                crHead, accId, branchId, Enums.VoucherStatus.Cr.ToString(),
                narration, amt, voucherStatus, valueDate, "Cr", voucher.Id, glSeq++);
            await _db.vouchercreditdebitdetails.AddAsync(crLine);
        }
        foreach (var (accId, amt) in byGstAcc)
        {
            if (accId <= 0 || amt == 0) continue;
            long crHead = await _cf.GetAccountHeadCodeFromAccId(accId, branchId);
            var crLine = _memberService.voucherCreditDebitDetails(
                crHead, accId, branchId, Enums.VoucherStatus.Cr.ToString(),
                narration, amt, voucherStatus, valueDate, "Cr", voucher.Id, glSeq++);
            await _db.vouchercreditdebitdetails.AddAsync(crLine);
        }

        // Adjustments (round-off, freight, discount) — each has its own account
        var adjustments = await _db.salebilladjustment.AsNoTracking()
            .Where(x => x.billid == billId && x.branchid == branchId)
            .ToListAsync();
        foreach (var adj in adjustments)
        {
            if (adj.accid <= 0 || adj.amount == 0) continue;
            string adjType = adj.isadd ? "Cr" : "Dr";
            string adjStatus = adj.isadd ? Enums.VoucherStatus.Cr.ToString() : Enums.VoucherStatus.Dr.ToString();
            long adjHead = await _cf.GetAccountHeadCodeFromAccId(adj.accid, branchId);
            var adjLine = _memberService.voucherCreditDebitDetails(
                adjHead, adj.accid, branchId, adjStatus,
                narration, adj.amount, voucherStatus, valueDate, adjType, voucher.Id, glSeq++);
            await _db.vouchercreditdebitdetails.AddAsync(adjLine);
        }

        // Mark bill as posted
        bill.isposted = true;
        bill.voucherid = voucher.Id;
        await _db.SaveChangesAsync();

        return voucherNo;
    }
}
