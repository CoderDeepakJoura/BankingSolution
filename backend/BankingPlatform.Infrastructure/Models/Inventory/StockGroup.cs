namespace BankingPlatform.Infrastructure.Models.Inventory;

public class StockGroup
{
    public int id { get; set; }
    public int branchid { get; set; } = 1;
    public string code { get; set; } = null!;
    public string name { get; set; } = null!;
    public int? parentid { get; set; }
    public bool isactive { get; set; } = true;

    // Per-group account overrides
    public int? salesaccid { get; set; }
    public int? purchaseaccid { get; set; }
    public int? salesreturnaccid { get; set; }
    public int? purchasereturnaccid { get; set; }
    public int? stocktransferaccid { get; set; }
}
