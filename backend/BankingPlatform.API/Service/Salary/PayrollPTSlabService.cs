using BankingPlatform.API.DTO.Salary;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Models.Salary;

namespace BankingPlatform.API.Service.Salary
{
    public class PayrollPTSlabService
    {
        private readonly BankingDbContext _db;
        public PayrollPTSlabService(BankingDbContext db) => _db = db;

        public async Task<List<PayrollPTSlabDTO>> GetAllAsync(int branchId)
        {
            return await _db.payrollptslab.AsNoTracking()
                .Where(x => x.branchid == branchId)
                .OrderBy(x => x.seqno)
                .Select(x => new PayrollPTSlabDTO
                {
                    Id = x.id, BranchId = x.branchid,
                    FromAmt = x.fromamt, ToAmt = x.toamt, PtAmt = x.ptamt, SeqNo = x.seqno,
                })
                .ToListAsync();
        }

        public async Task<string> SaveAllAsync(int branchId, List<PayrollPTSlabDTO> slabs)
        {
            var existing = await _db.payrollptslab
                .Where(x => x.branchid == branchId).ToListAsync();
            _db.payrollptslab.RemoveRange(existing);

            int seq = 1;
            foreach (var s in slabs)
            {
                await _db.payrollptslab.AddAsync(new PayrollPTSlab
                {
                    branchid = branchId,
                    fromamt  = s.FromAmt,
                    toamt    = s.ToAmt,
                    ptamt    = s.PtAmt,
                    seqno    = seq++,
                });
            }
            await _db.SaveChangesAsync();
            return "Success";
        }
    }
}
