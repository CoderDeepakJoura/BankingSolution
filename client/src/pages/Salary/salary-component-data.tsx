import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Swal from "sweetalert2";
import { RootState } from "../../redux";
import salaryApi, { SalaryComponent, FormulaType } from "../../services/salary/salaryApi";
import DashboardLayout from "../../Common/Layout";

const PAGE_SIZE = 15;

const FORMULA_TYPES: { value: FormulaType; label: string; hint: string; color: string }[] = [
  { value: "FIXED",        label: "Fixed Amount",            hint: "Per-employee defined amount (from salary setup)", color: "slate" },
  { value: "PERCENT_OF",   label: "% of Component",          hint: "Percentage of another specific component",        color: "blue" },
  { value: "GROSS_PERCENT",label: "% of Gross Earnings",     hint: "Percentage of total earnings up to this point",   color: "indigo" },
  { value: "LWP_DEDUCT",   label: "LWP Deduction",           hint: "Base ÷ Working Days × LWP days",                 color: "amber" },
  { value: "PF_EMP",       label: "PF — Employee (12%)",     hint: "12% of Basic capped at PF ceiling (employee)",   color: "emerald" },
  { value: "PF_ER",        label: "PF — Employer (12%)",     hint: "12% of Basic capped at PF ceiling (employer)",   color: "teal" },
  { value: "ESIC_EMP",     label: "ESIC — Employee (0.75%)", hint: "0.75% of gross if gross ≤ ESIC limit",           color: "violet" },
  { value: "ESIC_ER",      label: "ESIC — Employer (3.25%)", hint: "3.25% of gross if gross ≤ ESIC limit",           color: "purple" },
  { value: "PT",           label: "Professional Tax (Slab)", hint: "Lookup from PT slab table based on gross",       color: "rose" },
];

const FORMULA_NEEDS_BASE = new Set<FormulaType>(["PERCENT_OF"]);
const FORMULA_NEEDS_PERC = new Set<FormulaType>(["PERCENT_OF", "GROSS_PERCENT"]);
const AUTO_FORMULA_TYPES = new Set<FormulaType>(["PF_EMP","PF_ER","ESIC_EMP","ESIC_ER","PT","LWP_DEDUCT","GROSS_PERCENT","PERCENT_OF"]);

const formulaColorMap: Record<string, string> = {
  FIXED: "bg-slate-100 text-slate-600",
  PERCENT_OF: "bg-blue-100 text-blue-700",
  GROSS_PERCENT: "bg-indigo-100 text-indigo-700",
  LWP_DEDUCT: "bg-amber-100 text-amber-700",
  PF_EMP: "bg-emerald-100 text-emerald-700",
  PF_ER: "bg-teal-100 text-teal-700",
  ESIC_EMP: "bg-violet-100 text-violet-700",
  ESIC_ER: "bg-purple-100 text-purple-700",
  PT: "bg-rose-100 text-rose-700",
};

interface FormState {
  id: number; alias: string; description: string; seqNo: number; type: number;
  isEditable: number; defineAmount: number; isAllowance: number; isDeduction: number;
  formulaType: FormulaType; formulaBaseCompId: number; formulaPerc: number; isEmployerContribution: number;
}

const emptyForm = (): FormState => ({
  id: 0, alias: "", description: "", seqNo: 1, type: 1,
  isEditable: 1, defineAmount: 1, isAllowance: 1, isDeduction: 0,
  formulaType: "FIXED", formulaBaseCompId: 0, formulaPerc: 0, isEmployerContribution: 0,
});

