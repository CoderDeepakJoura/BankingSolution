using BankingPlatform.API.DTO.Inventory;
using BankingPlatform.API.Service.Inventory;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BankingPlatform.API.Controllers.Inventory;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class StockVoucherController : ControllerBase
{
    private readonly StockVoucherService _svc;
    private readonly ILogger<StockVoucherController> _logger;
    private readonly CommonFunctions _cf;

    public StockVoucherController(StockVoucherService svc, ILogger<StockVoucherController> logger, CommonFunctions cf)
    {
        _svc = svc;
        _logger = logger;
        _cf = cf;
    }

    // ── Account Settings ──────────────────────────────────────────────────────

    [HttpGet("settings/{branchId}")]
    public async Task<IActionResult> GetSettings(int branchId)
    {
        var dto = await _svc.GetSettingsAsync(branchId);
        return Ok(new { Success = true, Data = dto });
    }

    [HttpPost("settings")]
    public async Task<IActionResult> SaveSettings([FromBody] StockAccountSettingsDTO dto)
    {
        await _svc.SaveSettingsAsync(dto);
        return Ok(new { Success = true });
    }

    // ── Voucher CRUD ──────────────────────────────────────────────────────────

    [HttpPost("save")]
    public async Task<IActionResult> Save([FromBody] StockVoucherSaveDTO dto)
    {
        try
        {
            var (result, voucherNo) = await _svc.SaveAsync(dto);
            if (result != "success")
                return BadRequest(new { Success = false, Message = result });
            return Ok(new { Success = true, Message = $"Voucher saved successfully with voucher no. {voucherNo}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Save stock voucher.");
            await _cf.LogErrors(ex, nameof(Save), nameof(StockVoucherController));
            return StatusCode(500, new { Success = false, Message = ex.Message });
        }
    }

    [HttpGet("{voucherId}/{branchId}")]
    public async Task<IActionResult> GetById(int voucherId, int branchId)
    {
        var dto = await _svc.GetByIdAsync(voucherId, branchId);
        if (dto == null) return NotFound();
        return Ok(dto);
    }

    [HttpPut("{voucherId}")]
    public async Task<IActionResult> Update(int voucherId, [FromBody] StockVoucherSaveDTO dto)
    {
        try
        {
            var (result, voucherNo) = await _svc.UpdateAsync(voucherId, dto);
            if (result != "success")
                return BadRequest(new { Success = false, Message = result });
            return Ok(new { Success = true, Message = $"Voucher updated successfully with voucher no. {voucherNo}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Update stock voucher {VoucherId}.", voucherId);
            await _cf.LogErrors(ex, nameof(Update), nameof(StockVoucherController));
            return StatusCode(500, new { Success = false, Message = ex.Message });
        }
    }

    [HttpDelete("{voucherId}/{branchId}")]
    public async Task<IActionResult> Delete(int voucherId, int branchId)
    {
        try
        {
            var result = await _svc.DeleteAsync(voucherId, branchId);
            if (result != "success")
                return BadRequest(new { Success = false, Message = result });
            return Ok(new { Success = true, Message = "Voucher deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Delete stock voucher {VoucherId}.", voucherId);
            await _cf.LogErrors(ex, nameof(Delete), nameof(StockVoucherController));
            return StatusCode(500, new { Success = false, Message = ex.Message });
        }
    }

    // ── Stock Balance ─────────────────────────────────────────────────────────

    [HttpGet("balance/{branchId}")]
    public async Task<IActionResult> GetBalance(int branchId)
    {
        var items = await _svc.GetStockBalanceAsync(branchId);
        return Ok(new { Success = true, Data = items });
    }

    // ── Stock Balance by Location ─────────────────────────────────────────────

    [HttpGet("stock_balance_by_location/{branchId}/{locationId}")]
    public async Task<IActionResult> GetBalanceByLocation(int branchId, int locationId)
    {
        var items = await _svc.GetStockBalanceByLocationAsync(branchId, locationId);
        return Ok(new { Success = true, Data = items });
    }

    // ── Available Quantity ────────────────────────────────────────────────────

    [HttpGet("available_qty/{branchId}/{itemId}/{locationId}")]
    public async Task<IActionResult> GetAvailableQty(int branchId, int itemId, int locationId)
    {
        var qty = await _svc.CalculateAvailableQtyAsync(branchId, itemId, locationId);
        return Ok(new { Success = true, AvailableQty = qty });
    }

    // ── Purchase Bills (for Purchase Return) ─────────────────────────────────

    [HttpGet("purchase_bills/{branchId}")]
    public async Task<IActionResult> GetPurchaseBills(int branchId, [FromQuery] int locationId = 0)
    {
        var items = await _svc.GetPurchaseBillsAsync(branchId, locationId);
        return Ok(new { Success = true, Data = items });
    }

    [HttpGet("purchase_bill_details/{voucherId}/{branchId}")]
    public async Task<IActionResult> GetPurchaseBillDetails(int voucherId, int branchId, [FromQuery] int locationId = 0)
    {
        var items = await _svc.GetPurchaseBillDetailsAsync(voucherId, branchId, locationId);
        return Ok(new { Success = true, Data = items });
    }

    // ── Sale Bills (for Sale Return) ──────────────────────────────────────────

    [HttpGet("sale_bills/{branchId}")]
    public async Task<IActionResult> GetSaleBills(int branchId, [FromQuery] int locationId = 0)
    {
        var items = await _svc.GetSaleBillsAsync(branchId, locationId);
        return Ok(new { Success = true, Data = items });
    }

    [HttpGet("sale_bill_details/{voucherId}/{branchId}")]
    public async Task<IActionResult> GetSaleBillDetails(int voucherId, int branchId, [FromQuery] int locationId = 0)
    {
        var items = await _svc.GetSaleBillDetailsAsync(voucherId, branchId, locationId);
        return Ok(new { Success = true, Data = items });
    }
}
