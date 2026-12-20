using BankingPlatform.API.DTO.Salary;
using BankingPlatform.API.Service.Salary;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BankingPlatform.API.Controllers.Salary
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class PayrollPTSlabController : ControllerBase
    {
        private readonly PayrollPTSlabService _svc;
        public PayrollPTSlabController(PayrollPTSlabService svc) => _svc = svc;

        [HttpGet("{branchId}")]
        public async Task<IActionResult> GetAll(int branchId)
        {
            var items = await _svc.GetAllAsync(branchId);
            return Ok(new { success = true, items });
        }

        [HttpPost("{branchId}")]
        public async Task<IActionResult> SaveAll(int branchId, [FromBody] List<PayrollPTSlabDTO> slabs)
        {
            try
            {
                var msg = await _svc.SaveAllAsync(branchId, slabs);
                return Ok(new { success = true, message = msg });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }
    }
}
