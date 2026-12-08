using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("salebilladjustment")]
public class SaleBillAdjustment
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int id { get; set; }

    public int branchid { get; set; }
    public int billid { get; set; }

    // 'Freight' | 'Loading' | 'RoundOff' | 'Discount'
    public string adjtype { get; set; } = "Freight";

    public int accid { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal amount { get; set; }

    // true = adds to bill total; false = subtracts
    public bool isadd { get; set; } = true;
}
