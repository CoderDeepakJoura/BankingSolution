using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("stockvoucherdetail")]
public class StockVoucherDetail
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int id { get; set; }

    public int branchid { get; set; }
    public int voucherid { get; set; }   // FK → voucher.Id

    public int itemid { get; set; }      // FK → itemmaster.id
    public int? locationid { get; set; } // FK → inventorylocation.id (destination for transfer)

    // For StockTransfer: source location; for other types: null
    public int? fromlocationid { get; set; }
    // For StockTransfer: destination location (same as locationid for consistency); for other types: null
    public int? tolocationid { get; set; }

    [Column(TypeName = "numeric(18,4)")]
    public decimal qty { get; set; }

    [Column(TypeName = "numeric(18,4)")]
    public decimal rate { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal amount { get; set; }  // qty × rate

    public int? taxtypeid { get; set; }  // FK → taxtype.id

    [Column(TypeName = "numeric(18,2)")]
    public decimal taxamount { get; set; }

    [Column(TypeName = "numeric(18,2)")]
    public decimal netamount { get; set; } // amount + taxamount
}
