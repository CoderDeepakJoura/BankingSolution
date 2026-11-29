namespace BankingPlatform.Infrastructure.Models.Inventory;

public class ItemMaster
{
    public int id { get; set; }
    public int branchid { get; set; } = 1;
    public string code { get; set; } = null!;
    public string name { get; set; } = null!;
    public int stockgroupid { get; set; }
    public int unitid { get; set; }
    public string hsncode { get; set; } = "";
    public int? taxgroupid { get; set; }
    public decimal purchaseprice { get; set; }
    public decimal saleprice { get; set; }
    public decimal minstock { get; set; }
    public decimal maxstock { get; set; }
    public decimal openingstock { get; set; }
    public decimal openingstockval { get; set; }
    public int? locationid { get; set; }
    public string? description { get; set; }
    public bool isactive { get; set; } = true;
}
