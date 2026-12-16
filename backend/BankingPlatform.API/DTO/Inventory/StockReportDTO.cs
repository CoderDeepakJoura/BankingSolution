namespace BankingPlatform.API.DTO.Inventory;

// ── Filters ──────────────────────────────────────────────────────────────────

public class StockTransactionFilter
{
    public int BranchId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int LocationId { get; set; } = 0;
    public int StockGroupId { get; set; } = 0;
    public int ItemId { get; set; } = 0;
    public int PartyAccId { get; set; } = 0;
    public string? GstType { get; set; }  // null=all | "CGST+SGST" | "IGST"
    public bool Consolidate { get; set; } = false;
}

public class StockTransferFilter
{
    public int BranchId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int FromLocId { get; set; } = 0;
    public int ToLocId { get; set; } = 0;
    public int StockGroupId { get; set; } = 0;
    public int ItemId { get; set; } = 0;
}

public class StockGroupDetailFilter
{
    public int BranchId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int LocationId { get; set; } = 0;
    public int StockGroupId { get; set; } = 0;
    // "LastPurchaseRate" | "WeightedAverage" | "FIFO"
    public string ValuationMethod { get; set; } = "WeightedAverage";
}

public class ItemStockRegisterFilter
{
    public int BranchId { get; set; }
    public int ItemId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int LocationId { get; set; } = 0;
}

public class TradingAccountFilter
{
    public int BranchId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int LocationId { get; set; } = 0;
    public string ValuationMethod { get; set; } = "WeightedAverage";
}

// ── Report row types ──────────────────────────────────────────────────────────

public class StockTransactionRowDTO
{
    public DateTime Date { get; set; }
    public int VoucherId { get; set; }
    public int VoucherNo { get; set; }
    public string Party { get; set; } = "";
    public int ItemId { get; set; }
    public string Item { get; set; } = "";
    public string Unit { get; set; } = "";
    public string HsnCode { get; set; } = "";
    public string StockGroup { get; set; } = "";
    public string Location { get; set; } = "";
    public decimal Qty { get; set; }
    public decimal Rate { get; set; }
    public decimal Taxable { get; set; }
    public decimal GstRate { get; set; }
    public decimal Cgst { get; set; }
    public decimal Sgst { get; set; }
    public decimal Igst { get; set; }
    public decimal Total { get; set; }
    public string GstType { get; set; } = "CGST+SGST";  // "CGST+SGST" | "IGST"
}

public class StockTransferRowDTO
{
    public DateTime Date { get; set; }
    public int VoucherNo { get; set; }
    public string FromLocation { get; set; } = "";
    public string ToLocation { get; set; } = "";
    public string StockGroup { get; set; } = "";
    public string Item { get; set; } = "";
    public string Unit { get; set; } = "";
    public decimal Qty { get; set; }
    public decimal FifoCost { get; set; }
    public decimal Value { get; set; }
}

public class StockMovementDTO
{
    public decimal Qty { get; set; }
    public decimal Amount { get; set; }
}

public class StockGroupDetailItemDTO
{
    public int ItemId { get; set; }
    public string Item { get; set; } = "";
    public string Unit { get; set; } = "";
    public string HsnCode { get; set; } = "";
    public StockMovementDTO Opening { get; set; } = new();
    public StockMovementDTO Purchase { get; set; } = new();
    public StockMovementDTO PurchaseReturn { get; set; } = new();
    public StockMovementDTO Sale { get; set; } = new();
    public StockMovementDTO SaleReturn { get; set; } = new();
    public StockMovementDTO StockIn { get; set; } = new();   // adj in / transfer in
    public StockMovementDTO StockOut { get; set; } = new();  // issue / adj out / transfer out
    public StockMovementDTO Closing { get; set; } = new();
}

public class StockGroupDetailDTO
{
    public int GroupId { get; set; }
    public string GroupName { get; set; } = "";
    public List<StockGroupDetailItemDTO> Items { get; set; } = new();
    public StockGroupDetailItemDTO GroupTotal { get; set; } = new();
}

