using BankingPlatform.API.Service.Inventory;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BankingPlatform.API.Controllers.Inventory;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StockReportController : ControllerBase
{
    private readonly StockReportService _svc;
    private readonly ILogger<StockReportController> _logger;
    private readonly CommonFunctions _commonFunctions;

    public StockReportController(
        StockReportService svc,
        ILogger<StockReportController> logger,
        CommonFunctions commonFunctions)
    {
        _svc = svc;
        _logger = logger;
        _commonFunctions = commonFunctions;
    }

    // Reports 01-04: Generic transaction report (purchase / sale / returns)
    // subType: 64=Purchase, 65=Sale, 67=PurchaseReturn, 68=SaleReturn
    [HttpGet("transaction")]
    public async Task<IActionResult> GetTransaction(
        [FromQuery] int branchId,
        [FromQuery] int subType,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int locationId = 0,
        [FromQuery] int stockGroupId = 0,
        [FromQuery] int itemId = 0,
        [FromQuery] int partyAccId = 0,
        [FromQuery] string? gstType = null,
        [FromQuery] decimal? gstRate = null,
        [FromQuery] bool consolidate = false)
    {
        try
        {
            var rows = await _svc.GetTransactionReportAsync(
                branchId, subType, fromDate, toDate,
                locationId, stockGroupId, itemId, partyAccId, gstType, consolidate, gstRate);
            return Ok(new { success = true, data = rows });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/transaction.");
            await _commonFunctions.LogErrors(ex, nameof(GetTransaction), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Helper: Distinct GST rates used in inventory vouchers for this branch
    [HttpGet("gst-rates")]
    public async Task<IActionResult> GetGstRates([FromQuery] int branchId)
    {
        try
        {
            var rates = await _svc.GetDistinctGstRatesAsync(branchId);
            return Ok(new { success = true, data = rates });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/gst-rates.");
            await _commonFunctions.LogErrors(ex, nameof(GetGstRates), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Report 05: Stock Transfer
    [HttpGet("transfer")]
    public async Task<IActionResult> GetTransfer(
        [FromQuery] int branchId,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int fromLocId = 0,
        [FromQuery] int toLocId = 0,
        [FromQuery] int stockGroupId = 0,
        [FromQuery] int itemId = 0)
    {
        try
        {
            var rows = await _svc.GetTransferReportAsync(
                branchId, fromDate, toDate, fromLocId, toLocId, stockGroupId, itemId);
            return Ok(new { success = true, data = rows });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/transfer.");
            await _commonFunctions.LogErrors(ex, nameof(GetTransfer), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Report 06: Stock Group Detail
    [HttpGet("stock-group-detail")]
    public async Task<IActionResult> GetStockGroupDetail(
        [FromQuery] int branchId,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int locationId = 0,
        [FromQuery] int stockGroupId = 0,
        [FromQuery] int itemId = 0,
        [FromQuery] string valuationMethod = "WeightedAverage")
    {
        try
        {
            var result = await _svc.GetStockGroupDetailAsync(
                branchId, fromDate, toDate, locationId, stockGroupId, itemId, valuationMethod);
            return Ok(new { success = true, data = result });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/stock-group-detail.");
            await _commonFunctions.LogErrors(ex, nameof(GetStockGroupDetail), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Report 07: Item Wise Stock Register
    [HttpGet("item-register")]
    public async Task<IActionResult> GetItemRegister(
        [FromQuery] int branchId,
        [FromQuery] int itemId,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int locationId = 0,
        [FromQuery] int stockGroupId = 0,
        [FromQuery] string valuationMethod = "LastPurchaseRate")
    {
        try
        {
            var rows = await _svc.GetItemStockRegisterAsync(branchId, itemId, fromDate, toDate, locationId, stockGroupId, valuationMethod);
            return Ok(new { success = true, data = rows });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/item-register.");
            await _commonFunctions.LogErrors(ex, nameof(GetItemRegister), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Report 09: Location-wise Trading Account
    [HttpGet("location-trading")]
    public async Task<IActionResult> GetLocationTrading(
        [FromQuery] int branchId,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int locationId = 0,
        [FromQuery] int groupId = 0,
        [FromQuery] string valuationMethod = "LastPurchaseRate")
    {
        try
        {
            var result = await _svc.GetLocationTradingAccountAsync(
                branchId, fromDate, toDate, locationId, groupId, valuationMethod);
            return Ok(new { success = true, data = result });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/location-trading.");
            await _commonFunctions.LogErrors(ex, nameof(GetLocationTrading), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }

    // Report 08: Trading Account
    [HttpGet("trading-account")]
    public async Task<IActionResult> GetTradingAccount(
        [FromQuery] int branchId,
        [FromQuery] DateTime fromDate,
        [FromQuery] DateTime toDate,
        [FromQuery] int locationId = 0,
        [FromQuery] string valuationMethod = "WeightedAverage")
    {
        try
        {
            var result = await _svc.GetTradingAccountAsync(branchId, fromDate, toDate, locationId, valuationMethod);
            return Ok(new { success = true, data = result });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in StockReport/trading-account.");
            await _commonFunctions.LogErrors(ex, nameof(GetTradingAccount), nameof(StockReportController));
            return BadRequest(new { success = false, message = ex.Message });
        }
    }
}
