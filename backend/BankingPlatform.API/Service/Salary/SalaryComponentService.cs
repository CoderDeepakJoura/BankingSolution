using BankingPlatform.API.DTO.Salary;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.Salary;

namespace BankingPlatform.API.Service.Salary
{
    public class SalaryComponentService
    {
        private readonly BankingDbContext _db;
        public SalaryComponentService(BankingDbContext db) => _db = db;

        private static SalaryComponentDTO MapToDto(SalaryComponent x, string? baseCompName = null) =>
            new SalaryComponentDTO
            {
                Id = x.id, BranchId = x.branchid, Alias = x.alias,
                Description = x.description, SeqNo = x.seqno, Type = x.type,
                IsEditable = x.iseditable, DefineAmount = x.defineamount,
                IsAllowance = x.isallowance, IsDeduction = x.isdeduction, AccId = x.accid,
                FormulaType = x.formulatype ?? "FIXED",
                FormulaBaseCompId = x.formulabasecompid,
                FormulaBaseCompName = baseCompName,
                FormulaPerc = x.formulaperc,
                IsEmployerContribution = x.isemployercontribution,
            };

        public async Task<(List<SalaryComponentDTO> Items, int TotalCount)> GetAllAsync(int branchId, SalaryFilterDTO filter)
        {
            var q = _db.salarycomponent.AsNoTracking().Where(x => x.branchid == branchId);
            if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
            {
                var t = filter.SearchTerm.ToLower();
                q = q.Where(x => x.alias.ToLower().Contains(t) || x.description.ToLower().Contains(t));
            }
            var total = await q.CountAsync();
            var rawItems = await q.OrderBy(x => x.seqno)
                               .Skip((filter.PageNumber - 1) * filter.PageSize)
                               .Take(filter.PageSize)
                               .ToListAsync();

            // resolve base comp names
            var baseIds = rawItems.Where(x => x.formulabasecompid.HasValue)
                                  .Select(x => x.formulabasecompid!.Value).Distinct().ToList();
            var baseNames = baseIds.Any()
                ? await _db.salarycomponent.AsNoTracking()
                    .Where(x => baseIds.Contains(x.id))
                    .ToDictionaryAsync(x => x.id, x => x.alias)
                : new Dictionary<int, string>();

            var items = rawItems.Select(x =>
            {
                string? bn = x.formulabasecompid.HasValue
                    ? baseNames.GetValueOrDefault(x.formulabasecompid.Value)
                    : null;
                return MapToDto(x, bn);
            }).ToList();

            return (items, total);
        }

        public async Task<List<SalaryComponentDTO>> GetAllForDropdownAsync(int branchId)
        {
            var items = await _db.salarycomponent.AsNoTracking()
                .Where(x => x.branchid == branchId)
                .OrderBy(x => x.seqno)
                .ToListAsync();
            return items.Select(x => MapToDto(x)).ToList();
        }

        public async Task<string> CreateAsync(SalaryComponentDTO dto)
        {
            var exists = await _db.salarycomponent.AnyAsync(x => x.branchid == dto.BranchId
                && x.alias.ToLower() == dto.Alias.ToLower());
            if (exists) return "Component Alias already exists.";
            await _db.salarycomponent.AddAsync(new SalaryComponent
            {
                branchid = dto.BranchId, alias = dto.Alias.Trim(), description = dto.Description.Trim(),
                seqno = dto.SeqNo, type = dto.Type, iseditable = dto.IsEditable,
                defineamount = dto.DefineAmount, isallowance = dto.IsAllowance, isdeduction = dto.IsDeduction,
                accid = dto.AccId,
                formulatype = dto.FormulaType ?? "FIXED",
                formulabasecompid = dto.FormulaBaseCompId,
                formulaperc = dto.FormulaPerc,
                isemployercontribution = dto.IsEmployerContribution,
            });
            await _db.SaveChangesAsync();
            return "Success";
        }

        public async Task<string> UpdateAsync(SalaryComponentDTO dto)
        {
            var entity = await _db.salarycomponent
                .FirstOrDefaultAsync(x => x.id == dto.Id && x.branchid == dto.BranchId);
            if (entity == null) return "Not found.";
            var dup = await _db.salarycomponent.AnyAsync(x => x.id != dto.Id
                && x.branchid == dto.BranchId && x.alias.ToLower() == dto.Alias.ToLower());
            if (dup) return "Component Alias already exists.";
            entity.alias = dto.Alias.Trim(); entity.description = dto.Description.Trim();
            entity.seqno = dto.SeqNo; entity.type = dto.Type; entity.iseditable = dto.IsEditable;
            entity.defineamount = dto.DefineAmount; entity.isallowance = dto.IsAllowance;
            entity.isdeduction = dto.IsDeduction; entity.accid = dto.AccId;
            entity.formulatype = dto.FormulaType ?? "FIXED";
            entity.formulabasecompid = dto.FormulaBaseCompId;
            entity.formulaperc = dto.FormulaPerc;
            entity.isemployercontribution = dto.IsEmployerContribution;
            await _db.SaveChangesAsync();
            return "Success";
        }

        public async Task<string> DeleteAsync(int id, int branchId)
        {
            var entity = await _db.salarycomponent.FirstOrDefaultAsync(x => x.id == id && x.branchid == branchId);
            if (entity == null) return "Not found.";
            _db.salarycomponent.Remove(entity);
            await _db.SaveChangesAsync();
            return "Success";
        }

        public async Task<string> SaveEmpWiseAmountsAsync(int branchId, int empId, string date, List<SalaryCompEmpWiseDTO> components)
        {
            if (!DateTime.TryParse(date, out var dt)) return "Invalid date.";
            var existing = await _db.salarycompempwise
                .Where(x => x.branchid == branchId && x.empid == empId && x.date.Date == dt.Date)
                .ToListAsync();
            _db.salarycompempwise.RemoveRange(existing);
            foreach (var c in components)
            {
                await _db.salarycompempwise.AddAsync(new SalaryCompEmpWise
                {
                    branchid = branchId, empid = empId, compid = c.CompId,
                    date = dt, amount = c.Amount, isactive = c.IsActive
                });
            }
            await _db.SaveChangesAsync();
            return "Success";
        }
    }
}
