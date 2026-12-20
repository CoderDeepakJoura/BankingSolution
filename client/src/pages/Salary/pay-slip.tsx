import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Swal from "sweetalert2";
import { RootState } from "../../redux";
import salaryApi, { PaySlipDTO, SalaryVoucherDropdown, EmployeeMaster } from "../../services/salary/salaryApi";
import DashboardLayout from "../../Common/Layout";

export default function PaySlipPage() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const printRef = useRef<HTMLDivElement>(null);

  const [employees, setEmployees] = useState<EmployeeMaster[]>([]);
  const [months, setMonths] = useState<SalaryVoucherDropdown[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [paySlip, setPaySlip] = useState<PaySlipDTO | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    salaryApi.getEmployeeDropdown(branchId).then(r => setEmployees(r.items ?? []));
    salaryApi.getSalaryVouchers(branchId, "").then(r => setMonths((r as any).items ?? [])).catch(() => {});
  }, [branchId]);

  const handleFetch = async () => {
    if (!selectedEmpId) { Swal.fire("Required", "Please select an employee.", "warning"); return; }
    if (!selectedMonth) { Swal.fire("Required", "Please select a salary month.", "warning"); return; }
    setLoading(true);
    try {
      const res = await salaryApi.getPaySlip({ branchId, empId: selectedEmpId, salaryVoucherId: 0, salaryMonth: selectedMonth });
      if (!(res as any).data?.branchName && !(res as any).branchName) throw new Error("Failed to generate pay slip.");
      setPaySlip(((res as any).data ?? res) as unknown as PaySlipDTO);
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not generate pay slip.", "error");
    } finally { setLoading(false); }
  };

  const handlePrint = () => {
    if (!printRef.current) return;
    const content = printRef.current.innerHTML;
    const printWindow = window.open("", "_blank", "width=800,height=600");
    if (!printWindow) return;
    printWindow.document.write(`<!DOCTYPE html><html><head><title>Pay Slip</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; font-size: 12px; color: #000; padding: 20px; }
        .ps-wrapper { width: 100%; max-width: 740px; margin: 0 auto; }
        .ps-header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 10px; }
        .ps-header h1 { font-size: 16px; font-weight: bold; }
        .ps-header p { font-size: 11px; color: #333; }
        .ps-title { background: #1e3a5f; color: white; text-align: center; padding: 6px; font-size: 13px; font-weight: bold; margin-bottom: 8px; }
        .ps-info { display: flex; gap: 20px; margin-bottom: 10px; }
        .ps-info-col { flex: 1; }
        .ps-info-row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px dotted #ccc; font-size: 11px; }
        .ps-info-row span:first-child { color: #555; }
        .ps-info-row span:last-child { font-weight: 600; }
        .ps-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        .ps-table th { background: #1e3a5f; color: white; padding: 5px 8px; text-align: left; font-size: 11px; }
        .ps-table td { padding: 4px 8px; font-size: 11px; border-bottom: 1px solid #eee; }
        .ps-table tr:nth-child(even) td { background: #f9f9f9; }
        .ps-total-row td { font-weight: bold; border-top: 2px solid #000; }
        .ps-net { background: #1e3a5f; color: white; padding: 10px; display: flex; justify-content: space-between; align-items: center; margin-top: 8px; }
        .ps-net-label { font-size: 12px; }
        .ps-net-amount { font-size: 18px; font-weight: bold; }
        .ps-words { background: #fff3cd; border: 1px solid #ffc107; padding: 6px 10px; font-size: 11px; margin-top: 4px; }
        .ps-er { background: #f3f4f6; border: 1px solid #d1d5db; padding: 8px; margin-top: 8px; font-size: 10px; color: #555; }
        .ps-sign { display: flex; justify-content: space-between; margin-top: 30px; padding-top: 10px; border-top: 1px solid #ccc; font-size: 11px; }
        @media print { body { padding: 10px; } }
      </style></head><body><div class="ps-wrapper">${content}</div></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 300);
  };

  const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <DashboardLayout enableScroll mainContent={
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100">
      {/* Header */}
      <div className="w-full bg-gradient-to-r from-blue-700 via-indigo-600 to-violet-600 px-6 py-4 flex items-center gap-4 shadow-lg">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
        </button>
        <div className="p-2 rounded-xl bg-white/20">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
          </svg>
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Employee Pay Slip</h1>
          <p className="text-sm text-white/70">Generate and print salary slip</p>
        </div>
        {paySlip && (
          <div className="ml-auto">
            <button onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-white text-blue-700 font-semibold rounded-xl hover:bg-blue-50 shadow-md text-sm transition-all">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/>
              </svg>
              Print Pay Slip
            </button>
          </div>
        )}
      </div>

      <div className="p-6 space-y-6">
        {/* Selection */}
        <div className="bg-white rounded-2xl shadow-md p-5">
          <h2 className="text-base font-bold text-slate-700 mb-4">Select Employee & Salary Month</h2>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-sm font-semibold text-slate-600 mb-1">Employee <span className="text-red-500">*</span></label>
              <select value={selectedEmpId} onChange={e => { setSelectedEmpId(parseInt(e.target.value)); setPaySlip(null); }}
                className="w-full px-3 py-2 border-2 border-slate-200 rounded-xl outline-none focus:border-blue-400 cursor-pointer text-sm bg-white">
                <option value={0}>-- Select Employee --</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.code} — {e.firstName} {e.lastName ?? ""}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[220px]">
              <label className="block text-sm font-semibold text-slate-600 mb-1">Salary Month <span className="text-red-500">*</span></label>
              <select value={selectedMonth} onChange={e => { setSelectedMonth(e.target.value); setPaySlip(null); }}
                className="w-full px-3 py-2 border-2 border-slate-200 rounded-xl outline-none focus:border-blue-400 cursor-pointer text-sm bg-white">
                <option value="">-- Select Salary Month --</option>
                {months.map(v => <option key={v.salaryMonth} value={v.salaryMonth}>{v.label}</option>)}
              </select>
            </div>
            <button onClick={handleFetch} disabled={loading}
              className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 shadow-md text-sm">
              {loading ? "Generating..." : "Generate Pay Slip"}
            </button>
          </div>
        </div>

        {/* Pay Slip Preview */}
        {paySlip && (
          <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
            <div ref={printRef} className="p-8 max-w-3xl mx-auto">
              {/* Header */}
              <div className="ps-header text-center border-b-2 border-gray-800 pb-3 mb-3">
                <h1 className="text-lg font-bold text-gray-900">{paySlip.branchName}</h1>
                <p className="text-sm text-gray-600">{paySlip.branchAddress}</p>
              </div>

              <div className="ps-title bg-blue-900 text-white text-center py-2 font-bold text-sm mb-4 rounded">
                SALARY SLIP — {paySlip.salaryMonth}
              </div>

              {/* Employee Info */}
              <div className="ps-info grid grid-cols-2 gap-6 mb-5 text-sm">
                <div className="space-y-1.5">
                  {[
                    ["Employee Name", paySlip.empName],
                    ["Employee Code", paySlip.empCode],
                    ["Designation", paySlip.designation],
                    ["PF Account No.", paySlip.pfAccountNo || "—"],
                  ].map(([k, v]) => (
                    <div key={k} className="ps-info-row flex justify-between border-b border-dashed border-gray-200 py-1">
                      <span className="text-gray-500">{k}</span>
                      <span className="font-semibold text-gray-800">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {[
                    ["Salary Month", paySlip.salaryMonth],
                    ["Days in Month", String(paySlip.daysInMonth)],
                    ["Working Days", String(paySlip.workingDays)],
                    ["LWP Days", String(paySlip.lwpDays)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-dashed border-gray-200 py-1">
                      <span className="text-gray-500">{k}</span>
                      <span className={`font-semibold ${k === "LWP Days" && parseInt(v) > 0 ? "text-red-600" : "text-gray-800"}`}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Earnings & Deductions side-by-side */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Earnings */}
                <div>
                  <table className="ps-table w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-blue-900 text-white">
                        <th className="px-3 py-2 text-left text-xs">Earnings</th>
                        <th className="px-3 py-2 text-right text-xs">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paySlip.earnings.map(e => (
                        <tr key={e.compId} className="border-b border-gray-100">
                          <td className="px-3 py-1.5 text-gray-700">{e.name}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-gray-800">{fmt(e.amount)}</td>
                        </tr>
                      ))}
                      <tr className="bg-green-50 border-t-2 border-green-300">
                        <td className="px-3 py-2 font-bold text-green-800">Total Earnings</td>
                        <td className="px-3 py-2 text-right font-bold text-green-800 font-mono">{fmt(paySlip.totalEarnings)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Deductions */}
                <div>
                  <table className="ps-table w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-blue-900 text-white">
                        <th className="px-3 py-2 text-left text-xs">Deductions</th>
                        <th className="px-3 py-2 text-right text-xs">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paySlip.deductions.length === 0 ? (
                        <tr><td colSpan={2} className="px-3 py-4 text-center text-gray-400 text-xs">No deductions</td></tr>
                      ) : paySlip.deductions.map(d => (
                        <tr key={d.compId} className="border-b border-gray-100">
                          <td className="px-3 py-1.5 text-gray-700">{d.name}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-gray-800">{fmt(d.amount)}</td>
                        </tr>
                      ))}
                      <tr className="bg-red-50 border-t-2 border-red-300">
                        <td className="px-3 py-2 font-bold text-red-700">Total Deductions</td>
                        <td className="px-3 py-2 text-right font-bold text-red-700 font-mono">{fmt(paySlip.totalDeductions)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Net Pay */}
              <div className="bg-blue-900 text-white px-5 py-3 flex justify-between items-center rounded-lg mb-3">
                <span className="text-sm font-semibold">Net Pay</span>
                <span className="text-2xl font-bold font-mono">₹{fmt(paySlip.netPay)}</span>
              </div>

              {/* Amount in words */}
              <div className="bg-yellow-50 border border-yellow-300 px-4 py-2 rounded mb-4 text-sm">
                <span className="font-semibold text-gray-700">Amount in Words: </span>
                <span className="text-gray-800">{paySlip.netPayInWords}</span>
              </div>

              {/* Employer Contributions */}
              {paySlip.employerContributions && paySlip.employerContributions.length > 0 && (
                <div className="bg-gray-50 border border-gray-200 rounded p-3 mb-4 text-xs text-gray-600">
                  <p className="font-semibold mb-2 text-gray-700">Employer Contributions (not part of CTC above, shown for reference):</p>
                  <div className="flex flex-wrap gap-4">
                    {paySlip.employerContributions.map(c => (
                      <div key={c.compId} className="flex gap-1">
                        <span>{c.name}:</span>
                        <span className="font-semibold">₹{fmt(c.amount)}</span>
                      </div>
                    ))}
                    <div className="flex gap-1 font-semibold text-gray-700">
                      <span>Total ER Cost:</span>
                      <span>₹{fmt(paySlip.totalEmployerCost)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Signatures */}
              <div className="ps-sign flex justify-between mt-10 pt-4 border-t border-gray-300 text-sm text-gray-600">
                <div className="text-center">
                  <div className="w-32 border-b border-gray-400 mb-1"></div>
                  <p>Employee Signature</p>
                </div>
                <div className="text-center">
                  <div className="w-32 border-b border-gray-400 mb-1"></div>
                  <p>Authorised Signatory</p>
                </div>
              </div>
              <p className="text-xs text-gray-400 text-center mt-3">This is a system-generated pay slip and does not require a physical signature.</p>
            </div>
          </div>
        )}

        {!paySlip && !loading && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <svg className="w-16 h-16 mb-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <p className="text-lg font-semibold">Select an employee and salary month to generate pay slip</p>
          </div>
        )}
      </div>
    </div>
    } />
  );
}
