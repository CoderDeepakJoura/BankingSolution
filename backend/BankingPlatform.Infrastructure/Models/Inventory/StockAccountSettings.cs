using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Inventory;

[Table("stockaccountsettings")]
public class StockAccountSettings
{
    [Key]
    public int id { get; set; }
    public int branchid { get; set; }

    public int purchaseaccid { get; set; }
    public int salesaccid { get; set; }
    public int issueaccid { get; set; }
    public int adjustmentaccid { get; set; }
    public bool createvoucherwithbill { get; set; } = false;
}
