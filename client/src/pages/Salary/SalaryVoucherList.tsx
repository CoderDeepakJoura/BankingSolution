import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Swal from "sweetalert2";
import { FileText, ChevronDown, ChevronUp } from "lucide-react";
import { RootState } from "../../redux";
import DashboardLayout from "../../Common/Layout";
import salaryApi, {
  PendingSalaryMonthDTO, SalaryVoucherListResponse,
} from "../../services/salary/salaryApi";
import commonservice from "../../services/common/commonservice";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function SalaryVoucherList() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const workingDate = user.workingdate ? commonservice.parseWorkingDate(user.workingdate) : "";

  const [pending, setPending] = useState<PendingSalaryMonthDTO[]>([]);
  const [history, setHistory] = useState<SalaryVoucherListResponse | null>(null);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState<string | null>(null); // salaryMonth being posted

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pendRes, histRes] = await Promise.all([
        salaryApi.getPendingVoucherMonths(branchId),
        salaryApi.getSalaryVoucherList(branchId),
      ]);
      setPending((pendRes as any).data ?? []);
      setHistory(histRes as any);
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Failed to load salary voucher data.", "error");
    } finally { setLoading(false); }
  };

  useEffect(() => { loadAll(); }, [branchId]);

  const handlePostVoucher = async (month: PendingSalaryMonthDTO) => {
    const confirmed = await Swal.fire({
      title: "Post Salary Voucher?",
      html: `<p>This will create a journal entry in the ledger for <b>${month.salaryMonthDisplay}</b>.</p>
             <p class="text-slate-500 text-sm mt-1"><b>${month.employeeCount}</b> employees · Net Pay: <b>₹${fmt(month.totalNetPay)}</b></p>
             <p class="text-slate-400 text-xs mt-2">Ensure Payroll Settings has the correct Salary Expense and Net Pay accounts configured.</p>`,
      icon: "question", showCancelButton: true,
      confirmButtonText: "Post Voucher", confirmButtonColor: "#6366f1",
    });
    if (!confirmed.isConfirmed) return;
    setPosting(month.salaryMonth);
    try {
      const res = await salaryApi.postSalaryVoucher({
        branchId,
        salaryMonth: month.salaryMonth,
        voucherDate: workingDate,
        sessionId: user.sessionId ?? 0,
      });
      if (!res.success) throw new Error(res.message);
      await Swal.fire("Voucher Posted!", res.message, "success");
      loadAll();
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not post voucher.", "error");
    } finally { setPosting(null); }
  };

  const histRows = history?.rows ?? [];

  return (
    <DashboardLayout enableScroll={true} mainContent={
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50 to-violet-100">
      {/* Header */}
      <div className="w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-6 py-4 flex items-center gap-4 shadow-lg">
        <button onClick={() => navigate(-1)}
          className="p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="p-2 rounded-xl bg-white/20">
          <FileText className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Salary Voucher Posting</h1>
          <p className="text-sm text-white/70">Post accounting journal entries for processed salary months</p>
        </div>
        <div className="ml-auto">
          <button onClick={loadAll} disabled={loading}
            className="px-4 py-2 bg-white text-indigo-700 font-semibold rounded-xl hover:bg-indigo-50 transition-all shadow-md text-sm disabled:opacity-50">
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">

        {/* ── PENDING MONTHS ── */}
        <div>
          <h2 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block"></span>
            Pending Voucher Posting
            {pending.length > 0 && (
              <span className="ml-1 px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-bold">{pending.length}</span>
            )}
          </h2>

          {loading ? (
            <div className="bg-white rounded-2xl shadow-md p-10 text-center text-slate-400">Loading...</div>
          ) : pending.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-md p-10 text-center">
              <p className="text-slate-400 font-medium">No pending salary months.</p>
              <p className="text-xs text-slate-400 mt-1">All processed salaries have been posted to the ledger.</p>
              <button onClick={() => navigate("/salary-creation")}
                className="mt-4 px-5 py-2 bg-orange-100 text-orange-600 font-semibold rounded-xl text-sm hover:bg-orange-200 transition">
                Go to Salary Creation
              </button>
            </div>
          ) : pending.map(month => (
            <div key={month.salaryMonth}
              className="bg-white rounded-2xl shadow-md overflow-hidden mb-4 border border-indigo-100">
              {/* Month header row */}
              <div className="px-5 py-4 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-base font-bold text-slate-800">{month.salaryMonthDisplay}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{month.employeeCount} employee{month.employeeCount !== 1 ? "s" : ""} processed</p>
                </div>
                <div className="flex gap-6 text-sm">
                  <div className="text-center">
                    <p className="text-xs text-green-600 font-semibold uppercase tracking-wide">Gross</p>
                    <p className="font-bold text-green-700">₹{fmt(month.totalGross)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-red-500 font-semibold uppercase tracking-wide">Deductions</p>
                    <p className="font-bold text-red-600">₹{fmt(month.totalDeduction)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wide">Net Pay</p>
                    <p className="font-bold text-indigo-700">₹{fmt(month.totalNetPay)}</p>
                  </div>
                </div>
                <div className="flex gap-2 ml-auto">
                  <button
                    onClick={() => setExpandedMonth(expandedMonth === month.salaryMonth ? null : month.salaryMonth)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-slate-600 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1 transition">
                    {expandedMonth === month.salaryMonth ? <ChevronUp className="w-4 h-4"/> : <ChevronDown className="w-4 h-4"/>}
                    Details
                  </button>
                  <button
                    onClick={() => handlePostVoucher(month)}
                    disabled={posting === month.salaryMonth}
                    className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 shadow-md text-sm transition">
                    {posting === month.salaryMonth ? "Posting..." : "Post Voucher"}
                  </button>
                </div>
              </div>

              {/* Expandable employee list */}
              {expandedMonth === month.salaryMonth && (
                <div className="border-t border-slate-100">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold text-slate-500 text-xs">#</th>
                        <th className="px-4 py-2.5 text-left font-semibold text-slate-500 text-xs">Employee</th>
                        <th className="px-4 py-2.5 text-left font-semibold text-slate-500 text-xs">Designation</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-slate-500 text-xs">Gross</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-slate-500 text-xs">Deduction</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-slate-500 text-xs">Net Pay</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-slate-500 text-xs">ER Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {month.employees.map((emp, i) => (
                        <tr key={emp.empId} className="border-b border-slate-50 hover:bg-indigo-50/30">
                          <td className="px-4 py-2.5 text-slate-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-slate-700">{emp.empName}</p>
                            <p className="text-xs text-slate-400">{emp.empCode}</p>
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 text-xs">{emp.designationName}</td>
                          <td className="px-4 py-2.5 text-right text-green-700 font-semibold text-xs">₹{fmt(emp.totalGross)}</td>
                          <td className="px-4 py-2.5 text-right text-red-600 font-semibold text-xs">₹{fmt(emp.totalDeduction)}</td>
                          <td className="px-4 py-2.5 text-right text-indigo-700 font-bold text-xs">₹{fmt(emp.netPay)}</td>
                          <td className="px-4 py-2.5 text-right text-purple-600 font-semibold text-xs">₹{fmt(emp.totalEmployerCost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── POSTED HISTORY ── */}
        <div>
          <h2 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block"></span>
            Posted Vouchers History
          </h2>
          <div className="bg-white rounded-2xl shadow-md overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-slate-200">
                <tr>
                  {["#", "Voucher No.", "Salary Month", "Process Date", "Employees", "Total Gross (₹)", "Deductions (₹)", "Net Pay (₹)"].map(h => (
                    <th key={h} className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap text-xs">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-10 text-slate-400">Loading...</td></tr>
                ) : histRows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-10 text-slate-400">No posted salary vouchers yet.</td></tr>
                ) : histRows.map(row => (
                  <tr key={row.voucherId} className="border-b border-slate-100 hover:bg-green-50/30 transition-colors">
                    <td className="px-4 py-3 text-slate-400 text-xs">{row.srNo}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-semibold">#{row.voucherId}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{row.salaryMonth}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{row.processDate}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold">{row.employeeCount}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">₹{fmt(row.totalGross)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">₹{fmt(row.totalDeduction)}</td>
                    <td className="px-4 py-3 text-right font-bold text-indigo-700">₹{fmt(row.totalNetPay)}</td>
                  </tr>
                ))}
              </tbody>
              {histRows.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                  <tr>
                    <td colSpan={5} className="px-4 py-3 font-bold text-slate-600 text-right text-xs">Grand Total</td>
                    <td className="px-4 py-3 text-right font-bold text-green-700">₹{fmt(histRows.reduce((s, r) => s + r.totalGross, 0))}</td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">₹{fmt(histRows.reduce((s, r) => s + r.totalDeduction, 0))}</td>
                    <td className="px-4 py-3 text-right font-bold text-indigo-700">₹{fmt(histRows.reduce((s, r) => s + r.totalNetPay, 0))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
    } />
  );
}