const Field = ({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) => (
  <div>
    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
      {label}{required && <span className="text-red-400 ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

const inputCls = "w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100 bg-white transition-all";
const selectCls = inputCls + " cursor-pointer";

export default function SalaryComponentData() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;

  const [items, setItems] = useState<SalaryComponent[]>([]);
  const [allComponents, setAllComponents] = useState<SalaryComponent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());

  const load = useCallback(async (p = page, s = search) => {
    setLoading(true);
    try {
      const res = await salaryApi.getSalaryComponents(branchId, { searchTerm: s, pageNumber: p, pageSize: PAGE_SIZE });
      setItems(res.items ?? []); setTotal(res.totalCount ?? 0);
    } catch { Swal.fire("Error", "Failed to load salary components.", "error"); }
    finally { setLoading(false); }
  }, [branchId, page, search]);

  const loadDropdown = useCallback(async () => {
    try { const res = await salaryApi.getSalaryComponentDropdown(branchId); setAllComponents(res.items ?? []); }
    catch { /* silent */ }
  }, [branchId]);

  useEffect(() => { load(); loadDropdown(); }, []);

  const handleSearch = (v: string) => { setSearch(v); setPage(1); load(1, v); };
  const openAdd = () => { setForm(emptyForm()); setPanelOpen(true); };
  const openEdit = (item: SalaryComponent) => {
    setForm({
      id: item.id, alias: item.alias, description: item.description,
      seqNo: item.seqNo, type: item.type, isEditable: item.isEditable,
      defineAmount: item.defineAmount, isAllowance: item.isAllowance, isDeduction: item.isDeduction,
      formulaType: item.formulaType ?? "FIXED",
      formulaBaseCompId: item.formulaBaseCompId ?? 0,
      formulaPerc: item.formulaPerc ?? 0,
      isEmployerContribution: item.isEmployerContribution ?? 0,
    });
    setPanelOpen(true);
  };

  const set = (k: keyof FormState, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.alias.trim()) { Swal.fire("Validation", "Alias is required.", "warning"); return; }
    if (!form.description.trim()) { Swal.fire("Validation", "Description is required.", "warning"); return; }
    if (FORMULA_NEEDS_BASE.has(form.formulaType) && !form.formulaBaseCompId) {
      Swal.fire("Validation", "Please select the base component for this formula.", "warning"); return;
    }
    if (FORMULA_NEEDS_PERC.has(form.formulaType) && form.formulaPerc <= 0) {
      Swal.fire("Validation", "Please enter a valid percentage (> 0).", "warning"); return;
    }
    setSaving(true);
    try {
      const payload = { ...form, branchId };
      const res = form.id ? await salaryApi.updateSalaryComponent(payload) : await salaryApi.createSalaryComponent(payload);
      if (!res.success) throw new Error(res.message);
      Swal.fire("Success", res.message, "success");
      setPanelOpen(false); load(); loadDropdown();
    } catch (err: any) { Swal.fire("Error", err.message ?? "Operation failed.", "error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (item: SalaryComponent) => {
    const confirm = await Swal.fire({
      title: "Delete Component?", text: `Delete "${item.description}"?`,
      icon: "warning", showCancelButton: true, confirmButtonText: "Delete", confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await salaryApi.deleteSalaryComponent(item.id, branchId);
      if (!res.success) throw new Error(res.message);
      Swal.fire("Deleted", "Component removed.", "success");
      load(); loadDropdown();
    } catch (err: any) { Swal.fire("Error", err.message ?? "Could not delete.", "error"); }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const formulaInfo = FORMULA_TYPES.find(f => f.value === form.formulaType);

  return (
    <DashboardLayout enableScroll={true} mainContent={
    <div className="w-full min-h-screen bg-slate-50">

      {/* Header */}
      <div className="w-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-5 flex items-center gap-4 shadow-md">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-all">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
        </button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/>
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">Salary Component Master</h1>
            <p className="text-xs text-white/60">Formula-driven earnings, deductions &amp; employer contributions</p>
          </div>
        </div>
        <button onClick={openAdd} className="ml-auto flex items-center gap-2 px-4 py-2 bg-white text-teal-700 font-semibold rounded-lg hover:bg-teal-50 transition-all shadow text-sm">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
          Add Component
        </button>
      </div>

      <div className="p-6 space-y-4">
        {/* Search bar */}
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs w-full">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0"/></svg>
            <input type="text" placeholder="Search alias or description..." value={search}
              onChange={e => handleSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100 transition-all"/>
          </div>
          {total > 0 && <span className="text-xs text-slate-400">{total} component{total !== 1 ? "s" : ""}</span>}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide w-10">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide w-14">Seq</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Alias</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Description</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Formula</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Employer</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Deduction</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="text-center py-16 text-slate-400">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-6 h-6 border-2 border-teal-400 border-t-transparent rounded-full animate-spin"/>
                    <span className="text-xs">Loading...</span>
                  </div>
                </td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-16 text-slate-400">
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-10 h-10 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
                    <span className="text-xs">No components found</span>
                  </div>
                </td></tr>
              ) : items.map((item, i) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors group">
                  <td className="px-4 py-3.5 text-xs text-slate-400 font-mono">{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-500 font-mono">{item.seqNo}</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-block px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-md text-xs font-bold tracking-wide">{item.alias}</span>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-700">{item.description}</td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${item.type === 1 ? "bg-green-50 text-green-700" : item.type === 2 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"}`}>
                      {item.type === 1 ? "Earning" : item.type === 2 ? "Deduction" : "Other"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${formulaColorMap[item.formulaType ?? "FIXED"] ?? "bg-slate-100 text-slate-500"}`}>
                        {item.formulaType ?? "FIXED"}
                      </span>
                      {item.formulaBaseCompName && (
                        <span className="text-xs text-slate-400">× {item.formulaPerc}% of {item.formulaBaseCompName}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {item.isEmployerContribution === 1
                      ? <span className="inline-block px-2 py-0.5 bg-orange-50 text-orange-600 border border-orange-200 rounded text-xs font-semibold">ER</span>
                      : <span className="text-slate-200 text-sm">—</span>}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {item.isDeduction === 1
                      ? <span className="inline-block w-5 h-5 bg-red-50 text-red-500 rounded-full text-xs flex items-center justify-center mx-auto font-bold">✓</span>
                      : <span className="text-slate-200 text-sm">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(item)}
                        className="px-2.5 py-1 bg-teal-600 text-white rounded-md text-xs font-medium hover:bg-teal-700 transition-colors">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(item)}
                        className="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-md text-xs font-medium hover:bg-red-100 transition-colors">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50/60">
              <span className="text-xs text-slate-500">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
              <div className="flex gap-1.5">
                <button onClick={() => { const p = page - 1; setPage(p); load(p); }} disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-30 bg-white border border-slate-200 hover:border-teal-300 hover:text-teal-600 transition-all">← Prev</button>
                <button onClick={() => { const p = page + 1; setPage(p); load(p); }} disabled={page === totalPages}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-30 bg-white border border-slate-200 hover:border-teal-300 hover:text-teal-600 transition-all">Next →</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slide-in Panel */}
      {panelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPanelOpen(false)}/>
          <div className="relative w-full max-w-4xl mx-6 bg-white shadow-2xl rounded-2xl flex flex-col max-h-[90vh]">

            {/* Panel Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-teal-700 to-teal-600 shrink-0 rounded-t-2xl">
              <div>
                <h2 className="text-sm font-bold text-white">{form.id ? "Edit Component" : "New Component"}</h2>
                <p className="text-xs text-teal-200/80">Salary component configuration</p>
              </div>
              <button onClick={() => setPanelOpen(false)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 divide-x divide-slate-100">

                {/* LEFT COLUMN — Identity + Properties */}
                <div className="divide-y divide-slate-100">
                  {/* Identity */}
                  <div className="px-5 pt-4 pb-4 space-y-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Identity</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <Field label="Alias" required>
                          <input value={form.alias} onChange={e => set("alias", e.target.value.toUpperCase())} maxLength={20} placeholder="BASIC" className={inputCls}/>
                        </Field>
                      </div>
                      <Field label="Seq No">
                        <input type="number" min={1} value={form.seqNo} onChange={e => set("seqNo", parseInt(e.target.value) || 1)} className={inputCls}/>
                      </Field>
                    </div>
                    <Field label="Description" required>
                      <input value={form.description} onChange={e => set("description", e.target.value)} maxLength={100} placeholder="e.g. Basic Salary" className={inputCls}/>
                    </Field>
                  </div>

                  {/* Properties */}
                  <div className="px-5 pt-4 pb-4 space-y-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Properties</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Type">
                        <select value={form.type} onChange={e => set("type", parseInt(e.target.value))} className={selectCls}>
                          <option value={1}>Earning</option>
                          <option value={2}>Deduction</option>
                          <option value={3}>Other</option>
                        </select>
                      </Field>
                      <Field label="Editable by operator">
                        <select value={form.isEditable} onChange={e => set("isEditable", parseInt(e.target.value))} className={selectCls}>
                          <option value={1}>Yes</option>
                          <option value={0}>No</option>
                        </select>
                      </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <Field label="Define Amt">
                        <select value={form.defineAmount} onChange={e => set("defineAmount", parseInt(e.target.value))} className={selectCls}>
                          <option value={1}>Yes</option>
                          <option value={0}>No</option>
                        </select>
                      </Field>
                      <Field label="Allowance">
                        <select value={form.isAllowance} onChange={e => set("isAllowance", parseInt(e.target.value))} className={selectCls}>
                          <option value={1}>Yes</option>
                          <option value={0}>No</option>
                        </select>
                      </Field>
                      <Field label="Deduction">
                        <select value={form.isDeduction} onChange={e => set("isDeduction", parseInt(e.target.value))} className={selectCls}>
                          <option value={0}>No</option>
                          <option value={1}>Yes</option>
                        </select>
                      </Field>
                    </div>

                    {/* Employer contribution toggle */}
                    <label className={`flex items-center gap-3 px-3.5 py-3 rounded-lg border cursor-pointer transition-all select-none ${form.isEmployerContribution === 1 ? "bg-amber-50 border-amber-300" : "bg-slate-50 border-slate-200 hover:border-slate-300"}`}>
                      <div className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${form.isEmployerContribution === 1 ? "bg-amber-500" : "bg-slate-300"}`}
                        onClick={() => set("isEmployerContribution", form.isEmployerContribution === 1 ? 0 : 1)}>
                        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.isEmployerContribution === 1 ? "translate-x-4" : "translate-x-0.5"}`}/>
                      </div>
                      <div>
                        <span className={`text-sm font-semibold ${form.isEmployerContribution === 1 ? "text-amber-700" : "text-slate-600"}`}>Employer Contribution</span>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">Shown on pay slip, not deducted from net pay</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* RIGHT COLUMN — Formula Engine */}
                <div className="px-5 pt-4 pb-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-violet-100 flex items-center justify-center shrink-0">
                      <svg className="w-3 h-3 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H4a2 2 0 01-2-2V5a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2h-1"/>
                      </svg>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Formula Engine</p>
                  </div>

                <Field label="Formula Type">
                  <select value={form.formulaType} onChange={e => set("formulaType", e.target.value as FormulaType)} className={selectCls}>
                    {FORMULA_TYPES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                </Field>

                {formulaInfo && (
                  <div className="flex items-start gap-2.5 px-3.5 py-3 bg-violet-50 border border-violet-100 rounded-lg">
                    <svg className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/></svg>
                    <span className="text-xs text-violet-700 leading-relaxed">{formulaInfo.hint}</span>
                  </div>
                )}

                {/* Quick reference card */}
                <div className="mt-2 rounded-lg border border-slate-100 bg-slate-50 overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-slate-100 bg-white">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Formula Reference</span>
                  </div>
                  <div className="px-3.5 py-2 space-y-1.5">
                    {FORMULA_TYPES.map(f => (
                      <div key={f.value} className={`flex items-center gap-2 py-1 px-2 rounded transition-colors ${form.formulaType === f.value ? "bg-violet-100" : ""}`}>
                        <span className={`text-[10px] font-bold w-24 shrink-0 ${form.formulaType === f.value ? "text-violet-700" : "text-slate-400"}`}>{f.value}</span>
                        <span className={`text-[10px] leading-relaxed ${form.formulaType === f.value ? "text-violet-600" : "text-slate-400"}`}>{f.hint}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {FORMULA_NEEDS_BASE.has(form.formulaType) && (
                  <Field label="Base Component" required>
                    <select value={form.formulaBaseCompId} onChange={e => set("formulaBaseCompId", parseInt(e.target.value))} className={selectCls}>
                      <option value={0}>— Select component —</option>
                      {allComponents.filter(c => c.id !== form.id).map(c => (
                        <option key={c.id} value={c.id}>{c.alias} — {c.description}</option>
                      ))}
                    </select>
                  </Field>
                )}

                {FORMULA_NEEDS_PERC.has(form.formulaType) && (
                  <Field label="Percentage (%)" required>
                    <div className="relative">
                      <input type="number" step="0.01" min={0} max={100} value={form.formulaPerc}
                        onChange={e => set("formulaPerc", parseFloat(e.target.value) || 0)}
                        className={inputCls + " pr-10"}/>
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">%</span>
                    </div>
                  </Field>
                )}
                </div>

              </div>{/* end grid */}
            </div>

            {/* Panel Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex gap-3 shrink-0 rounded-b-2xl">
              <button onClick={() => setPanelOpen(false)}
                className="px-6 py-2.5 border border-slate-200 bg-white rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 py-2.5 bg-teal-600 text-white font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 text-sm transition-all shadow-sm">
                {saving ? "Saving…" : form.id ? "Update Component" : "Add Component"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    }/>
  );
}
