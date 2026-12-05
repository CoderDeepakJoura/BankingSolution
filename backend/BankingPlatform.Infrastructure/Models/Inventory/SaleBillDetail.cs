using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("salebilldetail")]
public class SaleBillDetail
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int id { get; set; }

    public int branchid { get; set; }
    public int billid { get; set; }  // FK → salebill.id
    public int itemid { get; set; }
    public int? locationid { get; set; }

    [Column(TypeName = "numeric(18,4)")]
    public decimal qty { get; set; }

    [Column(TypeName = "numeric(18,4)")]
    public decimal rate { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal amount { get; set; }

    public int? taxtypeid { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal taxamount { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal netamount { get; set; }
}
