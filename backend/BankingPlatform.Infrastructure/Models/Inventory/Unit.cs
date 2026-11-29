namespace BankingPlatform.Infrastructure.Models.Inventory;

public class Unit
{
    public int id { get; set; }
    public int branchid { get; set; } = 1;
    public string code { get; set; } = null!;
    public string name { get; set; } = null!;
    public bool isactive { get; set; } = true;
}
