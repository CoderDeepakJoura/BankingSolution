using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BankingPlatform.Infrastructure.Models.Salary
{
    public class PayrollPTSlab
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int id { get; set; }
        public int branchid { get; set; }
        public decimal fromamt { get; set; }
        public decimal toamt { get; set; }
        public decimal ptamt { get; set; }
        public int seqno { get; set; } = 1;
    }
}
