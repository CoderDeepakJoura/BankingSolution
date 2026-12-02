using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("itemopeningstock")]
public class ItemOpeningStock
{
    public int id { get; set; }
    public int branchid { get; set; }
    public int itemid { get; set; }
    public int? locationid { get; set; }
    public decimal qty { get; set; }
    public decimal value { get; set; }   // stock value at cost
}
