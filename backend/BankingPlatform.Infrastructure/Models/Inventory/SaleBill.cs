using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("salebill")]
public class SaleBill
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int id { get; set; }

    public int branchid { get; set; }
    public int billno { get; set; }
    public DateTime billdate { get; set; }

    // 'Member', 'Party', 'Cash'
    public string customertype { get; set; } = "Cash";
    public int? customerid { get; set; }
    public string? customername { get; set; }
    public int? locationid { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal subtotal { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal taxamount { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal totalamount { get; set; }

    public bool isposted { get; set; } = false;
    public int? voucherid { get; set; }  // set when posted
    public string? narration { get; set; }
    public DateTime createdat { get; set; } = DateTime.Now;
}