public class StockRegisterRowDTO
{
    public DateTime Date { get; set; }
    public int VoucherNo { get; set; }
    public string VoucherType { get; set; } = "";
    public string Particulars { get; set; } = "";
    public decimal InQty { get; set; }
    public decimal InRate { get; set; }
    public decimal InAmt { get; set; }
    public decimal OutQty { get; set; }
    public decimal OutRate { get; set; }
    public decimal OutAmt { get; set; }
    public decimal ClosingQty { get; set; }
    public decimal ClosingAmt { get; set; }
    public bool IsOpening { get; set; }
}

public class DirectAccountItemDTO
{
    public string Name { get; set; } = "";
    public decimal Amount { get; set; }
}

public class TradingAccountDTO
{
    public string LocationName { get; set; } = "All Locations";

    // Debit side
    public decimal OpeningStockValue { get; set; }
    public decimal Purchase { get; set; }
    public decimal PurchaseReturn { get; set; }
    public decimal NetPurchase { get; set; }
    public decimal TradeExpenses { get; set; }  // stock issued / adj out
    public decimal GrossProfit { get; set; }    // balancing if Credit > Debit

    // Credit side
    public decimal Sales { get; set; }
    public decimal SaleReturn { get; set; }
    public decimal NetSales { get; set; }
    public decimal TradeIncome { get; set; }    // adj in
    public decimal ClosingStockValue { get; set; }
    public decimal GrossLoss { get; set; }      // balancing if Debit > Credit

    public decimal TotalDebit { get; set; }
    public decimal TotalCredit { get; set; }

    // Group-wise breakdown
    public List<TradingAccountGroupDTO> Groups { get; set; } = new();

    // Direct accounts from inventory location settings
    public List<DirectAccountItemDTO> DirectExpenses { get; set; } = new();
    public List<DirectAccountItemDTO> DirectIncome   { get; set; } = new();
    public decimal TotalDirectExpenses { get; set; }
    public decimal TotalDirectIncome   { get; set; }
}

public class TradingAccountGroupDTO
{
    public string GroupName { get; set; } = "";
    public decimal OpeningStock { get; set; }
    public decimal Purchase { get; set; }
    public decimal PurchaseReturn { get; set; }
    public decimal Sale { get; set; }
    public decimal SaleReturn { get; set; }
    public decimal TradeExpenses { get; set; }
    public decimal TradeIncome { get; set; }
    public decimal ClosingStock { get; set; }
}

// ── Report 09: Location-wise Trading Account ──────────────────────────────────

public class LocationTradingGroupDTO
{
    public int    GroupId          { get; set; }
    public string GroupName        { get; set; } = "";
    public decimal Opening         { get; set; }
    public decimal Purchase        { get; set; }
    public decimal PurchaseReturn  { get; set; }
    public decimal Sale            { get; set; }
    public decimal SaleReturn      { get; set; }
    public decimal StockIn         { get; set; }   // adj-in / transfer-in
    public decimal StockOut        { get; set; }   // issue / adj-out / transfer-out
    public decimal Closing         { get; set; }
}

public class LocationTradingAccountDTO
{
    public List<LocationTradingGroupDTO> Groups { get; set; } = new();

    // Totals
    public decimal TotalOpening        { get; set; }
    public decimal TotalPurchase       { get; set; }
    public decimal TotalPurchaseReturn { get; set; }
    public decimal NetPurchase         { get; set; }
    public decimal TotalSale           { get; set; }
    public decimal TotalSaleReturn     { get; set; }
    public decimal NetSales            { get; set; }
    public decimal TotalClosing        { get; set; }
    public decimal TotalStockIn        { get; set; }
    public decimal TotalStockOut       { get; set; }

    // P&L
    public decimal GrossProfit  { get; set; }
    public decimal GrossLoss    { get; set; }
    public decimal GrandTotal   { get; set; }
}
