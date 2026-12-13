import React, { useEffect, useState, useMemo } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, FileText, Printer, Trash2, AlertTriangle, Search, RefreshCw, PlusCircle } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import { buildInvoiceHTML } from "../../utils/saleInvoiceBuilder";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type StatusFilter = "All" | "Posted" | "Pending";

const ADJ_LABELS: Record<string, string> = {
  Freight: "Freight Charges (+)", Loading: "Loading/Unloading (+/-)",
  RoundOff: "Round Off (+/-)", Discount: "Discount (−)",
};

const SaleBillManage: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate     = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [bills, setBills]           = useState<inventoryApi.SaleBillSummary[]>([]);
  const [loading, setLoading]       = useState(true);
  const [reprinting, setReprinting] = useState<number | null>(null);
  const [deleting, setDeleting]     = useState<number | null>(null);

  // Filters
  const [fromDate, setFromDate]     = useState(sessionFromDate);
  const [toDate, setToDate]         = useState(workingDate);
  const [status, setStatus]         = useState<StatusFilter>("All");
  const [search, setSearch]         = useState("");

  const loadBills = async () => {
    setLoading(true);
    try {
      const res = await inventoryApi.listSaleBills(branchId);
      const list: inventoryApi.SaleBillSummary[] = (res as any).data ?? (res as any) ?? [];
      setBills(Array.isArray(list) ? list : []);
    } catch {
      setBills([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadBills(); }, [branchId]);

  const filtered = useMemo(() => {
    return bills.filter(b => {
      const date = b.billdate?.slice(0, 10) ?? "";
      if (date < fromDate || date > toDate) return false;
      if (status === "Posted"  && !b.isposted) return false;
      if (status === "Pending" &&  b.isposted) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchBillNo = String(b.billno).includes(q);
        const matchName   = (b.customername ?? "").toLowerCase().includes(q);
        if (!matchBillNo && !matchName) return false;
      }
      return true;
    });
  }, [bills, fromDate, toDate, status, search]);

  const reprintBill = async (bill: inventoryApi.SaleBillSummary) => {
    setReprinting(bill.id);
    try {
      const res  = await inventoryApi.getSaleBill(bill.id, branchId);
      const data = (res as any).data ?? res as inventoryApi.SaleBillResult;
      const hasGst    = data.items.some((r: any) => r.taxPercent > 0);
      const netBillAmt = data.netBillAmount > 0 ? data.netBillAmount : data.totalAmount;
      const cashPaidNum = data.cashPaid ?? 0;
      const html = buildInvoiceHTML({
        branchName: user.branch_name || user.branchCode || "Branch",
        branchGst:  user.branchGstNo || "",
        billNo: data.billNo, billDate: data.billDate?.split("T")[0] ?? "", isReprint: true,
        customerLabel: data.customerName ?? (data.customerId ? `Account #${data.customerId}` : "Cash Customer"),
        customerType: data.customerType,
        locationLabel: data.locationName || undefined,
        saleType: data.saleType, narration: data.narration || undefined,
        items: data.items.map((r: any) => ({
          name: r.itemName, qty: r.qty, rate: r.rate,
          taxable: r.amount, taxPct: r.taxPercent, taxAmt: r.taxAmount, total: r.netAmount,
        })),
        adjRows: (data.adjustments ?? []).map((a: any) => ({
          label: ADJ_LABELS[a.adjType] ?? a.adjType, isAdd: a.isAdd, amount: a.amount,
        })),
        subtotal: data.subtotal, taxTotal: data.taxAmount, netAmount: netBillAmt,
        cashPaid: cashPaidNum, creditAmt: Math.max(0, netBillAmt - cashPaidNum),
        showGst: hasGst,
      });
      const w = window.open("", "_blank", "width=900,height=700");
      if (w) { w.document.write(html); w.document.close(); }
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error", text: err.message || "Could not load bill for reprint." });
    } finally {
      setReprinting(null);
    }
  };

  const handleDelete = async (bill: inventoryApi.SaleBillSummary) => {
    const { isConfirmed } = await Swal.fire({
      icon: bill.isposted ? "warning" : "question",
      title: `Delete Bill #${bill.billno}?`,
      html: bill.isposted
        ? `<p>This bill has been <b>posted</b> to accounting.</p><p class="mt-2 text-sm text-orange-700">Deleting it will also <b>delete the linked accounting voucher</b> and <b>restore stock quantity</b> to the original location.</p>`
        : `<p>Delete Sale Bill <b>#${bill.billno}</b>?</p><p class="mt-2 text-sm text-gray-500">This action cannot be undone.</p>`,
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
    });
    if (!isConfirmed) return;
    setDeleting(bill.id);
    try {
      const res = await inventoryApi.deleteSaleBill(bill.id, branchId);
      await Swal.fire({ icon: "success", title: "Deleted!", text: (res as any).message || "Bill deleted.", confirmButtonColor: "#3B82F6" });
      loadBills();
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to delete bill." });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <DashboardLayout enableScroll mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-teal-50 p-4 sm:p-6">
        <div className="w-full space-y-5">

          {/* Header */}
          <div className="bg-gradient-to-r from-teal-700 to-cyan-700 rounded-xl shadow-lg px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Sale Bill Management</h1>
                <p className="text-teal-100 text-sm">View, reprint, and delete sale bills</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => navigate("/sale-bill")}
                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
                <PlusCircle className="w-4 h-4" /> New Bill
              </button>
              <button onClick={() => navigate("/dashboard")}
                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-xl shadow border border-gray-200 p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">From Date</label>
                <input type="date" value={fromDate} min={sessionFromDate} max={toDate}
                  onChange={e => setFromDate(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-teal-500 outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">To Date</label>
                <input type="date" value={toDate} min={fromDate} max={workingDate}
                  onChange={e => setToDate(e.target.value)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-teal-500 outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Status</label>
                <select value={status} onChange={e => setStatus(e.target.value as StatusFilter)}
                  className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-teal-500 outline-none text-sm bg-white cursor-pointer">
                  <option value="All">All Bills</option>
                  <option value="Posted">Posted Only</option>
                  <option value="Pending">Pending Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Search</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Bill no. or customer…"
                    className="w-full pl-9 pr-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-teal-500 outline-none text-sm" />
                </div>
              </div>
              <div>
                <button onClick={loadBills} disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold transition-all disabled:opacity-50">
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>
          </div>

          {/* Summary chips */}
          <div className="flex flex-wrap gap-3">
            {(["All", "Posted", "Pending"] as StatusFilter[]).map(s => {
              const count = s === "All" ? bills.length
                : s === "Posted" ? bills.filter(b => b.isposted).length
                : bills.filter(b => !b.isposted).length;
              const active = status === s;
              const color  = s === "Posted" ? "emerald" : s === "Pending" ? "amber" : "slate";
              return (
                <button key={s} onClick={() => setStatus(s)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border-2 transition-all
                    ${active
                      ? `bg-${color}-600 text-white border-${color}-600`
                      : `bg-white text-${color}-700 border-${color}-200 hover:bg-${color}-50`}`}>
                  {s} <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${active ? "bg-white/20" : `bg-${color}-100`}`}>{count}</span>
                </button>
              );
            })}
            <span className="ml-auto flex items-center text-sm text-gray-500">
              Showing {filtered.length} of {bills.length} bill(s)
            </span>
          </div>

          {/* Bills Table */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No bills found for the selected filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white">
                      <th className="px-4 py-3 text-left font-semibold">Bill No</th>
                      <th className="px-4 py-3 text-left font-semibold">Date</th>
                      <th className="px-4 py-3 text-left font-semibold">Customer</th>
                      <th className="px-4 py-3 text-right font-semibold">Subtotal</th>
                      <th className="px-4 py-3 text-right font-semibold">Tax</th>
                      <th className="px-4 py-3 text-right font-semibold">Net Amount</th>
                      <th className="px-4 py-3 text-center font-semibold">Status</th>
                      <th className="px-4 py-3 text-center font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((bill, idx) => (
                      <tr key={bill.id} className={`border-b border-gray-100 hover:bg-teal-50/40 transition-colors ${idx % 2 === 0 ? "" : "bg-gray-50/50"}`}>
                        <td className="px-4 py-3 font-mono font-bold text-teal-700">#{bill.billno}</td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{bill.billdate?.slice(0, 10)}</td>
                        <td className="px-4 py-3">
                          {bill.customername
                            ? <span className="font-medium text-gray-800">{bill.customername} <span className="text-xs text-gray-400 font-normal">({bill.customertype})</span></span>
                            : <span className="text-gray-400 italic text-xs">Cash Customer</span>}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-gray-700">₹{fmt(bill.subtotal)}</td>
                        <td className="px-4 py-3 text-right font-mono text-amber-700">₹{fmt(bill.taxamount)}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-gray-900">₹{fmt(bill.netbillamount || bill.totalamount)}</td>
                        <td className="px-4 py-3 text-center">
                          {bill.isposted
                            ? <span className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-100 rounded-full">✓ Posted</span>
                            : <span className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-100 rounded-full">⏳ Pending</span>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            {/* Reprint */}
                            <button onClick={() => reprintBill(bill)} disabled={reprinting === bill.id}
                              title="Reprint Invoice"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-all disabled:opacity-50">
                              {reprinting === bill.id
                                ? <div className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                                : <Printer className="w-3.5 h-3.5" />}
                              Print
                            </button>
                            {/* Delete */}
                            <button onClick={() => handleDelete(bill)} disabled={deleting === bill.id}
                              title={bill.isposted ? "Delete bill & restore stock" : "Delete bill"}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-all disabled:opacity-50">
                              {deleting === bill.id
                                ? <div className="w-3 h-3 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                                : bill.isposted
                                  ? <AlertTriangle className="w-3.5 h-3.5" />
                                  : <Trash2 className="w-3.5 h-3.5" />}
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-teal-50 border-t-2 border-teal-200 font-semibold">
                      <td colSpan={3} className="px-4 py-3 text-sm text-teal-800">Total ({filtered.length} bills)</td>
                      <td className="px-4 py-3 text-right font-mono text-gray-800">₹{fmt(filtered.reduce((s, b) => s + b.subtotal, 0))}</td>
                      <td className="px-4 py-3 text-right font-mono text-amber-800">₹{fmt(filtered.reduce((s, b) => s + b.taxamount, 0))}</td>
                      <td className="px-4 py-3 text-right font-mono text-teal-900">₹{fmt(filtered.reduce((s, b) => s + (b.netbillamount || b.totalamount), 0))}</td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>
    } />
  );
};

export default SaleBillManage;
