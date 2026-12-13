using BankingPlatform.API.DTO;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.Inventory;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace BankingPlatform.API.Controllers.Inventory;

[Route("api/[controller]")]
[ApiController]
public class InventoryMasterController : ControllerBase
{
    private readonly BankingDbContext _db;
    private readonly ILogger<InventoryMasterController> _logger;
    private readonly CommonFunctions _cf;

    public InventoryMasterController(BankingDbContext db, ILogger<InventoryMasterController> logger, CommonFunctions cf)
    {
        _db = db;
        _logger = logger;
        _cf = cf;
    }

    // ══════════════════════════════════════════════════════════════════════════════
    //  INVENTORY LOCATION
    // ══════════════════════════════════════════════════════════════════════════════

    [Authorize, HttpPost("get_locations/{branchId}")]
    public async Task<IActionResult> GetLocations([FromRoute] int branchId)
    {
        var items = await _db.inventorylocation.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .OrderBy(x => x.name)
            .Select(x => new {
                x.id, x.branchid, x.code, x.name, x.description, x.isactive,
                x.loadingaccid, x.roundoffaccid, x.salesmanaccid,
                x.otherdirectincomeaccid, x.otherdirectexpenseaccid
            })
            .ToListAsync();
        return Ok(new { success = true, data = items });
    }

