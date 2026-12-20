import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Swal from "sweetalert2";
import Select from "react-select";
import { Trash2, AlertTriangle, Calendar, FileText } from "lucide-react";
import { RootState } from "../../redux";
import DashboardLayout from "../../Common/Layout";
import salaryApi, { SalaryVoucherDropdown } from "../../services/salary/salaryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionMonthOptions } from "../../utils/sessionUtils";

interface MonthOpt { value: string; label: string }
interface VnoOpt  { value: number; label: string }

const selectStyles = {
  control: (b: any, s: any) => ({
    ...b,
    borderRadius: "0.5rem",
    borderColor: s.isFocused ? "#ef4444" : "#e2e8f0",
    boxShadow: s.isFocused ? "0 0 0 3px rgba(239,68,68,0.15)" : "none",
    minHeight: "42px",
    fontSize: "0.875rem",
    cursor: "pointer",
    "&:hover": { borderColor: "#fca5a5" },
  }),
  option: (b: any, s: any) => ({
    ...b,
    fontSize: "0.875rem",
    padding: "10px 14px",
    backgroundColor: s.isSelected ? "#ef4444" : s.isFocused ? "#fef2f2" : "white",
    color: s.isSelected ? "white" : "#374151",
    cursor: "pointer",
  }),
  menu: (b: any) => ({ ...b, borderRadius: "0.5rem", overflow: "hidden", boxShadow: "0 4px 20px rgba(0,0,0,0.12)", zIndex: 9999 }),
  menuList: (b: any) => ({ ...b, padding: "4px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

export default function DeleteSalary() {
  const navigate  = useNavigate();
  const user      = useSelector((s: RootState) => s.user);
  const branchId  = user.branchid;

  const workingDate = commonservice.parseWorkingDate(user.workingdate);
  const MONTH_OPTS  = getSessionMonthOptions(user.sessionInfo, workingDate);

  const [month,    setMonth]    = useState<MonthOpt | null>(null);
  const [vouchers, setVouchers] = useState<SalaryVoucherDropdown[]>([]);
  const [selected, setSelected] = useState<VnoOpt | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!month) { setVouchers([]); setSelected(null); return; }
    salaryApi.getSalaryVouchers(branchId, month.value)
      .then(r => { setVouchers((r as any).items ?? []); setSelected(null); })
      .catch(() => { setVouchers([]); setSelected(null); });
  }, [branchId, month]);

  const vnoOpts: VnoOpt[] = vouchers.map(v => ({ value: v.id, label: `Voucher #${v.id} — ${v.label}` }));

  const handleDelete = async () => {
    if (!selected) { Swal.fire("Select Voucher", "Please select a salary voucher to delete.", "warning"); return; }
    const confirm = await Swal.fire({
      title: "Delete Salary Voucher?",
      html: `<p>This will permanently delete <b>Voucher #${selected.value}</b> and all employee salary details within it.</p><p class="text-red-600 mt-2 font-semibold">This action cannot be undone.</p>`,
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Yes, Delete", confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;

    setDeleting(true);
    try {
      const res = await salaryApi.deleteSalaryVoucher({ branchId, salaryVoucherId: selected.value });
      if (!res.success) throw new Error(res.message);
      Swal.fire("Deleted", res.message, "success");
      setSelected(null);
      if (month) {
        const r = await salaryApi.getSalaryVouchers(branchId, month.value);
        setVouchers((r as any).items ?? []);
      }
    } catch (err: any) {
      Swal.fire("Error", err.message ?? "Delete failed.", "error");
    } finally { setDeleting(false); }
  };

  const step = !month ? 1 : !selected ? 2 : 3;

  return (
    <DashboardLayout enableScroll mainContent={
    <div className="w-full min-h-screen bg-slate-50">

      {/* Header */}
      <div className="w-full bg-gradient-to-r from-red-700 via-red-600 to-rose-600 px-6 py-5 flex items-center gap-4 shadow-md">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
          </svg>
        </button>
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
          <Trash2 className="w-5 h-5 text-white"/>
        </div>
        <div>
          <h1 className="text-lg font-bold text-white leading-tight">Delete Salary Voucher</h1>
          <p className="text-xs text-red-200/80">Remove a processed monthly salary entry</p>
        </div>
      </div>

      <div className="p-6 flex gap-6">

        {/* Left — Form */}
        <div className="flex-1 space-y-5">

          {/* Step indicators */}
          <div className="flex items-center gap-3">
            {[
              { n: 1, label: "Select Month" },
              { n: 2, label: "Select Voucher" },
              { n: 3, label: "Confirm Delete" },
            ].map((s, i) => (
              <React.Fragment key={s.n}>
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step > s.n ? "bg-red-600 text-white" :
                    step === s.n ? "bg-red-100 text-red-700 border-2 border-red-400" :
                    "bg-slate-100 text-slate-400"
                  }`}>{step > s.n ? "✓" : s.n}</div>
                  <span className={`text-xs font-medium hidden sm:block ${step >= s.n ? "text-slate-700" : "text-slate-400"}`}>{s.label}</span>
                </div>
                {i < 2 && <div className={`flex-1 h-px max-w-16 ${step > s.n ? "bg-red-400" : "bg-slate-200"}`}/>}
              </React.Fragment>
            ))}
          </div>

          {/* Step 1 — Month */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100 bg-slate-50">
              <Calendar className="w-4 h-4 text-red-500"/>
              <span className="text-sm font-semibold text-slate-700">Step 1 — Select Salary Month</span>
            </div>
            <div className="p-5">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Salary Month <span className="text-red-500">*</span>
              </label>
              <Select
                options={MONTH_OPTS}
                value={month}
                onChange={opt => setMonth(opt as MonthOpt | null)}
                placeholder="Choose a month..."
                styles={selectStyles}
                isClearable
                menuPortalTarget={document.body}
                menuPosition="fixed"
              />
              <p className="text-xs text-slate-400 mt-2">Only months with processed salary records will have vouchers.</p>
            </div>
          </div>

          {/* Step 2 — Voucher */}
          <div className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${month ? "border-slate-200 opacity-100" : "border-slate-100 opacity-40 pointer-events-none"}`}>
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100 bg-slate-50">
              <FileText className="w-4 h-4 text-red-500"/>
              <span className="text-sm font-semibold text-slate-700">Step 2 — Select Voucher</span>
            </div>
            <div className="p-5">
              {!month ? (
                <p className="text-sm text-slate-400 italic">Select a month first.</p>
              ) : vnoOpts.length === 0 ? (
                <div className="flex items-center gap-3 py-3 px-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0"/>
                  <p className="text-sm text-amber-700">No salary vouchers found for <b>{month.label}</b>.</p>
                </div>
              ) : (
                <>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                    Voucher <span className="text-red-500">*</span>
                  </label>
                  <Select
                    options={vnoOpts}
                    value={selected}
                    onChange={opt => setSelected(opt as VnoOpt | null)}
                    placeholder="Choose a voucher..."
                    styles={selectStyles}
                    isClearable
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                  />
                </>
              )}
            </div>
          </div>

          {/* Step 3 — Confirm */}
          {selected && (
            <div className="bg-red-50 rounded-xl border border-red-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3.5 border-b border-red-200 bg-red-100/50">
                <AlertTriangle className="w-4 h-4 text-red-600"/>
                <span className="text-sm font-semibold text-red-800">Step 3 — Confirm Deletion</span>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex items-start gap-3 text-sm text-red-700 leading-relaxed">
                  <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5"/>
                  <div>
                    <p className="font-semibold">You are about to permanently delete:</p>
                    <p className="mt-1 font-bold text-red-800 text-base">Voucher #{selected.value}</p>
                    <p className="mt-1 text-red-600 text-xs">All employee salary records within this voucher will be erased. This cannot be undone.</p>
                  </div>
                </div>

                <div className="flex gap-3 pt-1">
                  <button onClick={handleDelete} disabled={deleting}
                    className="flex items-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg transition shadow-sm disabled:opacity-50 text-sm">
                    {deleting
                      ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>
                      : <Trash2 size={15}/>}
                    {deleting ? "Deleting…" : "Delete Permanently"}
                  </button>
                  <button onClick={() => setSelected(null)}
                    className="px-5 py-2.5 border border-slate-200 bg-white rounded-lg text-slate-600 text-sm font-medium hover:bg-slate-50 transition">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right — Info panel */}
        <div className="w-72 shrink-0 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">What gets deleted?</h3>
            <ul className="space-y-2.5 text-xs text-slate-600">
              {[
                "The monthly salary voucher header",
                "All employee salary detail rows",
                "Individual component breakdowns (PF, ESIC, PT, etc.)",
                "Employer contribution records",
              ].map((t, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0"/>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-amber-50 rounded-xl border border-amber-200 p-5">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-600"/>
              <h3 className="text-xs font-bold text-amber-700 uppercase tracking-widest">Important</h3>
            </div>
            <p className="text-xs text-amber-700 leading-relaxed">
              Deleting a salary voucher does <b>not</b> reverse any accounting entries. Contact your accountant if a journal reversal is also required.
            </p>
          </div>
        </div>

      </div>
    </div>
    }/>
  );
}
