using BankingPlatform.API.DTO;
using BankingPlatform.API.DTO.Salary;
using BankingPlatform.API.Service.Salary;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BankingPlatform.API.Controllers.Salary
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SalaryCreationController : ControllerBase
    {
        private readonly SalaryCreationService _service;
        public SalaryCreationController(SalaryCreationService service) => _service = service;

        [HttpPost("fetch-employee-salary")]
        public async Task<IActionResult> FetchEmployeeSalary([FromBody] SalaryCreationRequestDTO req)
        {
            var result = await _service.GetSalaryCreationDataAsync(req);
            if (result == null) return NotFound(new ResponseDto { Success = false, Message = "Employee not found." });
            return Ok(new { Success = true, Data = result });
        }

        [HttpPost("save")]
        public async Task<IActionResult> Save([FromBody] SaveMonthlySalaryDTO dto)
        {
            var (result, salaryVoucherId) = await _service.SaveMonthlySalaryAsync(dto);
            if (result != "Success") return BadRequest(new ResponseDto { Success = false, Message = result });
            return Ok(new { Success = true, Message = "Salary records saved successfully.", SalaryVoucherId = salaryVoucherId });
        }

        [HttpPost("bulk-preview")]
        public async Task<IActionResult> BulkPreview([FromBody] BulkSalaryCreationRequestDTO req)
        {
            try
            {
                var result = await _service.GetBulkSalaryPreviewAsync(req);
                return Ok(new {
                    Success      = true,
                    SalaryMonth  = result.SalaryMonth,
                    Rows         = result.Rows,
                    TotalGross   = result.TotalGross,
                    TotalDeduction = result.TotalDeduction,
                    TotalNetPay  = result.TotalNetPay,
                    TotalEmployerCost = result.TotalEmployerCost,
                });
            }
            catch (ArgumentException ex) { return BadRequest(new ResponseDto { Success = false, Message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new ResponseDto { Success = false, Message = ex.Message }); }
        }

        [HttpPost("post-voucher")]
        public async Task<IActionResult> PostVoucher([FromBody] PostSalaryVoucherDTO dto)
        {
            try
            {
                var (result, voucherNo) = await _service.PostSalaryVoucherAsync(dto);
                if (result != "Success")
                    return BadRequest(new ResponseDto { Success = false, Message = result });
                return Ok(new { Success = true, Message = $"Voucher posted successfully with voucher no. {voucherNo}", VoucherNo = voucherNo });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new ResponseDto { Success = false, Message = ex.Message });
            }
        }

        [HttpGet("history/{branchId}")]
        public async Task<IActionResult> GetHistory(int branchId)
        {
            var result = await _service.GetProcessedSalariesAsync(branchId);
            return Ok(new { Success = true, Items = result });
        }

        [HttpGet("pending-voucher/{branchId}")]
        public async Task<IActionResult> GetPendingVoucher(int branchId)
        {
            var result = await _service.GetPendingVoucherMonthsAsync(branchId);
            return Ok(new { Success = true, Data = result });
        }
    }
}
