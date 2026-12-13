using System.ComponentModel.DataAnnotations;

namespace BankingPlatform.API.DTO.GST
{
    public class TaxTypeDTO
    {
        public int Id { get; set; }
        public int BranchId { get; set; }

        [StringLength(50)]
        public string? Description { get; set; }

        [StringLength(100)]
        public string? DescriptionSL { get; set; }

        [StringLength(10)]
        public string? Code { get; set; }

        public int? AppliedIn { get; set; }
        public short? IsUT { get; set; }
        public int CalculatedFrom { get; set; } = 1;
        public int SeqNo { get; set; } = 1;
        public int InAccId { get; set; }
        public int OutAccId { get; set; }

        // SGST accounts (intrastate 50/50 split)
        public int? SgstInAccId { get; set; }
        public int? SgstOutAccId { get; set; }

        // IGST accounts (interstate full tax)
        public int? IgstInAccId { get; set; }
        public int? IgstOutAccId { get; set; }

        // Display only (populated on fetch)
        public string? InAccDisplay { get; set; }
        public string? OutAccDisplay { get; set; }
        public string? SgstInAccDisplay { get; set; }
        public string? SgstOutAccDisplay { get; set; }
        public string? IgstInAccDisplay { get; set; }
        public string? IgstOutAccDisplay { get; set; }
    }

    public class AccountLookupDTO
    {
        public int Id { get; set; }
        public string? AccountNumber { get; set; }
        public string? AccountName { get; set; }
        public string Display => $"{AccountNumber} - {AccountName}";
    }
}
