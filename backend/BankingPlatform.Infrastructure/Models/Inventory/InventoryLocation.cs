namespace BankingPlatform.Infrastructure.Models.Inventory;

public class InventoryLocation
{
    public int id { get; set; }
    public int branchid { get; set; } = 1;
    public string code { get; set; } = null!;
    public string name { get; set; } = null!;
    public string? description { get; set; }
    public bool isactive { get; set; } = true;

    // Account linking
    public int? loadingaccid { get; set; }
    public int? roundoffaccid { get; set; }
    public int? salesmanaccid { get; set; }
    public int? otherdirectincomeaccid { get; set; }
    public int? otherdirectexpenseaccid { get; set; }
}
