namespace BankingPlatform.Infrastructure.Models.Inventory;

public class InventoryLocation
{
    public int id { get; set; }
    public int branchid { get; set; } = 1;
    public string code { get; set; } = null!;
    public string name { get; set; } = null!;
    public string? description { get; set; }
    public bool isactive { get; set; } = true;
}
