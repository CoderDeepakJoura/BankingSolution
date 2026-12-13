namespace BankingPlatform.API.DTO.Inventory;

public class StockVoucherOtherAccDTO
{
    public int AccId { get; set; }
    public string ChargeType { get; set; } = "+"; // "+" = add to total, "-" = deduct
    public decimal Amount { get; set; }
}

public class StockVoucherSaveDTO
{
    public int BranchId { get; set; }
    public DateTime VoucherDate { get; set; }
    public int VoucherSubType { get; set; }  // 64–70 from Enums.VoucherSubType
    public int PartyAccId { get; set; }      // Cash/Supplier/Debtor GL account (0 for Issue/Adjustment)
    public string? Narration { get; set; }
    public string TaxMode { get; set; } = "CGST+SGST"; // "CGST+SGST" or "IGST"
    public List<StockVoucherItemDTO> Items { get; set; } = new();
    public List<StockVoucherOtherAccDTO> OtherAccounts { get; set; } = new();
}

public class StockVoucherItemDTO
{
    public int ItemId { get; set; }
    public int? LocationId { get; set; }
    public int? FromLocationId { get; set; }  // for StockTransfer
    public int? ToLocationId { get; set; }    // for StockTransfer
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
    public bool CreateVoucherWithBill { get; set; }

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

public class StockLocationBalanceDTO
{
    public int ItemId { get; set; }
    public string ItemName { get; set; } = "";
    public string ItemCode { get; set; } = "";
    public string UnitName { get; set; } = "";
    public decimal AvailableQty { get; set; }
}

public class StockBillSummaryDTO
{
    public int VoucherId { get; set; }
    public int VoucherNo { get; set; }
    public DateTime VoucherDate { get; set; }
    public string PartyName { get; set; } = "";
    public decimal Total { get; set; }
}

public class StockBillDetailDTO
{
    public int ItemId { get; set; }
    public string ItemName { get; set; } = "";
    public int? LocationId { get; set; }
    public string LocationName { get; set; } = "";
    public decimal OriginalQty { get; set; }
    public decimal AlreadyReturnedQty { get; set; }
    public decimal ReturnableQty { get; set; }
    public decimal Rate { get; set; }
    public int? TaxTypeId { get; set; }
    public decimal TaxPercent { get; set; }
}

public class AvailableQtyDTO
{
    public decimal AvailableQty { get; set; }
}

// Sale Bill DTOs
public class SaleBillSaveDTO
{
    public int BranchId { get; set; }
    public DateTime BillDate { get; set; }
    public string CustomerType { get; set; } = "Cash";
    public int? CustomerId { get; set; }
    public string? CustomerName { get; set; }
    public int? LocationId { get; set; }
    public string? Narration { get; set; }
    public string? BillingAddress { get; set; }
    public string? ShippingAddress { get; set; }
    public string? Gstin { get; set; }
    public string? SaleBillNo { get; set; }
    public string TaxMode { get; set; } = "CGST+SGST"; // "CGST+SGST" or "IGST"

    // FullCash | FullCredit | Split
    public string SaleType { get; set; } = "FullCash";
    public decimal CashPaid { get; set; } = 0;

    public List<SaleBillItemDTO> Items { get; set; } = new();
    public List<SaleBillAdjustmentDTO> Adjustments { get; set; } = new();
}

public class SaleBillItemDTO
{
    public int ItemId { get; set; }
    public int? LocationId { get; set; }
    public decimal Qty { get; set; }
    public decimal Rate { get; set; }
    public decimal Amount { get; set; }
    public int? TaxTypeId { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal NetAmount { get; set; }
}

public class SaleBillAdjustmentDTO
{
    // 'Freight' | 'Loading' | 'RoundOff' | 'Discount'
    public string AdjType { get; set; } = "Freight";
    public int AccId { get; set; }
    public string? AccName { get; set; }
    public decimal Amount { get; set; }
    public bool IsAdd { get; set; } = true;
}

public class SaleBillResultDTO
{
    public int Id { get; set; }
    public int BranchId { get; set; }
    public int BillNo { get; set; }
    public DateTime BillDate { get; set; }
    public string CustomerType { get; set; } = "";
    public int? CustomerId { get; set; }
    public string? CustomerName { get; set; }
    public int? LocationId { get; set; }
    public string? LocationName { get; set; }
    public decimal Subtotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public string SaleType { get; set; } = "FullCash";
    public decimal CashPaid { get; set; }
    public decimal AdjAmount { get; set; }
    public decimal NetBillAmount { get; set; }
    public bool IsPosted { get; set; }
    public int? VoucherId { get; set; }
    public string? Narration { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<SaleBillDetailResultDTO> Items { get; set; } = new();
    public List<SaleBillAdjustmentDTO> Adjustments { get; set; } = new();
}

public class SaleBillDetailResultDTO
{
    public int ItemId { get; set; }
    public string ItemName { get; set; } = "";
    public int? LocationId { get; set; }
    public decimal Qty { get; set; }
    public decimal Rate { get; set; }
    public decimal Amount { get; set; }
    public int? TaxTypeId { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal NetAmount { get; set; }
}

public class PostBillsDTO
{
    public int BranchId { get; set; }
    public List<int> BillIds { get; set; } = new();
    public int PartyAccId { get; set; }  // cash/debtor account to debit
}