    [Authorize, HttpPost("create_location"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> CreateLocation([FromBody] InventoryLocationDto dto)
    {
        try
        {
            var dup = await _db.inventorylocation
                .AnyAsync(x => x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Location code or name already exists." });

            await _db.inventorylocation.AddAsync(new InventoryLocation
            {
                branchid = dto.BranchId,
                code = dto.Code.Trim(),
                name = dto.Name.Trim(),
                description = dto.Description?.Trim(),
                isactive = dto.IsActive,
                loadingaccid = dto.LoadingAccId > 0 ? dto.LoadingAccId : null,
                roundoffaccid = dto.RoundOffAccId > 0 ? dto.RoundOffAccId : null,
                salesmanaccid = dto.SalesmanAccId > 0 ? dto.SalesmanAccId : null,
                otherdirectincomeaccid = dto.OtherDirectIncomeAccId > 0 ? dto.OtherDirectIncomeAccId : null,
                otherdirectexpenseaccid = dto.OtherDirectExpenseAccId > 0 ? dto.OtherDirectExpenseAccId : null,
            });
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Location saved successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in CreateLocation.");
            await _cf.LogErrors(ex, nameof(CreateLocation), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("modify_location"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> ModifyLocation([FromBody] InventoryLocationDto dto)
    {
        try
        {
            var entity = await _db.inventorylocation.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Location not found." });

            var dup = await _db.inventorylocation
                .AnyAsync(x => x.id != dto.Id && x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Location code or name already exists." });

            entity.code = dto.Code.Trim();
            entity.name = dto.Name.Trim();
            entity.description = dto.Description?.Trim();
            entity.isactive = dto.IsActive;
            entity.loadingaccid = dto.LoadingAccId > 0 ? dto.LoadingAccId : null;
            entity.roundoffaccid = dto.RoundOffAccId > 0 ? dto.RoundOffAccId : null;
            entity.salesmanaccid = dto.SalesmanAccId > 0 ? dto.SalesmanAccId : null;
            entity.otherdirectincomeaccid = dto.OtherDirectIncomeAccId > 0 ? dto.OtherDirectIncomeAccId : null;
            entity.otherdirectexpenseaccid = dto.OtherDirectExpenseAccId > 0 ? dto.OtherDirectExpenseAccId : null;
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Location updated successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in ModifyLocation.");
            await _cf.LogErrors(ex, nameof(ModifyLocation), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("delete_location"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> DeleteLocation([FromBody] IdBranchDto dto)
    {
        try
        {
            var entity = await _db.inventorylocation.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Location not found." });

            var inUse = await _db.itemmaster.AnyAsync(x => x.branchid == dto.BranchId && x.locationid == dto.Id);
            if (inUse) return Conflict(new { Success = false, InUse = true, Message = "Location is used by one or more items." });

            _db.inventorylocation.Remove(entity);
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Location deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in DeleteLocation.");
            await _cf.LogErrors(ex, nameof(DeleteLocation), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ══════════════════════════════════════════════════════════════════════════════
    //  STOCK GROUP
    // ══════════════════════════════════════════════════════════════════════════════

    [Authorize, HttpPost("get_stock_groups/{branchId}")]
    public async Task<IActionResult> GetStockGroups([FromRoute] int branchId)
    {
        var items = await _db.stockgroup.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .OrderBy(x => x.name)
            .Select(x => new {
                x.id, x.branchid, x.code, x.name, x.parentid, x.isactive,
                x.salesaccid, x.purchaseaccid, x.salesreturnaccid,
                x.purchasereturnaccid, x.stocktransferaccid
            })
            .ToListAsync();
        return Ok(new { success = true, data = items });
    }

    [Authorize, HttpPost("create_stock_group"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> CreateStockGroup([FromBody] StockGroupDto dto)
    {
        try
        {
            var dup = await _db.stockgroup
                .AnyAsync(x => x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Stock group code or name already exists." });

            await _db.stockgroup.AddAsync(new StockGroup
            {
                branchid = dto.BranchId,
                code = dto.Code.Trim(),
                name = dto.Name.Trim(),
                parentid = dto.ParentId > 0 ? dto.ParentId : null,
                isactive = dto.IsActive,
                salesaccid = dto.SalesAccId > 0 ? dto.SalesAccId : null,
                purchaseaccid = dto.PurchaseAccId > 0 ? dto.PurchaseAccId : null,
                salesreturnaccid = dto.SalesReturnAccId > 0 ? dto.SalesReturnAccId : null,
                purchasereturnaccid = dto.PurchaseReturnAccId > 0 ? dto.PurchaseReturnAccId : null,
                stocktransferaccid = dto.StockTransferAccId > 0 ? dto.StockTransferAccId : null,
            });
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Stock group saved successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in CreateStockGroup.");
            await _cf.LogErrors(ex, nameof(CreateStockGroup), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("modify_stock_group"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> ModifyStockGroup([FromBody] StockGroupDto dto)
    {
        try
        {
            var entity = await _db.stockgroup.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Stock group not found." });

            var dup = await _db.stockgroup
                .AnyAsync(x => x.id != dto.Id && x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Stock group code or name already exists." });

            entity.code = dto.Code.Trim();
            entity.name = dto.Name.Trim();
            entity.parentid = dto.ParentId > 0 ? dto.ParentId : null;
            entity.isactive = dto.IsActive;
            entity.salesaccid = dto.SalesAccId > 0 ? dto.SalesAccId : null;
            entity.purchaseaccid = dto.PurchaseAccId > 0 ? dto.PurchaseAccId : null;
            entity.salesreturnaccid = dto.SalesReturnAccId > 0 ? dto.SalesReturnAccId : null;
            entity.purchasereturnaccid = dto.PurchaseReturnAccId > 0 ? dto.PurchaseReturnAccId : null;
            entity.stocktransferaccid = dto.StockTransferAccId > 0 ? dto.StockTransferAccId : null;
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Stock group updated successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in ModifyStockGroup.");
            await _cf.LogErrors(ex, nameof(ModifyStockGroup), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("delete_stock_group"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> DeleteStockGroup([FromBody] IdBranchDto dto)
    {
        try
        {
            var entity = await _db.stockgroup.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Stock group not found." });

            var inUse = await _db.itemmaster.AnyAsync(x => x.branchid == dto.BranchId && x.stockgroupid == dto.Id)
                        || await _db.stockgroup.AnyAsync(x => x.branchid == dto.BranchId && x.parentid == dto.Id);
            if (inUse) return Conflict(new { Success = false, InUse = true, Message = "Stock group is used by items or sub-groups." });

            _db.stockgroup.Remove(entity);
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Stock group deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in DeleteStockGroup.");
            await _cf.LogErrors(ex, nameof(DeleteStockGroup), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ══════════════════════════════════════════════════════════════════════════════
    //  UNIT
    // ══════════════════════════════════════════════════════════════════════════════

    [Authorize, HttpPost("get_units/{branchId}")]
    public async Task<IActionResult> GetUnits([FromRoute] int branchId)
    {
        var items = await _db.unit.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .OrderBy(x => x.name)
            .Select(x => new { x.id, x.branchid, x.code, x.name, x.isactive })
            .ToListAsync();
        return Ok(new { success = true, data = items });
    }

    [Authorize, HttpPost("create_unit"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> CreateUnit([FromBody] UnitDto dto)
    {
        try
        {
            var dup = await _db.unit
                .AnyAsync(x => x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Unit code or name already exists." });

            await _db.unit.AddAsync(new Unit
            {
                branchid = dto.BranchId,
                code = dto.Code.Trim(),
                name = dto.Name.Trim(),
                isactive = dto.IsActive
            });
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Unit saved successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in CreateUnit.");
            await _cf.LogErrors(ex, nameof(CreateUnit), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("modify_unit"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> ModifyUnit([FromBody] UnitDto dto)
    {
        try
        {
            var entity = await _db.unit.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Unit not found." });

            var dup = await _db.unit
                .AnyAsync(x => x.id != dto.Id && x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Unit code or name already exists." });

            entity.code = dto.Code.Trim();
            entity.name = dto.Name.Trim();
            entity.isactive = dto.IsActive;
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Unit updated successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in ModifyUnit.");
            await _cf.LogErrors(ex, nameof(ModifyUnit), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("delete_unit"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> DeleteUnit([FromBody] IdBranchDto dto)
    {
        try
        {
            var entity = await _db.unit.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Unit not found." });

            var inUse = await _db.itemmaster.AnyAsync(x => x.branchid == dto.BranchId && x.unitid == dto.Id);
            if (inUse) return Conflict(new { Success = false, InUse = true, Message = "Unit is used by one or more items." });

            _db.unit.Remove(entity);
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Unit deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in DeleteUnit.");
            await _cf.LogErrors(ex, nameof(DeleteUnit), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ══════════════════════════════════════════════════════════════════════════════
    //  ITEM MASTER
    // ══════════════════════════════════════════════════════════════════════════════

    [Authorize, HttpPost("get_items/{branchId}")]
    public async Task<IActionResult> GetItems([FromRoute] int branchId)
    {
        var items = await _db.itemmaster.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .OrderBy(x => x.name)
            .Select(x => new
            {
                x.id, x.branchid, x.code, x.name, x.stockgroupid, x.unitid,
                x.hsncode, x.taxtypeid, x.purchaseprice, x.saleprice,
                x.minstock, x.maxstock, x.openingstock, x.openingstockval,
                x.locationid, x.description, x.isactive
            })
            .ToListAsync();
        return Ok(new { success = true, data = items });
    }

    [Authorize, HttpPost("create_item"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> CreateItem([FromBody] ItemMasterDto dto)
    {
        try
        {
            var dup = await _db.itemmaster
                .AnyAsync(x => x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Item code or name already exists." });

            var item = new ItemMaster
            {
                branchid = dto.BranchId,
                code = dto.Code.Trim(),
                name = dto.Name.Trim(),
                stockgroupid = dto.StockGroupId,
                unitid = dto.UnitId,
                hsncode = dto.HsnCode?.Trim() ?? "",
                taxtypeid = dto.TaxTypeId > 0 ? dto.TaxTypeId : null,
                purchaseprice = dto.PurchasePrice,
                saleprice = dto.SalePrice,
                minstock = dto.MinStock,
                maxstock = dto.MaxStock,
                openingstock = dto.OpeningStock,
                openingstockval = dto.OpeningStockVal,
                locationid = dto.LocationId > 0 ? dto.LocationId : null,
                description = dto.Description?.Trim(),
                isactive = dto.IsActive
            };
            await _db.itemmaster.AddAsync(item);
            await _db.SaveChangesAsync();
            return Ok(new { Success = true, Message = "Item saved successfully.", Data = new { id = item.id } });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in CreateItem.");
            await _cf.LogErrors(ex, nameof(CreateItem), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("modify_item"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> ModifyItem([FromBody] ItemMasterDto dto)
    {
        try
        {
            var entity = await _db.itemmaster.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Item not found." });

            var dup = await _db.itemmaster
                .AnyAsync(x => x.id != dto.Id && x.branchid == dto.BranchId && (x.code.ToLower() == dto.Code.Trim().ToLower() || x.name.ToLower() == dto.Name.Trim().ToLower()));
            if (dup) return BadRequest(new ResponseDto { Success = false, Message = "Item code or name already exists." });

            entity.code = dto.Code.Trim();
            entity.name = dto.Name.Trim();
            entity.stockgroupid = dto.StockGroupId;
            entity.unitid = dto.UnitId;
            entity.hsncode = dto.HsnCode?.Trim() ?? "";
            entity.taxtypeid = dto.TaxTypeId > 0 ? dto.TaxTypeId : null;
            entity.purchaseprice = dto.PurchasePrice;
            entity.saleprice = dto.SalePrice;
            entity.minstock = dto.MinStock;
            entity.maxstock = dto.MaxStock;
            entity.openingstock = dto.OpeningStock;
            entity.openingstockval = dto.OpeningStockVal;
            entity.locationid = dto.LocationId > 0 ? dto.LocationId : null;
            entity.description = dto.Description?.Trim();
            entity.isactive = dto.IsActive;
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Item updated successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in ModifyItem.");
            await _cf.LogErrors(ex, nameof(ModifyItem), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    [Authorize, HttpPost("delete_item"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> DeleteItem([FromBody] IdBranchDto dto)
    {
        try
        {
            var entity = await _db.itemmaster.FindAsync(dto.Id, dto.BranchId);
            if (entity == null) return NotFound(new ResponseDto { Success = false, Message = "Item not found." });

            // Remove opening stock rows first
            var openingRows = _db.itemopeningstock.Where(x => x.branchid == dto.BranchId && x.itemid == dto.Id);
            _db.itemopeningstock.RemoveRange(openingRows);

            _db.itemmaster.Remove(entity);
            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Item deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in DeleteItem.");
            await _cf.LogErrors(ex, nameof(DeleteItem), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }

    // ── Next Item Code ─────────────────────────────────────────────────────────

    [Authorize, HttpGet("next_item_code/{branchId}")]
    public async Task<IActionResult> GetNextItemCode([FromRoute] int branchId)
    {
        var codes = await _db.itemmaster.AsNoTracking()
            .Where(x => x.branchid == branchId)
            .Select(x => x.code)
            .ToListAsync();

        int max = codes
            .Where(c => int.TryParse(c, out _))
            .Select(c => int.Parse(c))
            .DefaultIfEmpty(0)
            .Max();

        string nextCode = (max + 1).ToString("D4");
        return Ok(new { success = true, code = nextCode });
    }

    // ── Item Opening Stock (per-location) ──────────────────────────────────────

    [Authorize, HttpGet("opening_stock/{branchId}/{itemId}")]
    public async Task<IActionResult> GetOpeningStock(int branchId, int itemId)
    {
        var rows = await _db.itemopeningstock.AsNoTracking()
            .Where(x => x.branchid == branchId && x.itemid == itemId)
            .Select(x => new { x.id, x.locationid, x.qty, x.value })
            .ToListAsync();
        return Ok(new { success = true, data = rows });
    }

    [Authorize, HttpPost("save_opening_stock"), EnableRateLimiting("Auth")]
    public async Task<IActionResult> SaveOpeningStock([FromBody] ItemOpeningStockBatchDto dto)
    {
        try
        {
            // Replace all existing opening stock rows for this item
            var existing = _db.itemopeningstock
                .Where(x => x.branchid == dto.BranchId && x.itemid == dto.ItemId);
            _db.itemopeningstock.RemoveRange(existing);

            foreach (var row in dto.Rows.Where(r => r.Qty > 0 || r.Value > 0))
            {
                await _db.itemopeningstock.AddAsync(new ItemOpeningStock
                {
                    branchid = dto.BranchId,
                    itemid = dto.ItemId,
                    locationid = row.LocationId > 0 ? row.LocationId : null,
                    qty = row.Qty,
                    value = row.Value,
                });
            }

            // Update the aggregate totals on itemmaster
            var item = await _db.itemmaster.FindAsync(dto.ItemId, dto.BranchId);
            if (item != null)
            {
                item.openingstock = dto.Rows.Sum(r => r.Qty);
                item.openingstockval = dto.Rows.Sum(r => r.Value);
            }

            await _db.SaveChangesAsync();
            return Ok(new ResponseDto { Success = true, Message = "Opening stock saved successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in SaveOpeningStock.");
            await _cf.LogErrors(ex, nameof(SaveOpeningStock), nameof(InventoryMasterController));
            return StatusCode(500, new ResponseDto { Success = false, Message = "An unexpected error occurred." });
        }
    }
}

// ── DTOs ──────────────────────────────────────────────────────────────────────

public record InventoryLocationDto(
    int Id, int BranchId, string Code, string Name, string? Description, bool IsActive,
    int? LoadingAccId, int? RoundOffAccId, int? SalesmanAccId,
    int? OtherDirectIncomeAccId, int? OtherDirectExpenseAccId);

public record StockGroupDto(
    int Id, int BranchId, string Code, string Name, int? ParentId, bool IsActive,
    int? SalesAccId, int? PurchaseAccId, int? SalesReturnAccId,
    int? PurchaseReturnAccId, int? StockTransferAccId);
public record UnitDto(int Id, int BranchId, string Code, string Name, bool IsActive);
public record ItemMasterDto(
    int Id, int BranchId, string Code, string Name,
    int StockGroupId, int UnitId, string? HsnCode, int? TaxTypeId,
    decimal PurchasePrice, decimal SalePrice,
    decimal MinStock, decimal MaxStock,
    decimal OpeningStock, decimal OpeningStockVal,
    int? LocationId, string? Description, bool IsActive);
public record IdBranchDto(int Id, int BranchId);
public record ItemOpeningStockRowDto(int? LocationId, decimal Qty, decimal Value);
public record ItemOpeningStockBatchDto(int BranchId, int ItemId, List<ItemOpeningStockRowDto> Rows);
