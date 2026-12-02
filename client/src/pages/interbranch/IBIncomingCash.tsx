import React, { useEffect, useState, useCallback } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import Swal from "sweetalert2";
import ibVoucherApi, { IBVoucherListItem } from "../../services/interbranch/ibVoucherApi";
import commonservice from "../../services/common/commonservice";
import {
  ArrowLeft, RefreshCw, CheckCircle, GitMerge,
  Building2, ArrowRight, Calendar, FileText,
  ChevronRight, Loader2, Banknote, IndianRupee,
} from "lucide-react";

interface AccountOption { value: number; label: string }

const IBIncomingCash: React.FC = () => {
  const navigate    = useNavigate();
  const user        = useSelector((state: RootState) => state.user);
  const sessionDate = user.workingdate ? commonservice.splitDate(user.workingdate) : commonservice.getTodaysDate();

  const [vouchers, setVouchers]       = useState<IBVoucherListItem[]>([]);
  const [selected, setSelected]       = useState<IBVoucherListItem | null>(null);
  const [narration, setNarration]     = useState("");
  const [loading, setLoading]         = useState(false);
  const [completing, setCompleting]   = useState(false);

  // Dr account selection (General accounts only — AccountType 3)
  const [generalAccounts, setGeneralAccounts] = useState<AccountOption[]>([]);
  const [drAccId, setDrAccId]         = useState<number>(0);
  const [accsLoading, setAccsLoading] = useState(false);

  const fetchVouchers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ibVoucherApi.getCashIncomingForBranch(user.branchid) as any;
      const list: IBVoucherListItem[] = res?.success ? (res.data ?? []) : [];
      setVouchers(list);
      setSelected(prev => prev ? list.find((v) => v.id === prev.id) ?? null : null);
    } catch {
      Swal.fire("Error", "Failed to load incoming IB cash vouchers.", "error");
    } finally {
      setLoading(false);
    }
  }, [user.branchid]);

  useEffect(() => { fetchVouchers(); }, [fetchVouchers]);

  // Load general accounts for this branch
  useEffect(() => {
    setAccsLoading(true);
    commonservice.accounts_by_type(user.branchid, 3)
      .then((res: any) => {
        const list = (res?.data ?? []) as { accId: number; accountName: string }[];
        setGeneralAccounts(list.map(a => ({ value: a.accId, label: a.accountName })));
      })
      .catch(() => setGeneralAccounts([]))
      .finally(() => setAccsLoading(false));
  }, [user.branchid]);

  const handleSelect = (v: IBVoucherListItem) => {
    setSelected(v);
    setDrAccId(0);
    setNarration(v.narration ?? "");
  };

  const handleComplete = async () => {
    if (!selected) return;
    if (!drAccId) {
      Swal.fire("Required", "Please select a General account to debit.", "warning");
      return;
    }

    const confirm = await Swal.fire({
      title: "Complete IB Cash Voucher?",
      html: `Post <strong>₹${selected.amount.toFixed(2)}</strong> from <strong>${selected.fromBrName}</strong>?<br/><small class="text-gray-500">Dr: ${generalAccounts.find(a => a.value === drAccId)?.label} &nbsp;|&nbsp; Cr: HO Reference A/c</small>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Complete",
    });
    if (!confirm.isConfirmed) return;

    setCompleting(true);
    try {
      const res = await ibVoucherApi.completeCashStep3(selected.id, {
        destBrId: user.branchid,
        drAccId,
        workingDate: sessionDate,
        userId: undefined,
        narration: narration.trim() || undefined,
      }) as any;

      if (res.success) {
        await Swal.fire({ icon: "success", title: "Completed!", text: res.message, confirmButtonColor: "#10b981" });
        setSelected(null);
        setDrAccId(0);
        fetchVouchers();
      } else {
        Swal.fire("Error", res.message || "Failed to complete.", "error");
      }
    } catch (e: any) {
      Swal.fire("Error", e.message || "Failed to complete.", "error");
    } finally {
      setCompleting(false);
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      Pending:         "bg-amber-100 text-amber-700",
      HOConfirmed:     "bg-blue-100 text-blue-700",
      BranchCompleted: "bg-violet-100 text-violet-700",
      Completed:       "bg-emerald-100 text-emerald-700",
    };
    return map[status] ?? "bg-gray-100 text-gray-700";
  };

  const InfoRow = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value || "—"}</span>
    </div>
  );

  if (!user.enableIBTransactions) return (
    <DashboardLayout enableScroll mainContent={
      <div className="w-full min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-10 text-center max-w-md">
          <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <GitMerge className="w-7 h-7 text-gray-400" />
          </div>
          <h2 className="text-lg font-bold text-gray-700 mb-2">IB Transactions Disabled</h2>
          <p className="text-sm text-gray-400">Inter-Branch transactions are disabled for this branch.</p>
        </div>
      </div>
    } />
  );

  return (
    <DashboardLayout
      enableScroll={false}
      mainContent={
        <div className="bg-gradient-to-br from-gray-100 to-indigo-50 p-4 sm:p-6 lg:p-8 h-full">
          <div className="w-full flex flex-col gap-6 h-full">

            {/* Header */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-5 flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md">
                    <Banknote className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-gray-800">IB Cash — Incoming</h1>
                    <p className="text-sm text-gray-500">Inter-branch cash vouchers awaiting Step 3 completion at this branch</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={fetchVouchers} disabled={loading}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all">
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                  <button onClick={() => navigate("/dashboard")}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all">
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                </div>
              </div>
            </div>

            {/* Split panel */}
            <div className="flex gap-6 flex-1 min-h-0">

              {/* Left — voucher list */}
              <div className="w-96 flex-shrink-0 bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-indigo-50 border-b border-gray-200 px-5 py-3 flex items-center justify-between flex-shrink-0">
                  <h2 className="text-sm font-semibold text-gray-700">
                    Incoming Cash Vouchers
                    {vouchers.length > 0 && (
                      <span className="ml-2 px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                        {vouchers.length}
                      </span>
                    )}
                  </h2>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {loading ? (
                    <div className="flex items-center justify-center py-16">
                      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    </div>
                  ) : vouchers.length === 0 ? (
                    <div className="text-center py-16 text-gray-400">
                      <CheckCircle className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="font-medium">No incoming vouchers</p>
                      <p className="text-xs mt-1">All IB cash vouchers are settled</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {vouchers.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => handleSelect(v)}
                          className={`w-full text-left px-5 py-4 hover:bg-indigo-50 transition-colors flex items-start justify-between gap-3 ${
                            selected?.id === v.id ? "bg-indigo-50 border-l-4 border-indigo-500" : ""
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-mono text-gray-400">#{v.id}</span>
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${statusBadge(v.status)}`}>
                                {v.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-800 mb-1">
                              <Building2 className="w-3 h-3 text-gray-400" />
                              <span className="truncate">{v.fromBrName}</span>
                              <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              <span className="truncate text-indigo-700">This Branch</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-gray-400">{v.entryDate?.slice(0, 10)}</span>
                              <span className="text-sm font-bold text-indigo-600 ml-2 flex-shrink-0">
                                ₹{v.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className={`w-4 h-4 flex-shrink-0 mt-1 ${selected?.id === v.id ? "text-indigo-500" : "text-gray-300"}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right — detail panel */}
              <div className="flex-1 bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col overflow-hidden min-w-0">
                {!selected ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
                    <Banknote className="w-16 h-16 text-gray-200" />
                    <p className="text-lg font-semibold">Select a Voucher</p>
                    <p className="text-sm">Choose an incoming IB cash voucher from the list to complete it</p>
                  </div>
                ) : (
                  <div className="flex flex-col h-full overflow-y-auto">
                    {/* Detail header */}
                    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-gray-200 px-6 py-4 flex-shrink-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-mono text-gray-400">IB Voucher #{selected.id}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge(selected.status)}`}>
                              {selected.status}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-gray-800">
                            ₹{selected.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </h3>
                        </div>
                      </div>
                    </div>

                    {/* Info grid */}
                    <div className="p-6 space-y-6 flex-1">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 bg-gray-50 rounded-xl p-4 border border-gray-100">
                        <InfoRow label="From Branch" value={selected.fromBrName} />
                        <InfoRow label="Destination" value="This Branch" />
                        <InfoRow label="Entry Date" value={selected.entryDate?.slice(0, 10)} />
                        <InfoRow label="Step 1 Dr" value={selected.step1DrAccName} />
                        <InfoRow label="Step 1 Cr" value={selected.step1CrAccName} />
                        <InfoRow label="HO Step 2 Status" value={selected.step2VoucherId ? `Done (Voucher #${selected.step2VoucherId})` : "Pending"} />
                      </div>

                      {/* Narration */}
                      <div>
                        <label className="text-sm font-semibold text-gray-700 block mb-1">Narration</label>
                        <textarea
                          value={narration}
                          onChange={(e) => setNarration(e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-indigo-400 outline-none text-sm resize-none"
                          placeholder="Enter narration (optional)"
                        />
                      </div>

                      {/* Dr Account (General only) */}
                      <div>
                        <label className="text-sm font-semibold text-gray-700 block mb-1">
                          Debit Account (General A/c) <span className="text-red-500">*</span>
                        </label>
                        <Select
                          isLoading={accsLoading}
                          placeholder="Select a General Account to debit…"
                          options={generalAccounts}
                          value={generalAccounts.find(a => a.value === drAccId) || null}
                          onChange={(sel) => setDrAccId(sel ? sel.value : 0)}
                          styles={{
                            control: (base: any, state: any) => ({
                              ...base,
                              minHeight: "44px",
                              borderWidth: "2px",
                              borderColor: state.isFocused ? "#6366f1" : "#e5e7eb",
                              cursor: "pointer",
                            }),
                          }}
                        />
                        <p className="text-xs text-gray-400 mt-1">
                          Cr side is auto-filled: HO Reference Account (from otherbranchaccounts)
                        </p>
                      </div>

                      {/* Amount display */}
                      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 flex items-center gap-3">
                        <IndianRupee className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500">Amount to post</p>
                          <p className="text-lg font-bold text-indigo-700">
                            ₹{selected.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-200 px-6 py-4 flex-shrink-0">
                      <button
                        onClick={handleComplete}
                        disabled={completing || !drAccId}
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {completing ? (
                          <><Loader2 className="w-4 h-4 animate-spin" />Processing…</>
                        ) : (
                          <><CheckCircle className="w-4 h-4" />Complete IB Cash (Step 3)</>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      }
    />
  );
};

export default IBIncomingCash;
