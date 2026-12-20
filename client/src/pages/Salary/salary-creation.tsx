import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Swal from "sweetalert2";
import Select from "react-select";
import { RootState } from "../../redux";
import salaryApi, {
  EmployeeMaster, SalaryComponentLine, SalaryCreationData,
  BulkSalaryPreviewRow, BulkSalaryPreviewResponse,
} from "../../services/salary/salaryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionMonthOptions } from "../../utils/sessionUtils";
import DashboardLayout from "../../Common/Layout";

interface MonthOpt { value: string; label: string }

interface ComponentRow extends SalaryComponentLine {
  editedAmount: number;
  active: boolean;
}

type TabId = "single" | "bulk";

export default function SalaryCreation() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;

  const workingDate = user.workingdate ? commonservice.parseWorkingDate(user.workingdate) : "";
  const sessionMonthOpts = getSessionMonthOptions(user.sessionInfo, workingDate);

  const [tab, setTab] = useState<TabId>("single");

  // Single employee state
  const [employees, setEmployees] = useState<EmployeeMaster[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<number>(0);
  const [selectedMonth, setSelectedMonth] = useState<MonthOpt | null>(null);
  const [postedMonths, setPostedMonths] = useState<string[]>([]);
  const [salaryData, setSalaryData] = useState<SalaryCreationData | null>(null);
  const [rows, setRows] = useState<ComponentRow[]>([]);
  const [erRows, setErRows] = useState<ComponentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fetched, setFetched] = useState(false);

  // Bulk state
  const [bulkMonth, setBulkMonth] = useState<MonthOpt | null>(null);
  const [bulkPreview, setBulkPreview] = useState<BulkSalaryPreviewResponse | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const availableMonthOpts = sessionMonthOpts.filter(o => !postedMonths.includes(o.value));

  const refreshPostedMonths = () =>
    salaryApi.getPostedSalaryMonths(branchId).then(r => setPostedMonths((r as any).months ?? [])).catch(() => {});

  useEffect(() => {
    salaryApi.getEmployeeDropdown(branchId).then(r => setEmployees(r.items ?? []));
    refreshPostedMonths();
  }, [branchId]);

  const numericWithDecimal = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!/[0-9.]/.test(e.key) && !["ArrowLeft", "ArrowRight", "Delete", "Backspace", "Tab"].includes(e.key) && !e.ctrlKey && !e.metaKey)
      e.preventDefault();
  };

  const deriveDates = (monthOpt: MonthOpt) => {
    const monthStr = monthOpt.value.slice(0, 7);
    const [yr, mo] = monthStr.split("-").map(Number);
    const dateFrom = monthOpt.value;
    const lastDay = new Date(yr, mo, 0).getDate();
    const dateTo = `${monthStr}-${String(lastDay).padStart(2, "0")}`;
    return { dateFrom, dateTo, salaryDate: dateTo };
  };

  const handleFetch = async () => {
    if (!selectedEmpId) { Swal.fire("Required", "Please select an employee.", "warning"); return; }
    if (!selectedMonth) { Swal.fire("Required", "Please select a salary month.", "warning"); return; }

    const { dateFrom, dateTo, salaryDate } = deriveDates(selectedMonth);
    setLoading(true);
    try {
      const res = await salaryApi.fetchEmployeeSalary({ branchId, empId: selectedEmpId, salaryDate, dateFrom, dateTo });
      if (!res.success || !res.data) throw new Error("Failed to fetch salary data.");
      setSalaryData(res.data);
      setRows(res.data.components.map(c => ({ ...c, editedAmount: c.amount, active: c.isActive === 1 })));
      setErRows((res.data.employerContributions ?? []).map(c => ({ ...c, editedAmount: c.amount, active: true })));
      setFetched(true);
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not fetch salary data.", "error");
    } finally { setLoading(false); }
  };

  const handleAmountChange = (idx: number, val: string) => {
    const n = parseFloat(val) || 0;
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, editedAmount: n } : r));
  };

  const handleActiveToggle = (idx: number) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, active: !r.active, editedAmount: !r.active ? r.amount : 0 } : r));
  };

  const earnings = rows.filter(r => r.active && r.isDeduction !== 1 && !r.isEmployerContribution);
  const deductions = rows.filter(r => r.active && r.isDeduction === 1 && !r.isEmployerContribution);
  const totalGross = earnings.reduce((s, r) => s + r.editedAmount, 0);
  const totalDeduction = deductions.reduce((s, r) => s + r.editedAmount, 0);
  const netPay = totalGross - totalDeduction;
  const totalErCost = erRows.reduce((s, r) => s + r.editedAmount, 0);

  const handleSave = async () => {
    if (!salaryData || !selectedEmpId) return;
    setSaving(true);
    try {
      const allActiveRows = rows.filter(r => r.active);
      const res = await salaryApi.saveMonthlySalary({
        branchId,
        sessionId: user.sessionId ?? 0,
        processedBy: 0,
        salaryMonth: selectedMonth!.value,
        employees: [{
          empId: selectedEmpId,
          totalGross, totalDeduction, netPay,
          totalEmployerCost: totalErCost,
          components: [
            ...allActiveRows.map(r => ({ compId: r.componentId, amount: r.editedAmount, isDeduction: r.isDeduction, isEmployerContribution: 0 })),
            ...erRows.map(r => ({ compId: r.componentId, amount: r.editedAmount, isDeduction: 0, isEmployerContribution: 1 })),
          ],
        }],
      });
      if (!res.success) throw new Error(res.message);
      await Swal.fire("Saved", res.message, "success");
      setFetched(false); setSalaryData(null); setRows([]); setErRows([]);
      setSelectedEmpId(0); setSelectedMonth(null);
      refreshPostedMonths();
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not save salary.", "error");
    } finally { setSaving(false); }
  };

  // Bulk handlers
  const handleBulkPreview = async () => {
    if (!bulkMonth) { Swal.fire("Required", "Please select a salary month.", "warning"); return; }
    setBulkLoading(true);
    try {
      // bulkMonth.value is "YYYY-MM-DD" (first day of month) — send as salaryMonth
      const res = await salaryApi.getBulkSalaryPreview({ branchId, salaryMonth: bulkMonth.value });
      if (!res.success) throw new Error("Failed to fetch bulk preview.");
      setBulkPreview(res);
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not load bulk preview.", "error");
    } finally { setBulkLoading(false); }
  };

  const handleBulkSave = async () => {
    if (!bulkPreview || !bulkMonth) return;
    const confirmed = await Swal.fire({
      title: "Save Salary Records?",
      html: `<p>This will save salary records for <b>${bulkPreview.rows?.length ?? 0} employees</b> for <b>${bulkMonth.label}</b>.</p><p class="text-slate-500 text-sm mt-1">You will post the accounting voucher in the next step.</p>`,
      icon: "question", showCancelButton: true,
      confirmButtonText: "Save Records", confirmButtonColor: "#f97316",
    });
    if (!confirmed.isConfirmed) return;
    setBulkSaving(true);
    try {
      const res = await salaryApi.saveMonthlySalary({
        branchId,
        sessionId: user.sessionId ?? 0,
        processedBy: 0,
        salaryMonth: bulkMonth.value,
        employees: (bulkPreview.rows ?? []).map(row => ({
          empId: row.empId,
          totalGross: row.totalGross,
          totalDeduction: row.totalDeduction,
          netPay: row.netPay,
          totalEmployerCost: row.totalEmployerCost,
          components: [
            ...row.components.map(c => ({ compId: c.componentId, amount: c.amount, isDeduction: c.isDeduction, isEmployerContribution: 0 })),
            ...(row.employerContributions ?? []).map(c => ({ compId: c.componentId, amount: c.amount, isDeduction: 0, isEmployerContribution: 1 })),
          ],
        })),
      });
      if (!res.success) throw new Error(res.message);
      setBulkPreview(null);
      setBulkMonth(null);
      refreshPostedMonths();
      const goVoucher = await Swal.fire({
        title: "Salaries Saved!",
        html: `<p>${res.message}</p><p class="text-slate-500 text-sm mt-2">Go to <b>Salary Voucher</b> screen to post the accounting entries.</p>`,
        icon: "success", showCancelButton: true,
        confirmButtonText: "Go to Salary Voucher", cancelButtonText: "Stay Here",
        confirmButtonColor: "#6366f1",
      });
      if (goVoucher.isConfirmed) navigate("/salary-voucher");
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Could not save salaries.", "error");
    } finally { setBulkSaving(false); }
  };

  const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const ComponentTable = ({ title, comps, colorClass, isEr = false }: {
    title: string; comps: ComponentRow[]; colorClass: string; isEr?: boolean;
  }) => (
    <div className="rounded-xl overflow-hidden border border-slate-200">
      <div className={`px-4 py-2.5 font-semibold text-sm ${colorClass}`}>{title}</div>
      <table className="w-full text-sm">
        <thead className="bg-slate-50 border-b border-slate-200">
          <tr>
            <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Component</th>
            <th className="px-4 py-2.5 text-center font-semibold text-slate-600 w-20">Formula</th>
            {!isEr && <th className="px-4 py-2.5 text-center font-semibold text-slate-600 w-16">Active</th>}
            <th className="px-4 py-2.5 text-right font-semibold text-slate-600 w-36">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {comps.length === 0 ? (
            <tr><td colSpan={isEr ? 3 : 4} className="text-center py-4 text-slate-400 text-xs">None</td></tr>
          ) : comps.map((row, i) => {
            const baseIdx = rows.indexOf(row);
            return (
              <tr key={row.componentId} className={`border-b border-slate-100 ${row.active ? "" : "opacity-50 bg-slate-50"}`}>
                <td className="px-4 py-2.5">
                  <span className="font-medium text-slate-700">{row.name}</span>
                  {row.alias && <span className="ml-2 text-xs text-slate-400">{row.alias}</span>}
                </td>
                <td className="px-4 py-2.5 text-center">
                  {row.isAutoCalculated ? (
                    <span className="px-1.5 py-0.5 bg-violet-100 text-violet-700 rounded text-xs font-semibold">Auto</span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-xs">Fixed</span>
                  )}
                </td>
                {!isEr && (
                  <td className="px-4 py-2.5 text-center">
                    <button onClick={() => handleActiveToggle(baseIdx)}
                      className={`w-9 h-5 rounded-full transition-all ${row.active ? "bg-orange-400" : "bg-slate-300"} relative`}>
                      <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${row.active ? "left-4" : "left-0.5"}`}/>
                    </button>
                  </td>
                )}
                <td className="px-4 py-2.5">
                  <input
                    type="text" inputMode="numeric" maxLength={12}
                    value={row.editedAmount}
                    onKeyDown={numericWithDecimal}
                    onChange={e => !isEr && row.isEditable && handleAmountChange(baseIdx, e.target.value)}
                    disabled={isEr || !row.active || !row.isEditable}
                    className={`w-full px-3 py-1 border-2 rounded-lg outline-none text-right text-sm
                      ${isEr || !row.isEditable ? "bg-slate-100 cursor-not-allowed border-slate-100" : "border-slate-200 focus:border-orange-400"}
                      ${!row.active ? "cursor-not-allowed" : ""}`}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <DashboardLayout enableScroll={true} mainContent={
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-100 via-amber-50 to-orange-100">
      {/* Header */}
      <div className="w-full bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 px-6 py-4 flex items-center gap-4 shadow-lg">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
        </button>
        <div className="p-2 rounded-xl bg-white/20">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>
          </svg>
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Employee Salary Creation</h1>
          <p className="text-sm text-white/80">Process monthly salary with formula-driven components</p>
        </div>
        {/* Tabs in header */}
        <div className="ml-auto flex gap-2">
          {(["single", "bulk"] as TabId[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-white text-orange-600 shadow" : "bg-white/20 text-white hover:bg-white/30"}`}>
              {t === "single" ? "Single Employee" : "Bulk Processing"}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── SINGLE EMPLOYEE TAB ── */}
        {tab === "single" && (
          <>
            <div className="bg-white rounded-2xl shadow-md p-5">
              <h2 className="text-base font-bold text-slate-700 mb-4">Select Employee & Month</h2>
              <div className="flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-sm font-semibold text-slate-600 mb-1">Employee <span className="text-red-500">*</span></label>
                  <select value={selectedEmpId}
                    onChange={e => { setSelectedEmpId(parseInt(e.target.value)); setFetched(false); setSalaryData(null); setRows([]); setErRows([]); }}
                    className="w-full px-3 py-2 border-2 border-slate-200 rounded-xl outline-none focus:border-orange-400 cursor-pointer text-sm bg-white">
                    <option value={0}>-- Select Employee --</option>
                    {employees.map(e => <option key={e.id} value={e.id}>{e.code} — {e.firstName} {e.lastName ?? ""}</option>)}
                  </select>
                </div>
                <div className="min-w-[210px]">
                  <label className="block text-sm font-semibold text-slate-600 mb-1">Salary Month <span className="text-red-500">*</span></label>
                  <Select options={availableMonthOpts} value={selectedMonth}
                    onChange={opt => { setSelectedMonth(opt as MonthOpt | null); setFetched(false); setSalaryData(null); setRows([]); setErRows([]); }}
                    placeholder="Select month..." isClearable
                    styles={{ control: (b: any) => ({ ...b, borderRadius: "0.75rem", borderColor: "#e2e8f0", borderWidth: "2px", minHeight: "38px", fontSize: "0.875rem", cursor: "pointer" }) }}/>
                  {availableMonthOpts.length === 0 && <p className="text-xs text-slate-400 mt-1">All session months already posted.</p>}
                </div>
                <button onClick={handleFetch} disabled={loading}
                  className="px-6 py-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 shadow-md text-sm">
                  {loading ? "Fetching..." : "Fetch Salary"}
                </button>
              </div>
            </div>

            {fetched && salaryData && (
              <>
                {/* Employee Info + Attendance */}
                <div className="bg-white rounded-2xl shadow-md p-5">
                  <div className="flex flex-wrap gap-6">
                    <div>
                      <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Employee</p>
                      <p className="text-base font-bold text-slate-800 mt-0.5">{salaryData.employeeName}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Designation</p>
                      <p className="text-base font-semibold text-slate-700 mt-0.5">{salaryData.designationName || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Salary Month</p>
                      <p className="text-base font-semibold text-slate-700 mt-0.5">{selectedMonth?.label ?? ""}</p>
                    </div>
                    <div className="border-l border-slate-200 pl-6 flex gap-5">
                      {[
                        { label: "Total Days", val: salaryData.daysInMonth, color: "text-slate-700" },
                        { label: "Working Days", val: salaryData.workingDays ?? salaryData.daysInMonth, color: "text-green-600" },
                        { label: "LWP", val: salaryData.lwpDays ?? 0, color: "text-red-500" },
                        { label: "EL", val: salaryData.elDays ?? 0, color: "text-blue-600" },
                        { label: "CL", val: salaryData.clDays ?? 0, color: "text-indigo-600" },
                        { label: "ML/SL", val: salaryData.mlslDays ?? 0, color: "text-purple-600" },
                      ].map(({ label, val, color }) => (
                        <div key={label} className="text-center">
                          <p className="text-xs text-slate-500 font-semibold uppercase">{label}</p>
                          <p className={`text-lg font-bold mt-0.5 ${color}`}>{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Earnings */}
                <ComponentTable
                  title="Earnings"
                  comps={rows.filter(r => r.isDeduction !== 1)}
                  colorClass="bg-green-50 text-green-800"
                />

                {/* Deductions */}
                <ComponentTable
                  title="Deductions"
                  comps={rows.filter(r => r.isDeduction === 1)}
                  colorClass="bg-red-50 text-red-800"
                />

                {/* Employer Contributions */}
                {erRows.length > 0 && (
                  <ComponentTable
                    title="Employer Contributions (not deducted from employee)"
                    comps={erRows}
                    colorClass="bg-orange-50 text-orange-800"
                    isEr
                  />
                )}

                {/* Summary */}
                <div className="bg-white rounded-2xl shadow-md p-5">
                  <h2 className="text-base font-bold text-slate-700 mb-4">Salary Summary</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                      <p className="text-xs font-semibold text-green-600 uppercase tracking-wide">Total Gross</p>
                      <p className="text-xl font-bold text-green-700 mt-1">₹{fmt(totalGross)}</p>
                    </div>
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
                      <p className="text-xs font-semibold text-red-600 uppercase tracking-wide">Total Deduction</p>
                      <p className="text-xl font-bold text-red-600 mt-1">₹{fmt(totalDeduction)}</p>
                    </div>
                    <div className="bg-orange-50 border-2 border-orange-300 rounded-xl p-4 text-center">
                      <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide">Net Pay</p>
                      <p className="text-xl font-bold text-orange-700 mt-1">₹{fmt(netPay)}</p>
                    </div>
                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 text-center">
                      <p className="text-xs font-semibold text-purple-600 uppercase tracking-wide">Total ER Cost</p>
                      <p className="text-xl font-bold text-purple-700 mt-1">₹{fmt(netPay + totalErCost)}</p>
                      <p className="text-xs text-purple-400 mt-0.5">Net + Employer</p>
                    </div>
                  </div>
                  <div className="mt-5 flex justify-end">
                    <button onClick={handleSave} disabled={saving || rows.length === 0}
                      className="px-8 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold rounded-xl hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 shadow-lg text-sm">
                      {saving ? "Saving..." : "Save Salary"}
                    </button>
                  </div>
                </div>
              </>
            )}

            {!fetched && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <svg className="w-16 h-16 mb-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
                <p className="text-lg font-semibold">Select an employee and month, then click Fetch Salary</p>
              </div>
            )}
          </>
        )}

        {/* ── BULK PROCESSING TAB ── */}
        {tab === "bulk" && (
          <>
            <div className="bg-white rounded-2xl shadow-md p-5">
              <h2 className="text-base font-bold text-slate-700 mb-4">Bulk Salary Processing</h2>
              <p className="text-sm text-slate-500 mb-4">Process salary for all active employees in one step. The formula engine runs for each employee automatically.</p>
              <div className="flex flex-wrap gap-4 items-end">
                <div className="min-w-[210px]">
                  <label className="block text-sm font-semibold text-slate-600 mb-1">Salary Month <span className="text-red-500">*</span></label>
                  <Select options={availableMonthOpts} value={bulkMonth}
                    onChange={opt => { setBulkMonth(opt as MonthOpt | null); setBulkPreview(null); }}
                    placeholder="Select month..." isClearable
                    styles={{ control: (b: any) => ({ ...b, borderRadius: "0.75rem", borderColor: "#e2e8f0", borderWidth: "2px", minHeight: "38px", fontSize: "0.875rem", cursor: "pointer" }) }}/>
                </div>
                <button onClick={handleBulkPreview} disabled={bulkLoading}
                  className="px-6 py-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 shadow-md text-sm">
                  {bulkLoading ? "Loading..." : "Preview All Employees"}
                </button>
              </div>
            </div>

            {bulkPreview && (
              <>
                <div className="bg-white rounded-2xl shadow-md overflow-hidden">
                  <div className="px-5 py-4 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-700">Bulk Preview — {bulkPreview.salaryMonth}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{bulkPreview.rows?.length ?? 0} employees</p>
                    </div>
                    <div className="flex gap-4 text-sm text-right">
                      <div><p className="text-xs text-green-600 font-semibold">Total Gross</p><p className="font-bold text-green-700">₹{fmt(bulkPreview.totalGross)}</p></div>
                      <div><p className="text-xs text-red-600 font-semibold">Deductions</p><p className="font-bold text-red-600">₹{fmt(bulkPreview.totalDeduction)}</p></div>
                      <div><p className="text-xs text-orange-600 font-semibold">Net Pay</p><p className="font-bold text-orange-700">₹{fmt(bulkPreview.totalNetPay)}</p></div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-slate-600">#</th>
                          <th className="px-4 py-3 text-left font-semibold text-slate-600">Employee</th>
                          <th className="px-4 py-3 text-left font-semibold text-slate-600">Designation</th>
                          <th className="px-4 py-3 text-center font-semibold text-slate-600">Work Days</th>
                          <th className="px-4 py-3 text-center font-semibold text-slate-600">LWP</th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-600">Gross</th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-600">Deduction</th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-600">Net Pay</th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-600">ER Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkPreview.rows.map((row, i) => (
                          <tr key={row.empId} className="border-b border-slate-100 hover:bg-amber-50/40">
                            <td className="px-4 py-3 text-slate-400">{i + 1}</td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-700">{row.employeeName}</p>
                              <p className="text-xs text-slate-400">{row.empCode}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-500 text-xs">{row.designationName}</td>
                            <td className="px-4 py-3 text-center text-green-600 font-semibold">{row.workingDays}</td>
                            <td className="px-4 py-3 text-center text-red-500 font-semibold">{row.lwpDays}</td>
                            <td className="px-4 py-3 text-right text-green-700 font-semibold">₹{fmt(row.totalGross)}</td>
                            <td className="px-4 py-3 text-right text-red-600 font-semibold">₹{fmt(row.totalDeduction)}</td>
                            <td className="px-4 py-3 text-right text-orange-700 font-bold">₹{fmt(row.netPay)}</td>
                            <td className="px-4 py-3 text-right text-purple-600 font-semibold">₹{fmt(row.totalEmployerCost)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="px-5 py-4 border-t border-slate-100 bg-orange-50/40 flex items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Review the amounts above, then save salary records. After saving, go to <span className="font-semibold text-indigo-600">Salary Voucher</span> screen to post the accounting entries.
                    </p>
                    <button onClick={handleBulkSave} disabled={bulkSaving}
                      className="shrink-0 px-8 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold rounded-xl hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 shadow-lg text-sm">
                      {bulkSaving ? "Saving..." : `Save Salary Records (${bulkPreview.rows?.length ?? 0} Employees)`}
                    </button>
                  </div>
                </div>
              </>
            )}

            {!bulkPreview && !bulkLoading && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <svg className="w-16 h-16 mb-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
                <p className="text-lg font-semibold">Select a month and click "Preview All Employees"</p>
                <p className="text-sm mt-1">The formula engine will auto-calculate PF, ESIC, PT and LWP deductions</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
    } />
  );
}
