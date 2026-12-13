using BankingPlatform.API.DTO.Inventory;
using BankingPlatform.API.Service.Inventory;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BankingPlatform.API.Controllers.Inventory;

[ApiController]
[Route("[controller]")]
[Authorize]
public class StockReportController : ControllerBase
{
    private readonly StockReportService _svc;
    public StockReportController(StockReportService svc) => _svc = svc;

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
        [FromQuery] bool consolidate = false)
    {
        try
        {
            var rows = await _svc.GetTransactionReportAsync(
                branchId, subType, fromDate, toDate,
                locationId, stockGroupId, itemId, partyAccId, gstType, consolidate);
            return Ok(new { success = true, data = rows });
        }
        catch (Exception ex)
        {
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
        [FromQuery] string valuationMethod = "WeightedAverage")
    {
        try
        {
            var result = await _svc.GetStockGroupDetailAsync(
                branchId, fromDate, toDate, locationId, stockGroupId, valuationMethod);
            return Ok(new { success = true, data = result });
        }
        catch (Exception ex)
        {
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
        [FromQuery] int locationId = 0)
    {
        try
        {
            var rows = await _svc.GetItemStockRegisterAsync(branchId, itemId, fromDate, toDate, locationId);
            return Ok(new { success = true, data = rows });
        }
        catch (Exception ex)
        {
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
            return BadRequest(new { success = false, message = ex.Message });
        }
    }
}
