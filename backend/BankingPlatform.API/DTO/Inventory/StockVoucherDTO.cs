namespace BankingPlatform.API.DTO.Inventory;

public class StockVoucherSaveDTO
{
    public int BranchId { get; set; }
    public DateTime VoucherDate { get; set; }
    public int VoucherSubType { get; set; }  // 64–70 from Enums.VoucherSubType
    public int PartyAccId { get; set; }      // Cash/Supplier/Debtor GL account (0 for Issue/Adjustment)
    public string? Narration { get; set; }
    public List<StockVoucherItemDTO> Items { get; set; } = new();
}

public class StockVoucherItemDTO
{
    public int ItemId { get; set; }
    public int? LocationId { get; set; }
    public decimal Qty { get; set; }
    public decimal Rate { get; set; }
    public int? TaxTypeId { get; set; }
    public decimal TaxPercent { get; set; }  // passed from frontend for calculation
}

public class StockVoucherDetailDTO
{
    public int Id { get; set; }
    public int BranchId { get; set; }
    public int VoucherId { get; set; }
    public int VoucherNo { get; set; }
    public DateTime VoucherDate { get; set; }
    public int VoucherSubType { get; set; }
    public string SubTypeName { get; set; } = "";
    public int PartyAccId { get; set; }
    public string? PartyAccName { get; set; }
    public string? Narration { get; set; }
    public decimal Subtotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public List<StockVoucherItemResultDTO> Items { get; set; } = new();
}

public class StockVoucherItemResultDTO
{
    public int ItemId { get; set; }
    public string ItemName { get; set; } = "";
    public string ItemCode { get; set; } = "";
    public int? LocationId { get; set; }
    public string? LocationName { get; set; }
    public decimal Qty { get; set; }
    public decimal Rate { get; set; }
    public decimal Amount { get; set; }
    public int? TaxTypeId { get; set; }
    public string? TaxTypeName { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal NetAmount { get; set; }
}

public class StockAccountSettingsDTO
{
    public int BranchId { get; set; }
    public int PurchaseAccId { get; set; }
    public int SalesAccId { get; set; }
    public int IssueAccId { get; set; }
    public int AdjustmentAccId { get; set; }

    // Display names (populated on fetch)
    public string? PurchaseAccName { get; set; }
    public string? SalesAccName { get; set; }
    public string? IssueAccName { get; set; }
    public string? AdjustmentAccName { get; set; }
}

public class StockBalanceItemDTO
{
    public int ItemId { get; set; }
    public string ItemCode { get; set; } = "";
    public string ItemName { get; set; } = "";
    public string UnitName { get; set; } = "";
    public decimal OpeningQty { get; set; }
    public decimal PurchaseQty { get; set; }
    public decimal SaleQty { get; set; }
    public decimal IssueQty { get; set; }
    public decimal AdjustmentIn { get; set; }
    public decimal AdjustmentOut { get; set; }
    public decimal ClosingQty { get; set; }
    public decimal ClosingValue { get; set; }
}
