import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, CheckSquare, FileText, RefreshCw, TrendingUp, Clock, CheckCircle2, Printer } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import superUserSettingsApi from "../../services/superuser/superUserSettingsApi";

interface LocOption { value: number; label: string; }

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "42px", borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb", borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" }, cursor: "pointer", fontSize: "13px",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const BillPosting: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate]           = useState(sessionFromDate);
  const [toDate, setToDate]               = useState(workingDate);
  const [postingDate, setPostingDate]     = useState(workingDate);
  const [locationFilter, setLocationFilter] = useState(0);
  const [loading, setLoading]             = useState(false);
  const [posting, setPosting]             = useState(false);

  const [unpostedBills, setUnpostedBills] = useState<inventoryApi.SaleBillSummary[]>([]);
  const [postedBills, setPostedBills]     = useState<inventoryApi.SaleBillSummary[]>([]);
  const [selected, setSelected]           = useState<Set<number>>(new Set());
  const [locations, setLocations]         = useState<LocOption[]>([]);
  const [allowGst, setAllowGst]           = useState(true);
  const [reprinting, setReprinting]       = useState<number | null>(null);

  useEffect(() => {
    Promise.allSettled([
      inventoryApi.getLocations(branchId),
      superUserSettingsApi.getSettings(branchId),
    ]).then(([locRes, suRes]) => {
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        setLocations(list.map((l: any) => ({ value: l.id, label: l.name })));
      }
      if (suRes.status === "fulfilled") setAllowGst((suRes.value as any).data?.allowGSTDeduction ?? true);
    });
    fetchBills();
  }, [branchId]);

  const fetchBills = async () => {
    setLoading(true);
    try {
      const [unpRes, postRes] = await Promise.allSettled([
        inventoryApi.listSaleBills(branchId, false),
        inventoryApi.listSaleBills(branchId, true),
      ]);
      const rawUnposted: inventoryApi.SaleBillSummary[] = unpRes.status === "fulfilled" ? ((unpRes.value as any).data ?? (unpRes.value as any) ?? []) : [];
      const rawPosted: inventoryApi.SaleBillSummary[] = postRes.status === "fulfilled" ? ((postRes.value as any).data ?? (postRes.value as any) ?? []) : [];

      const filterFn = (b: inventoryApi.SaleBillSummary) => {
        const d = b.billdate.split("T")[0];
        const locMatch = !locationFilter || b.locationid === locationFilter;
        return d >= fromDate && d <= toDate && locMatch;
      };

      setUnpostedBills(rawUnposted.filter(filterFn));
      setPostedBills(rawPosted.filter(filterFn));
      setSelected(new Set());
    } catch (err: any) {
      Swal.fire("Error!", err.message || "Failed to load bills.", "error");
    } finally { setLoading(false); }
  };

  const toggleSelect = (id: number) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => { if (selected.size === unpostedBills.length) setSelected(new Set()); else setSelected(new Set(unpostedBills.map(b => b.id))); };

  const printSavedBill = (bill: inventoryApi.SaleBillResult) => {
    const f        = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const hasGst   = allowGst && bill.items.some(r => r.taxPercent > 0);
    const colSpan  = hasGst ? 7 : 5;
    const cashPaidN = bill.cashPaid ?? 0;
    const netAmt   = bill.netBillAmount > 0 ? bill.netBillAmount : bill.totalAmount;
    const creditAmt = Math.max(0, netAmt - cashPaidN);
    const stType   = bill.saleType ?? "FullCash";
    const stLabel  = stType === "FullCash" ? "Full Cash" : stType === "FullCredit" ? "Full Credit" : "Part Cash + Credit";
    const stBg     = stType === "FullCash" ? "#16a34a" : stType === "FullCredit" ? "#dc2626" : "#d97706";
    const branchName = user.branch_name || user.branchCode || "Branch";
    const branchGst  = user.branchGstNo || "";

    const itemRows = (bill.items || []).map((r, i) => `
      <tr${i % 2 === 1 ? ' style="background:#f8fafc"' : ""}>
        <td class="tc bd">${i + 1}</td><td class="bd">${r.itemName}</td>
        <td class="tr bd">${r.qty}</td><td class="tr bd">₹${f(r.rate)}</td>
        ${hasGst ? `<td class="tr bd">₹${f(r.amount)}</td><td class="tc bd">${r.taxPercent}%</td><td class="tr bd">₹${f(r.taxAmount)}</td>` : ""}
        <td class="tr bd fw">₹${f(r.netAmount || r.amount)}</td>
      </tr>`).join("");

    const adjHTML = (bill.adjustments || []).map(a => `
      <tr style="background:#fffdf0">
        <td colspan="${colSpan - 1}" class="tr bd si">${a.adjType}</td>
        <td class="tr bd" style="color:${a.isAdd ? "#16a34a" : "#dc2626"};font-weight:600">${a.isAdd ? "+" : "−"}₹${f(a.amount)}</td>
      </tr>`).join("");

    const w = window.open("", "_blank", "width=860,height=700");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head>
      <meta charset="utf-8"><title>Tax Invoice #${bill.billNo}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;font-size:12.5px;color:#111;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .page{max-width:800px;margin:0 auto;padding:24px 28px}
        .lh{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:12px;border-bottom:3px solid #1e3a8a;margin-bottom:0}
        .lh-left .co-name{font-size:17px;font-weight:800;color:#1e3a8a;text-transform:uppercase;letter-spacing:.5px}
        .lh-left .co-gstin{font-size:11px;color:#6b7280;margin-top:3px}
        .lh-right .inv-title{font-size:20px;font-weight:800;color:#1e3a8a;letter-spacing:1px;text-align:right}
        .bill-strip{background:#1e3a8a;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:7px 14px;font-size:12px;margin-bottom:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .bill-strip .bno{font-size:16px;font-weight:800}
        .sale-badge{display:inline-block;padding:2px 10px;border-radius:4px;font-size:11px;font-weight:700;background:${stBg};color:#fff;margin-left:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .party-row{display:grid;grid-template-columns:1fr 1fr;border:1px solid #d1d5db;margin-bottom:12px}
        .party-cell{padding:10px 14px}
        .party-cell:first-child{border-right:1px solid #d1d5db}
        .party-cell .ph{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#6b7280;margin-bottom:5px;border-bottom:1px solid #e5e7eb;padding-bottom:4px}
        .party-cell .pname{font-size:13px;font-weight:700;color:#111;margin-bottom:3px}
        .party-cell .pinfo{font-size:11px;color:#4b5563;line-height:1.6}
        table{width:100%;border-collapse:collapse;margin-bottom:0}
        thead tr{background:#1e3a8a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        thead th{color:#fff;padding:8px 10px;font-size:11px;font-weight:700;letter-spacing:.4px;white-space:nowrap;border:1px solid #1e3a8a}
        tbody td{padding:7px 10px;font-size:12px;vertical-align:middle}
        tfoot td{padding:6px 10px;font-size:12px}
        .bd{border:1px solid #d1d5db}.tc{text-align:center}.tr{text-align:right}.fw{font-weight:700}.si{font-style:italic;color:#6b7280}
        .summary-row{display:flex;justify-content:flex-end;border:1px solid #d1d5db;border-top:none;margin-bottom:14px}
        .summary-box{width:260px;border-left:1px solid #d1d5db;padding:10px 14px}
        .srow{display:flex;justify-content:space-between;padding:3px 0;font-size:12px;border-bottom:1px dotted #e5e7eb}
        .srow:last-child{border-bottom:none}
        .srow.sub{color:#4b5563}.srow.tax{color:#b45309}
        .srow.net{font-size:14px;font-weight:800;color:#1e3a8a;border-top:2px solid #1e3a8a;padding-top:7px;margin-top:5px}
        .srow.cash{color:#16a34a;font-weight:600}.srow.credit{color:#dc2626;font-weight:600}
        .footer{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding-top:12px;border-top:1px dashed #d1d5db}
        .note{font-size:10.5px;color:#6b7280;line-height:1.7}
        .sign{text-align:right;font-size:11px;color:#6b7280}
        .sig-line{margin-top:32px;border-top:1px solid #9ca3af;padding-top:4px;font-size:11px;font-weight:700;color:#374151}
        @media print{.page{padding:12px 16px}}
      </style>
    </head><body><div class="page">
      <div class="lh">
        <div class="lh-left">
          <div class="co-name">${branchName}</div>
          ${branchGst ? `<div class="co-gstin">GSTIN: ${branchGst}</div>` : ""}
        </div>
        <div class="lh-right"><div class="inv-title">TAX INVOICE <span style="font-size:12px;font-weight:400;color:#9ca3af">(Reprint)</span></div></div>
      </div>
      <div class="bill-strip">
        <span>Bill No: <span class="bno">#${bill.billNo}</span><span class="sale-badge">${stLabel}</span></span>
        <span>Date: ${bill.billDate?.split("T")[0] ?? ""}</span>
      </div>
      <div class="party-row">
        <div class="party-cell">
          <div class="ph">Bill To</div>
          <div class="pname">${bill.customerName || "Cash Customer"}</div>
          <div class="pinfo">Type: ${bill.customerType}${bill.locationName ? `<br>Location: ${bill.locationName}` : ""}</div>
        </div>
        <div class="party-cell">
          <div class="ph">Invoice Details</div>
          <div class="pinfo" style="line-height:2">
            <b>Bill No:</b> #${bill.billNo}<br>
            <b>Date:</b> ${bill.billDate?.split("T")[0] ?? ""}
          </div>
        </div>
      </div>
      <table>
        <thead><tr>
          <th class="tc" style="width:32px">#</th>
          <th style="text-align:left">Item Description</th>
          <th class="tr">Qty</th><th class="tr">Rate</th>
          ${hasGst ? '<th class="tr">Taxable</th><th class="tc">GST%</th><th class="tr">Tax Amt</th>' : ""}
          <th class="tr">Amount</th>
        </tr></thead>
        <tbody>${itemRows}</tbody>
        <tfoot>
          <tr style="background:#f1f5f9">
            <td colspan="${colSpan - 1}" class="tr bd" style="font-weight:600;color:#374151">Sub-total</td>
            <td class="tr bd fw">₹${f(bill.subtotal)}</td>
          </tr>
          ${hasGst && bill.taxAmount > 0 ? `<tr style="background:#fffbeb">
            <td colspan="${colSpan - 1}" class="tr bd si">Total GST</td>
            <td class="tr bd" style="color:#b45309;font-weight:600">₹${f(bill.taxAmount)}</td>
          </tr>` : ""}
          ${adjHTML}
        </tfoot>
      </table>
      <div class="summary-row">
        <div style="flex:1;padding:10px 14px;font-size:11px;color:#6b7280;border:1px solid #d1d5db;border-top:none;border-right:none">
          ${bill.narration ? `<b>Narration:</b> ${bill.narration}` : ""}
        </div>
        <div class="summary-box">
          <div class="srow sub"><span>Sub-total</span><span>₹${f(bill.subtotal)}</span></div>
          ${hasGst && bill.taxAmount > 0 ? `<div class="srow tax"><span>Total GST</span><span>₹${f(bill.taxAmount)}</span></div>` : ""}
          <div class="srow net"><span>Net Bill Amount</span><span>₹${f(netAmt)}</span></div>
          ${cashPaidN > 0 ? `<div class="srow cash"><span>Cash Paid</span><span>₹${f(cashPaidN)}</span></div>` : ""}
          ${creditAmt > 0 ? `<div class="srow credit"><span>Balance Due</span><span>₹${f(creditAmt)}</span></div>` : ""}
        </div>
      </div>
      <div class="footer">
        <div class="note">Thank you for your business.<br>This is a computer-generated invoice.<br>E&amp;OE — Errors &amp; Omissions Excepted.</div>
        <div class="sign"><div class="sig-line">Authorised Signatory</div></div>
      </div>
    </div><script>window.onload=function(){window.print();window.onafterprint=function(){window.close();}}<\/script></body></html>`);
    w.document.close();
  };

  const reprintBill = async (billId: number) => {
    setReprinting(billId);
    try {
      const res = await inventoryApi.getSaleBill(billId, branchId);
      const bill: inventoryApi.SaleBillResult = (res as any).data ?? res;
      printSavedBill(bill);
    } catch (err: any) {
      Swal.fire("Error!", err.message || "Failed to load bill for reprint.", "error");
    } finally { setReprinting(null); }
  };

  const handlePost = async () => {
    if (!selected.size) { Swal.fire("Select Bills", "Select at least one bill to post.", "warning"); return; }
    const result = await Swal.fire({
      title: "Post Bills?",
      text: `Post ${selected.size} selected bill(s) as Stock Sale vouchers on ${postingDate}?`,
      icon: "question", showCancelButton: true, confirmButtonColor: "#3b82f6", confirmButtonText: "Post",
    });
    if (!result.isConfirmed) return;
    setPosting(true);
    try {
      const dto = { BranchId: branchId, BillIds: Array.from(selected), VoucherDate: postingDate };
      const res = await inventoryApi.postSaleBills(dto);
      await Swal.fire({ icon: "success", title: "Posted!", text: (res as any).message || `${selected.size} bill(s) posted as vouchers.`, confirmButtonColor: "#3b82f6" });
      fetchBills();
    } catch (err: any) {
      Swal.fire("Error!", err.message || "Failed to post.", "error");
    } finally { setPosting(false); }
  };

  const selectedTotal = unpostedBills.filter(b => selected.has(b.id)).reduce((s, b) => s + b.totalamount, 0);
  const pendingValue = unpostedBills.reduce((s, b) => s + b.totalamount, 0);

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 sm:p-6">
        <div className="w-full space-y-5">

          {/* Header */}
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 rounded-xl shadow-lg px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <CheckSquare className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Bill Posting</h1>
                <p className="text-blue-100 text-sm">Post unposted sale bills as stock sale vouchers</p>
              </div>
            </div>
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </div>

          {/* Stat tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow border border-yellow-200 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-yellow-600 uppercase tracking-wider">Unposted Bills</p>
                  <p className="text-3xl font-bold text-yellow-700 mt-1">{unpostedBills.length}</p>
                  <p className="text-xs text-gray-400 mt-1">in selected period</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow border border-blue-200 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Pending Value</p>
                  <p className="text-2xl font-bold text-blue-700 mt-1">₹{fmt(pendingValue)}</p>
                  <p className="text-xs text-gray-400 mt-1">total unposted amount</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow border border-green-200 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-green-600 uppercase tracking-wider">Posted Vouchers</p>
                  <p className="text-3xl font-bold text-green-700 mt-1">{postedBills.length}</p>
                  <p className="text-xs text-gray-400 mt-1">in selected period</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Filter bar */}
          <div className="bg-white rounded-xl shadow border border-gray-200 p-5">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">From Date</label>
                <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
                  className="px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">To Date</label>
                <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
                  className="px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm" />
              </div>
              <div className="w-48">
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Location Filter</label>
                <Select options={locations} value={locations.find(l => l.value === locationFilter) || null}
                  onChange={o => setLocationFilter(o?.value || 0)} isClearable placeholder="All locations"
                  styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Voucher Posting Date</label>
                <input type="date" value={postingDate} max={workingDate} onChange={e => setPostingDate(e.target.value)}
                  className="px-3 py-2.5 border-2 border-blue-200 rounded-lg focus:border-blue-500 outline-none text-sm bg-blue-50" />
              </div>
              <button onClick={fetchBills} disabled={loading}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-sm transition-all shadow-sm disabled:opacity-50">
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
              </button>
              {selected.size > 0 && (
                <button onClick={handlePost} disabled={posting}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-lg font-semibold text-sm transition-all shadow-md disabled:opacity-50">
                  {posting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <CheckSquare className="w-4 h-4" />}
                  Post {selected.size} Bill(s) · ₹{fmt(selectedTotal)}
                </button>
              )}
            </div>
          </div>

          {/* Unposted bills table */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border-b border-gray-200 px-5 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-yellow-700 uppercase tracking-wider">Unposted Bills ({unpostedBills.length})</h2>
              {unpostedBills.length > 0 && (
                <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-gray-600 hover:text-yellow-700">
                  <input type="checkbox" checked={selected.size === unpostedBills.length && unpostedBills.length > 0} onChange={toggleAll} className="w-4 h-4 accent-yellow-600" />
                  Select All
                </label>
              )}
            </div>
            {loading ? (
              <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-yellow-600" /></div>
            ) : unpostedBills.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">All bills in this period are posted.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2.5 text-center border-b border-gray-200 w-10"></th>
                      {["BILL NO.", "DATE", "CUSTOMER TYPE", "CUSTOMER", "SUBTOTAL", ...(allowGst ? ["TAX"] : []), "TOTAL", ""].map((h, i) => (
                        <th key={i} className="px-3 py-2.5 text-left font-semibold text-gray-600 border border-gray-200 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {unpostedBills.map(b => (
                      <tr key={b.id} onClick={() => toggleSelect(b.id)}
                        className={`cursor-pointer transition-colors ${selected.has(b.id) ? "bg-yellow-50 hover:bg-yellow-100" : "hover:bg-gray-50"}`}>
                        <td className="px-3 py-2.5 text-center border border-gray-200">
                          <input type="checkbox" readOnly checked={selected.has(b.id)} className="w-4 h-4 accent-yellow-600 cursor-pointer" />
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-gray-700 border border-gray-200">#{b.billno}</td>
                        <td className="px-3 py-2.5 text-gray-600 border border-gray-200 whitespace-nowrap">{b.billdate.split("T")[0]}</td>
                        <td className="px-3 py-2.5 border border-gray-200">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${b.customertype === "Cash" ? "bg-gray-100 text-gray-600" : "bg-blue-100 text-blue-700"}`}>{b.customertype}</span>
                        </td>
                        <td className="px-3 py-2.5 text-gray-700 border border-gray-200">{b.customername || "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-gray-700 border border-gray-200">₹{fmt(b.subtotal)}</td>
                        {allowGst && <td className="px-3 py-2.5 text-right font-mono text-orange-600 border border-gray-200">₹{fmt(b.taxamount)}</td>}
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-blue-700 border border-gray-200">₹{fmt(b.totalamount)}</td>
                        <td className="px-3 py-2.5 border border-gray-200" onClick={e => e.stopPropagation()}>
                          <button onClick={() => reprintBill(b.id)} disabled={reprinting === b.id}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded disabled:opacity-50 transition-all">
                            {reprinting === b.id ? <div className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" /> : <Printer className="w-3 h-3" />}
                            Reprint
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Posted bills table */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-200 px-5 py-3">
              <h2 className="text-sm font-bold text-green-700 uppercase tracking-wider">Posted Bills ({postedBills.length})</h2>
            </div>
            {postedBills.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No posted bills in this period.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      {["BILL NO.", "DATE", "CUSTOMER TYPE", "CUSTOMER", "SUBTOTAL", ...(allowGst ? ["TAX"] : []), "TOTAL", "VOUCHER NO.", ""].map((h, i) => (
                        <th key={i} className="px-3 py-2.5 text-left font-semibold text-gray-600 border border-gray-200 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {postedBills.map(b => (
                      <tr key={b.id} className="hover:bg-gray-50">
                        <td className="px-3 py-2.5 font-mono font-semibold text-gray-700 border border-gray-200">#{b.billno}</td>
                        <td className="px-3 py-2.5 text-gray-600 border border-gray-200 whitespace-nowrap">{b.billdate.split("T")[0]}</td>
                        <td className="px-3 py-2.5 border border-gray-200">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${b.customertype === "Cash" ? "bg-gray-100 text-gray-600" : "bg-blue-100 text-blue-700"}`}>{b.customertype}</span>
                        </td>
                        <td className="px-3 py-2.5 text-gray-700 border border-gray-200">{b.customername || "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-gray-700 border border-gray-200">₹{fmt(b.subtotal)}</td>
                        {allowGst && <td className="px-3 py-2.5 text-right font-mono text-orange-600 border border-gray-200">₹{fmt(b.taxamount)}</td>}
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-green-700 border border-gray-200">₹{fmt(b.totalamount)}</td>
                        <td className="px-3 py-2.5 font-mono text-green-700 font-semibold border border-gray-200">
                          {b.voucherid ? `#${b.voucherid}` : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-3 py-2.5 border border-gray-200">
                          <button onClick={() => reprintBill(b.id)} disabled={reprinting === b.id}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded disabled:opacity-50 transition-all">
                            {reprinting === b.id ? <div className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" /> : <Printer className="w-3 h-3" />}
                            Reprint
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>
    } />
  );
};

export default BillPosting;
