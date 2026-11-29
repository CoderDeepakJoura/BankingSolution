using BankingPlatform.API.Common;
using BankingPlatform.API.DTO;
using BankingPlatform.API.DTO.BranchMaster;
using BankingPlatform.Infrastructure;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.AccHeads;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace BankingPlatform.API.Service
{
    public class BranchMasterService
    {
        private readonly BankingDbContext _context;
        private readonly CommonFunctions _commonfunctions;

        public BranchMasterService(BankingDbContext context, CommonFunctions commonFunctions)
        {
            _context = context;
            _commonfunctions = commonFunctions;
        }

        public async Task<string> CreateBranchAsync(BranchMasterDto dto)
        {
            if (await _commonfunctions.IsAnyBranchStatedAsMain() && dto.IsMainBranch == true)
                return "A Main Branch already exists. Only one branch can be set as Main Branch.";
            // Check for duplicate fields
            var duplicateFields = await _context.branchmaster
                .Where(x => x.id != dto.Id && x.branchmaster_societyid == dto.SocietyId)
                .Select(x => new { x.branchmaster_code, x.branchmaster_name, x.branchmaster_emailid, x.branchmaster_gstino })
                .ToListAsync();

            string result = "";
            if (duplicateFields.Any(x => x.branchmaster_code?.ToLower() == dto.Code?.ToLower()))
                result = "Branch Code";
            if (duplicateFields.Any(x => x.branchmaster_name.ToLower() == dto.Name.ToLower()))
                result = result != "" ? result + ", Branch Name" : "Branch Name";
            if (duplicateFields.Any(x => x.branchmaster_emailid.ToLower() == dto.EmailId.ToLower()))
                result = result != "" ? result + ", Email ID" : "Email ID";
            if (!string.IsNullOrEmpty(dto.GSTINNo) && duplicateFields.Any(x => x.branchmaster_gstino == dto.GSTINNo))
                result = result != "" ? result + ", GSTIN Number" : "GSTIN Number";

            if (result != "")
                return $"{result} already exists";

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var branchEntity = MapToEntity(dto);
                await _context.branchmaster.AddAsync(branchEntity);
                await _context.SaveChangesAsync();

                await SeedDefaultAccountHeadsAsync(branchEntity.id);

                var superuserInfo = await _context.user.AsNoTracking().FirstOrDefaultAsync(x => x.issu == 1);
                if (superuserInfo != null)
                {
                    var newUser = superuserInfo;
                    newUser.id = 0;
                    newUser.branchid = branchEntity.id;
                    await _context.user.AddAsync(newUser);
                }
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return "Success";
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return "Error";
            }
        }

        public async Task<(List<BranchMasterDto> Items, int TotalCount)> GetAllBranchesAsync(int societyId, LocationFilterDTO filter)
        {
            var query = _context.branchmaster
                .AsNoTracking()
                .Where(x => x.branchmaster_societyid == societyId);

            // Search filter
            if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
            {
                var term = filter.SearchTerm;
                query = query.Where(b =>
                    b.branchmaster_code.ToLower().Contains(term.ToLower()) ||
                    b.branchmaster_name.ToLower().Contains(term.ToLower()) ||
                    b.branchmaster_emailid.ToLower().Contains(term.ToLower()) ||
                    b.branchmaster_addressline.ToLower().Contains(term.ToLower()));
            }

            var totalCount = await query.CountAsync();
            var branches = await query
                .OrderBy(b => b.branchmaster_code)
                .Skip((filter.PageNumber - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .ToListAsync();

            var items = branches.Select(b => MapToDTO(b)).ToList();

            return (items, totalCount);
        }

        public async Task<BranchMasterDto?> GetBranchByIdAsync(int branchId, int societyId)
        {
            var branch = await _context.branchmaster
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.id == branchId && b.branchmaster_societyid == societyId);

            return branch != null ? MapToDTO(branch) : null;
        }

        public async Task<string> UpdateBranchAsync(BranchMasterDto dto)
        {
            if (await _commonfunctions.IsAnyBranchStatedAsMain(dto.Id) && dto.IsMainBranch == true)
                return "A Main Branch already exists. Only one branch can be set as Main Branch.";
            var branchEntity = await _context.branchmaster
                .FirstOrDefaultAsync(b => b.id == dto.Id && b.branchmaster_societyid == dto.SocietyId);

            if (branchEntity == null)
                return "Branch not found.";

            // Check for duplicate fields (excluding current branch)
            var duplicateFields = await _context.branchmaster
                .Where(x => x.id != dto.Id && x.branchmaster_societyid == dto.SocietyId)
                .Select(x => new { x.branchmaster_code, x.branchmaster_name, x.branchmaster_emailid, x.branchmaster_gstino })
                .ToListAsync();

            string result = "";
            if (duplicateFields.Any(x => x.branchmaster_code?.ToLower() == dto.Code?.ToLower()))
                result = "Branch Code";
            if (duplicateFields.Any(x => x.branchmaster_name.ToLower() == dto.Name.ToLower()))
                result = result != "" ? result + ", Branch Name" : "Branch Name";
            if (duplicateFields.Any(x => x.branchmaster_emailid.ToLower() == dto.EmailId.ToLower()))
                result = result != "" ? result + ", Email ID" : "Email ID";
            if (!string.IsNullOrEmpty(dto.GSTINNo) && duplicateFields.Any(x => x.branchmaster_gstino == dto.GSTINNo))
                result = result != "" ? result + ", GSTIN Number" : "GSTIN Number";

            if (result != "")
                return $"{result} already exists";

            // Update branch entity
            MapToEntity(dto, branchEntity);
            _context.branchmaster.Update(branchEntity);

            await _context.SaveChangesAsync();
            return "Success";
        }

        public async Task<string> DeleteBranchAsync(int branchId, int societyId)
        {
            var branch = await _context.branchmaster
                .FirstOrDefaultAsync(b => b.id == branchId && b.branchmaster_societyid == societyId);

            if (branch == null)
                return "Branch not found.";

            _context.branchmaster.Remove(branch);
            await _context.SaveChangesAsync();

            return "Success";
        }

        // Mapping Methods
        private branchMaster MapToEntity(BranchMasterDto dto, branchMaster? entity = null)
        {
            entity ??= new branchMaster();

            entity.id = dto.Id;
            entity.branchmaster_societyid = dto.SocietyId;
            entity.branchmaster_code = dto.Code;
            entity.branchmaster_name = dto.Name;
            entity.branchmaster_namesl = dto.NameSL;
            entity.branchmaster_addressline = dto.AddressLine;
            entity.branchmaster_addresslinesl = dto.AddressLineSL;
            entity.branchmaster_addresstype = dto.AddressType ?? 0;
            entity.branchmaster_stationid = dto.StationId;
            entity.branchmaster_phoneprefix1 = dto.PhonePrefix1;
            entity.branchmaster_phoneno1 = dto.PhoneNo1;
            entity.branchmaster_phonetype1 = dto.PhoneType1;
            entity.branchmaster_phoneprefix2 = dto.PhonePrefix2;
            entity.branchmaster_phoneno2 = dto.PhoneNo2;
            entity.branchmaster_phonetype2 = dto.PhoneType2;
            entity.branchmaster_ismainbranch = (short)(dto.IsMainBranch ? 1 : 0);
            entity.branchmaster_seqno = dto.SequenceNo;
            entity.branchmaster_emailid = dto.EmailId;
            entity.branchmaster_pincode = dto.Pincode;
            entity.branchmaster_tehsilid = dto.TehsilId;
            entity.branchmaster_gstino = dto.GSTINNo ?? "";
            entity.branchmaster_gstnoissuedate = dto.GSTNoIssueDate ?? default;
            entity.branchmaster_stateid = dto.StateId;

            return entity;
        }

        private async Task SeedDefaultAccountHeadsAsync(int branchId)
        {
            var heads = new List<(string Name, long HeadCode, int TypeId, int IsAnnexure, int ShowInReport)>
            {
                ("Capital", 101000000000, 1, 0, 1),
                ("Authorised Capital", 101101000000, 1, 0, 1),
                ("Subscribed Capital", 101102000000, 1, 0, 1),
                ("Paid up Capital", 101103000000, 1, 0, 1),
                ("Share Capital", 101103101000, 1, 1, 1),
                ("Government", 101103102000, 1, 0, 1),
                ("Others", 101103103000, 1, 0, 1),
                ("SACOLD", 101103104000, 1, 0, 1),
                ("SUSPENSE A/C", 101103105000, 1, 1, 1),
                ("Reserves and Funds", 102000000000, 1, 0, 1),
                ("Reserve Fund", 102101000000, 1, 0, 1),
                ("Other Fund", 102102000000, 1, 1, 1),
                ("Agriculture Credit Stabilization Fund", 102103000000, 1, 0, 1),
                ("Dividend Equalization Fund", 102104000000, 1, 0, 1),
                ("Building Fund", 102105000000, 1, 0, 1),
                ("Common Good FundReserve Fund", 102106000000, 1, 0, 1),
                ("UDP", 102107000000, 1, 0, 1),
                ("Other Fund", 102108000000, 1, 1, 1),
                ("Relief Fund", 102108101000, 1, 1, 1),
                ("Marathon", 102108102000, 1, 1, 1),
                ("Coop Edu. Fund", 102108103000, 1, 1, 1),
                ("Prov. For BDD Intt", 102108104000, 1, 1, 1),
                ("Bad and Doubtful Debts", 102108105000, 1, 1, 1),
                ("Building Fund", 102108106000, 1, 1, 1),
                ("Share Redemption", 102108107000, 1, 1, 1),
                ("Bonus Fund", 102108108000, 1, 1, 1),
                ("Depreciation", 102108109000, 1, 1, 1),
                ("Common Goods Fund", 102108110000, 1, 1, 1),
                ("Employee Prov. Fund", 102108111000, 1, 1, 1),
                ("Member ex Gratia", 102108112000, 1, 1, 1),
                ("Tour And Training", 102108113000, 1, 1, 1),
                ("Furniture and Fixtures Fund", 102108114000, 1, 1, 1),
                ("Employee Welfare Fund", 102108115000, 1, 1, 1),
                ("employee medical fund", 102108116000, 1, 1, 1),
                ("Depreciation vehicle", 102108117000, 1, 1, 1),
                ("Gratuity Fund", 102108118000, 1, 1, 1),
                ("Grants and Other Funds", 103000000000, 1, 0, 1),
                ("Subsidy meant for Society", 103101000000, 1, 0, 1),
                ("Subsidy meant for Members", 103102000000, 1, 0, 1),
                ("Recapitalisation Assistance Fund Contribution from GoI", 103103000000, 1, 0, 1),
                ("Recapitalisation Assistance Fund Contribution from State Govt.", 103104000000, 1, 0, 1),
                ("Provident Fund", 103105000000, 1, 1, 1),
                ("Other Grants", 103106000000, 1, 0, 1),
                ("DEPOSITS", 104000000000, 1, 0, 1),
                ("Saving Deposit", 104101000000, 1, 0, 1),
                ("Current A/C", 104101101000, 1, 1, 1),
                ("Saving", 104101102000, 1, 1, 1),
                ("Recurring Deposit", 104102000000, 1, 0, 1),
                ("DDS A/C", 104102101000, 1, 1, 1),
                ("RD", 104102102000, 1, 1, 1),
                ("Fixed Deposits", 104103000000, 1, 1, 1),
                ("FD MEMBER", 104103101000, 1, 1, 0),
                ("MIS MEMBER", 104103102000, 1, 1, 0),
                ("FD SENIOR CITIZEN MEMBER", 104103103000, 1, 1, 0),
                ("Other Deposits", 104105000000, 1, 0, 0),
                ("DEAD A/C", 104105101000, 1, 1, 1),
                ("INOPERATIVE", 104111000000, 1, 1, 1),
                ("Borrowings", 105000000000, 1, 0, 1),
                ("Borrowings from DCCBs/SCB", 105101000000, 1, 0, 1),
                ("ST (SAO) / KCC Credit Limit", 105101101000, 1, 0, 1),
                ("MT/LT Agri Loans", 105101102000, 1, 0, 1),
                ("MT Conversion", 105101103000, 1, 0, 1),
                ("MT/LT Reschedulement", 105101104000, 1, 0, 1),
                ("Non Farm Sector Loans", 105101105000, 1, 0, 1),
                ("Fertilizer Cash Credit Limit", 105101106000, 1, 0, 1),
                ("Seeds Cash Credit Limit", 105101107000, 1, 0, 1),
                ("Cash Credit Limit for Agriculture Produce", 105101108000, 1, 0, 1),
                ("Cash Credit Limit from Bank", 105101109000, 1, 0, 1),
                ("Public Distribution Scheme CC Limit", 105101110000, 1, 0, 1),
                ("Consumer Commodities CC Limit", 105101111000, 1, 0, 1),
                ("Other Non Credit Activities", 105101112000, 1, 0, 1),
                ("Loans against Deposits with DCCB / SCB", 105101113000, 1, 0, 1),
                ("Other Borrowings from DCCB / SCB", 105101114000, 1, 0, 1),
                ("Borrowings from State Government", 105102000000, 1, 0, 1),
                ("Borrowings from Other Institutions", 105103000000, 1, 0, 1),
                ("Contra Items (Liabilities)", 106000000000, 1, 0, 1),
                ("Bills Receivables as per contra Items", 106101000000, 1, 0, 1),
                ("Branch Adjustment Account (Liabilities)", 107000000000, 1, 0, 1),
                ("OTHER LIABILITIES", 108000000000, 1, 0, 1),
                ("Interest Accrued on Deposits", 108101000000, 1, 0, 1),
                ("Interest Accrued on Borrowings", 108102000000, 1, 0, 1),
                ("Unclaimed Dividend", 108103000000, 1, 0, 1),
                ("Sundry Creditors", 108104000000, 1, 1, 1),
                ("Other Liabilities.", 108105000000, 1, 0, 1),
                ("Provisions", 109000000000, 1, 0, 1),
                ("Provision for PF / Gratuity / Bonus / Pension.", 109101000000, 1, 0, 1),
                ("Provision for Standard Assets", 109102000000, 1, 1, 1),
                ("Provision for NPAs Sub-Standard Assets", 109103000000, 1, 0, 1),
                ("Provision for NPA", 109104000000, 1, 0, 1),
                ("Provision for NPAs Loss Assets", 109105000000, 1, 0, 1),
                ("Overdue Interest Reserve", 109106000000, 1, 1, 1),
                ("Provision for overdue interest on Investments", 109107000000, 1, 0, 1),
                ("Provision for outstanding Expenses", 109108000000, 1, 0, 1),
                ("Provision for Sundry Debtors for Credit Sales", 109109000000, 1, 0, 1),
                ("Provision for Sundry Debtors (Others)", 109110000000, 1, 0, 1),
                ("Provision for Depreciation in the value of Investments", 109111000000, 1, 0, 1),
                ("Other Provisions", 109112000000, 1, 0, 1),
                ("Provision for Std Assets", 109113000000, 1, 0, 1),
                ("Provision for Interest", 109114000000, 1, 1, 1),
                ("Provisions for Leave Salary", 109120000000, 1, 0, 1),
                ("Provisions for Gratuity", 109121000000, 1, 0, 1),
                ("Provisions for Intt Fluctuation", 109122000000, 1, 0, 1),
                ("Provisions for CONTIGENT LIABLITIES", 109123000000, 1, 0, 1),
                ("Provisions for Depreciation", 109124000000, 1, 0, 1),
                ("Provisions for BDD Intt", 109125000000, 1, 0, 1),
                ("Provisions for Vehicle", 109126000000, 1, 0, 1),
                ("Cash in Hand", 110000000000, 2, 1, 1),
                ("Bank Balances", 111000000000, 2, 0, 1),
                ("Balances with DCCB/SCB", 111101000000, 2, 0, 1),
                ("Current Account with DCCB/SCB", 111101101000, 2, 0, 1),
                ("Saving Bank Account with DCCB/SCB", 111101102000, 2, 0, 1),
                ("Balance With Other Banks/Institutions", 111102000000, 2, 0, 1),
                ("Bank Deposit", 111102101000, 2, 0, 1),
                ("Saving Bank Account with Other Banks/Institutions", 111102102000, 2, 0, 1),
                ("Investments", 112000000000, 2, 0, 1),
                ("Government and Trustee Securities", 112101000000, 2, 0, 1),
                ("Shares in Other Cooperative Institutions", 112102000000, 2, 0, 1),
                ("Term Deposits with SCB / DCCB representing Reserve Fund", 112103000000, 2, 0, 1),
                ("Term Deposits with DCCB / SCB (other than Reserve Fund)", 112104000000, 2, 0, 1),
                ("Term Deposits with other banks", 112105000000, 2, 0, 1),
                ("NSC / KVP", 112106000000, 2, 0, 1),
                ("Staff PF balance with PF Trust / as deposit with Banks", 112107000000, 2, 0, 1),
                ("Other Investments", 112108000000, 2, 0, 1),
                ("Loans and Advances", 113000000000, 1, 0, 1),
                ("MT Loans", 113101000000, 2, 1, 1),
                ("MT Loan", 113101101000, 2, 1, 0),
                ("Mini Repair", 113101102000, 2, 1, 0),
                ("Agri Activity", 113101103000, 2, 1, 0),
                ("Consumer Durable", 113101104000, 2, 1, 0),
                ("Vehicle Loan", 113102000000, 2, 1, 1),
                ("Two Wheeler", 113102101000, 2, 1, 0),
                ("Four Wheeler", 113102102000, 2, 1, 0),
                ("Commercial Vehicle", 113102103000, 2, 1, 0),
                ("Tractor Loan", 113102104000, 2, 1, 0),
                ("Other Truck and Bus", 113102105000, 2, 1, 0),
                ("Education Loan", 113103000000, 2, 1, 1),
                ("House Loan", 113107000000, 2, 1, 1),
                ("Loan to SHG", 113108000000, 2, 1, 1),
                ("HOUSE LOAN REPAIR", 113109000000, 2, 1, 1),
                ("Other MT Loan", 113110000000, 2, 1, 1),
                ("CC HYPO LOAN", 113111000000, 2, 1, 1),
                ("CC INDIVIDUAL LOAN", 113112000000, 2, 1, 1),
                ("LAD LOAN", 113113000000, 2, 1, 1),
                ("KVP/IVP LOAN", 113114000000, 2, 1, 1),
                ("KISAN CREDIT CARD", 113115000000, 2, 1, 1),
                ("Domestic NEED", 113116000000, 2, 1, 1),
                ("House Repair", 113117000000, 2, 1, 1),
                ("LAD A/C", 113118000000, 2, 1, 1),
                ("Loan Lic Policy", 113119000000, 2, 1, 1),
                ("CH For Collection", 113120000000, 2, 1, 1),
                ("Declared NPA", 113121000000, 2, 1, 1),
                ("EMPLOYEE LOAN", 113122000000, 2, 1, 1),
                ("Contra Items (Assets)", 114000000000, 2, 0, 1),
                ("Bills Receivables as per contra Items", 114101000000, 2, 0, 1),
                ("Head Office", 115000000000, 1, 1, 1),
                ("Fixed Assets", 116000000000, 2, 0, 1),
                ("Land and Buildings", 116101000000, 2, 0, 1),
                ("Furniture and Fixtures", 116102000000, 2, 1, 1),
                ("Computers and Electrical Installations", 116103000000, 2, 1, 1),
                ("Vehicles", 116104000000, 2, 0, 1),
                ("Other Fixed Assets", 116105000000, 2, 1, 1),
                ("Stationery Stock", 117000000000, 2, 0, 1),
                ("Interest Accrued but not due on Standard Loans", 117101000000, 2, 0, 1),
                ("Interest accrued but not due on NPA Loans", 117102000000, 2, 0, 1),
                ("Overdue interest receivable", 117103000000, 2, 0, 1),
                ("Interest receivable on Investments", 117104000000, 2, 0, 1),
                ("Tax Deducted at Source", 117105000000, 2, 0, 1),
                ("Sundry Debtors for credit sales", 117106000000, 2, 0, 1),
                ("Sundry Debtors for others", 117107000000, 2, 0, 1),
                ("Deposits with Agencies/Parties", 117108000000, 2, 0, 1),
                ("Prepaid Expenses", 117109000000, 2, 0, 1),
                ("Misc. Income receivable", 117110000000, 2, 0, 1),
                ("Current Assets", 117111000000, 2, 0, 1),
                ("Interest on Deposits", 118000000000, 3, 1, 1),
                ("INTT PAID ON DDS", 118101000000, 3, 1, 0),
                ("INTT PAID ON SAVING", 118102000000, 3, 1, 0),
                ("INTT PAID ON KBY", 118103000000, 3, 1, 0),
                ("INTT PAID ON RD", 118104000000, 3, 1, 0),
                ("INTT PAID ON FDR", 118105000000, 3, 1, 0),
                ("INTT PAID ON SAVING CERTIFICATE", 118106000000, 3, 1, 0),
                ("INTT PAID TO HEAD OFFICE A/C", 118107000000, 3, 1, 0),
                ("NTT. PAID ON EMP.PROV. FUND A/C102", 118108000000, 3, 1, 0),
                ("Interest on Borrowings from DCCB / SCB", 119000000000, 3, 0, 1),
                ("Interest Paid on Bank Loans", 120000000000, 3, 0, 1),
                ("Interest on Borrowings from others", 121000000000, 3, 0, 1),
                ("Interest on Loans and Advances", 122000000000, 4, 1, 1),
                ("INTT RECD ON MT LOAN", 122101000000, 4, 1, 0),
                ("INTT RECD ON VEH LOAN", 122102000000, 4, 1, 0),
                ("INTT RECD ON HOUSE LOAN", 122103000000, 4, 1, 0),
                ("INTT RECD ON KCC LOAN", 122104000000, 4, 1, 0),
                ("INTT RECD ON CASH CREDI LIMIT LOAN", 122105000000, 4, 1, 0),
                ("INTT RECD ON CC-IND LOAN", 122106000000, 4, 1, 0),
                ("INTT RECD ON LAD LOAN", 122107000000, 4, 1, 0),
                ("INTT RECD ON KVP/IVP LOAN", 122108000000, 4, 1, 0),
                ("INTT RECD ON OMT LOAN", 122109000000, 4, 1, 0),
                ("INTT RECD DD PURCHASE LOAN", 122110000000, 4, 1, 0),
                ("INTT RECD ON ST LOAN", 122111000000, 4, 1, 0),
                ("INTT RECD ON HEAD OFFICE", 122112000000, 4, 1, 0),
                ("INTT RECD NPA LOAN", 122113000000, 4, 1, 0),
                ("INTT RECD ON EMPLOYEE LOAN", 122114000000, 4, 0, 0),
                ("INTT RECD ON INCOME TAX", 122115000000, 4, 0, 0),
                ("Dividend on Investments", 123000000000, 4, 0, 1),
                ("Interest on Deposits with Banks/institutions.", 124000000000, 4, 0, 1),
                ("Rental Incomes", 125000000000, 4, 0, 1),
                ("Payable", 126000000000, 1, 1, 1),
                ("Security Liabilty", 129000000000, 1, 1, 1),
                ("Profit And Loss A/c", 127000000000, 1, 0, 1),
                ("Advance", 128000000000, 1, 0, 1),
                ("Interest Recoverable", 130000000000, 2, 1, 1),
                ("Revenue Expense", 131000000000, 3, 1, 1),
                ("SALARY & WAGES", 131101000000, 3, 1, 0),
                ("TRAVELLING ALLOWANCE-STAFF", 131102000000, 3, 1, 0),
                ("LEAVE ENCASHMENT", 131103000000, 3, 1, 0),
                ("BONUS", 131104000000, 3, 1, 0),
                ("MEDICAL REIMBURSEMENT", 131105000000, 3, 1, 0),
                ("LEVERY CHARGES", 131106000000, 3, 1, 0),
                ("TAXI CHARGES", 131107000000, 3, 1, 0),
                ("RENT", 131108000000, 3, 1, 0),
                ("POSTAGE CHARGES", 131109000000, 3, 1, 0),
                ("TELEPHONE BILL CHARGES", 131110000000, 3, 1, 0),
                ("ELECTERCITY CHARGES", 131111000000, 3, 1, 0),
                ("NEWS PAPER/PERIODICAL CHARGES", 131112000000, 3, 1, 0),
                ("REPAIRS AND MAINTENANCE", 131113000000, 3, 1, 0),
                ("STATIONARY CHARGES", 131114000000, 3, 1, 0),
                ("PHOTOSTATE CHARGES", 131115000000, 3, 1, 0),
                ("INSURANCE OF PROPERTY", 131116000000, 3, 1, 0),
                ("BANK CHARGES", 131117000000, 3, 1, 0),
                ("ENTERTAINMANT EXP.", 131118000000, 3, 1, 0),
                ("OTHER CHARGES", 131119000000, 3, 1, 0),
                ("TRAVELLING ALLOWANCE-BOD", 131120000000, 3, 1, 0),
                ("INSURANCE OF MEMBER/KBY", 131121000000, 3, 1, 0),
                ("FAX CHARGES", 131122000000, 3, 1, 0),
                ("ADERTISEMENT", 131123000000, 3, 1, 0),
                ("CO-OP TRAINING", 131124000000, 3, 1, 0),
                ("PROV FOR INTT FLUCTUATION", 131125000000, 3, 1, 0),
                ("AUDIT FEES", 131126000000, 3, 1, 0),
                ("DEPERCIATION OF FURNITURE AND FIXTURE", 131127000000, 3, 1, 0),
                ("EXP PROV FOR NPA", 131128000000, 3, 1, 0),
                ("EXP PROV FOR ST ASSETS", 131129000000, 3, 1, 0),
                ("DEPERCIATION AND PROVISION", 131130000000, 3, 1, 0),
                ("INTT PAID TO BANK", 131131000000, 3, 1, 0),
                ("SERVICE TAX", 131132000000, 3, 1, 0),
                ("Depreciation Computer Software", 131133000000, 3, 1, 0),
                ("DONATION", 131134000000, 3, 0, 0),
                ("EX-GRATIA GRANT", 131135000000, 3, 0, 0),
                ("FRINGE BENEFIT TAX", 131136000000, 3, 0, 0),
                ("GRATUITY", 131137000000, 3, 0, 0),
                ("GIFTS", 131138000000, 3, 0, 0),
                ("GENERAL HOUSE EXPENDITURE", 131139000000, 3, 0, 0),
                ("GUEST AND HOSTING CHARGES", 131140000000, 3, 0, 0),
                ("INCOME TAX", 131141000000, 3, 0, 0),
                ("INCOME TEX REFUNDABLE", 131142000000, 3, 0, 0),
                ("SITTING ALLOWANCE", 131143000000, 3, 0, 0),
                ("SEMINARS & CUSTOMERS MEET", 131144000000, 3, 0, 0),
                ("PETROL CHARGE", 131145000000, 3, 0, 0),
                ("EXP. FOR CONTINGENT LIABILITY", 131146000000, 3, 0, 0),
                ("Election Exp", 131147000000, 3, 0, 0),
                ("Relief Fund Rev.Exp", 131148000000, 3, 0, 0),
                ("Legal Charges EXP.", 131149000000, 3, 0, 0),
                ("Covid_19 Exp.", 131150000000, 3, 1, 0),
                ("CSC EXP", 131151000000, 3, 1, 0),
                ("INTT. PAID ON FUNDS", 131152000000, 3, 1, 0),
                ("Revenue Income", 132000000000, 4, 1, 1),
                ("ADDMISSION FEE", 132101000000, 4, 1, 0),
                ("LEGAL CHARGES", 132102000000, 4, 1, 0),
                ("DRAFT & CHEQUE COLLECTION CHARGES", 132103000000, 4, 1, 0),
                ("PENALATIES", 132104000000, 4, 1, 0),
                ("NO DUE CHARGES", 132105000000, 4, 1, 0),
                ("ACCOUNT CLOSING CHARGES", 132106000000, 4, 1, 0),
                ("CHEST INVENTORY CHARGES", 132107000000, 4, 1, 0),
                ("PROCESSING CHARGES", 132108000000, 4, 1, 0),
                ("MONEY TRANSFER", 132109000000, 4, 1, 0),
                ("RENEWAL CHARGES", 132110000000, 4, 1, 0),
                ("INCOME FROM INVESTMENT", 132111000000, 4, 1, 0),
                ("EXAMAINATION FEES", 132112000000, 4, 1, 0),
                ("LEDGERING FEES", 132113000000, 4, 1, 0),
                ("NOTICE CHARGES", 132114000000, 4, 1, 0),
                ("INTT SAVING BANK", 132115000000, 4, 0, 0),
                ("Divident Co-op. Bank Share", 132116000000, 4, 0, 0),
                ("Inspection Charges", 132117000000, 4, 0, 0),
                ("Account Maintenance Charges", 132118000000, 4, 0, 0),
                ("Bank Deposits", 133000000000, 2, 0, 1),
                ("Saving Bank", 133101000000, 2, 0, 1),
                ("Saving Bank a/c", 133101101000, 2, 0, 1),
                ("Fixed deposits Bank", 133102000000, 2, 0, 1),
                ("FDR With HP Co-op. Bank", 133102101000, 2, 0, 1),
                ("FD HPSCB", 133102101101, 2, 1, 1),
                ("FD HPSCB SECURITY EMP", 133102101102, 2, 1, 1),
                ("FD HPSCB OTHER FUND", 133102101103, 2, 1, 1),
                ("FD HPSCB CPF EMP", 133102101110, 2, 1, 1),
                ("FDR With Other Bank", 133102102000, 2, 0, 1),
                ("FDR PNB", 133102102101, 2, 1, 1),
                ("FDR HDFC", 133102102102, 2, 1, 1),
                ("Bank Loan", 133103000000, 2, 0, 1),
                ("CC BOD", 133104000000, 2, 0, 1),
                ("Security Assets", 134000000000, 2, 1, 1),
                ("STATIONERY", 135000000000, 4, 1, 1),
                ("RECOVERABLE", 136000000000, 2, 1, 1),
                ("OTHER RECOVERABLE", 137101000000, 2, 0, 0),
                ("INTT RECOVERABLE", 137102000000, 2, 0, 0),
                ("Other Payable", 138000000000, 1, 0, 1),
                ("Dividend Payable", 138101000000, 1, 1, 1),
                ("Dividend Payable old", 138102000000, 1, 1, 1),
                ("TDS PAYABLE", 138103000000, 1, 1, 1),
                ("Bonus PAYABLE", 138104000000, 1, 1, 1),
                ("Other Payable", 138105000000, 1, 1, 1),
                ("INCOME TAX", 139000000000, 2, 0, 1),
                ("TDS", 140000000000, 2, 0, 1),
                ("SHARE MONEY FOR APPROVAL", 141000000000, 1, 0, 1),
            };

            var entities = heads.Select(h => new AccountHead
            {
                branchid = branchId,
                name = h.Name,
                headcode = h.HeadCode,
                accountheadtypeid = h.TypeId,
                parentid = null,
                isannexure = h.IsAnnexure,
                showinreport = h.ShowInReport,
            }).ToList();

            await _context.accounthead.AddRangeAsync(entities);
            await _context.SaveChangesAsync();
        }

        private BranchMasterDto MapToDTO(branchMaster entity) => new()
        {
            Id = entity.id,
            SocietyId = entity.branchmaster_societyid,
            Code = entity.branchmaster_code,
            Name = entity.branchmaster_name,
            NameSL = entity.branchmaster_namesl,
            AddressLine = entity.branchmaster_addressline,
            AddressLineSL = entity.branchmaster_addresslinesl,
            AddressType = entity.branchmaster_addresstype == 0 ? (int?)null : entity.branchmaster_addresstype,
            StationId = entity.branchmaster_stationid,
            PhonePrefix1 = entity.branchmaster_phoneprefix1,
            PhoneNo1 = entity.branchmaster_phoneno1,
            PhoneType1 = entity.branchmaster_phonetype1,
            PhonePrefix2 = entity.branchmaster_phoneprefix2,
            PhoneNo2 = entity.branchmaster_phoneno2,
            PhoneType2 = entity.branchmaster_phonetype2,
            IsMainBranch = entity.branchmaster_ismainbranch == 1,
            SequenceNo = entity.branchmaster_seqno,
            EmailId = entity.branchmaster_emailid,
            Pincode = entity.branchmaster_pincode,
            TehsilId = entity.branchmaster_tehsilid,
            GSTINNo = string.IsNullOrEmpty(entity.branchmaster_gstino) ? null : entity.branchmaster_gstino,
            GSTNoIssueDate = entity.branchmaster_gstnoissuedate == default ? null : entity.branchmaster_gstnoissuedate,
            StateId = entity.branchmaster_stateid,
        };
    }

    // Pagination Filter DTO
    public class PaginationFilter
    {
        public int PageNumber { get; set; } = 1;
        public int PageSize { get; set; } = 10;
        public string SearchTerm { get; set; } = string.Empty;
    }
}
