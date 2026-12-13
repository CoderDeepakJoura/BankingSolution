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

    // 'FullCash' | 'FullCredit' | 'Split'
    public string saletype { get; set; } = "FullCash";

    [Column(TypeName = "numeric(18,2)")]
    public decimal cashpaid { get; set; } = 0;

    // Net adjustment from freight / discount / round-off (can be negative)
    [Column(TypeName = "numeric(18,2)")]
    public decimal adjamount { get; set; } = 0;

    // Final bill amount = totalamount + adjamount
    [Column(TypeName = "numeric(18,2)")]
    public decimal netbillamount { get; set; } = 0;

    public bool isposted { get; set; } = false;
    public int? voucherid { get; set; }
    public string? narration { get; set; }

    [Column(TypeName = "varchar(20)")]
    public string? taxmode { get; set; } = "CGST+SGST";

    public DateTime createdat { get; set; } = DateTime.Now;
}
