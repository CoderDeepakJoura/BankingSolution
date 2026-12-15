import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, TrendingUp, Search, Printer, FileSpreadsheet, FileText } from "lucide-react";
import DatePicker from "../../../components/DatePicker";
import { getSessionFromDate } from "../../../utils/sessionUtils";
import commonservice from "../../../services/common/commonservice";
import * as inventoryReportApi from "../../../services/inventoryReportApi";
import * as inventoryApi from "../../../services/inventoryApi";
import { exportToExcel, exportToPdf, ExportConfig, ExportRow } from "../../../utils/reportExport";
import Select from "react-select";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQty = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const fmtDate = (iso: string) => { const [y, m, d] = iso.split("T")[0].split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB"); };
const sel = {
  control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }),
  menuPortal: (b: object) => ({ ...b, zIndex: 9999 }),
};

export default function SaleReport() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchTitle = user.branch_name ?? user.branchCode ?? "Branch";
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [locationId, setLocationId] = useState(0);
  const [groupId, setGroupId] = useState(0);
  const [itemId, setItemId] = useState(0);
  const [gstType, setGstType] = useState<string | undefined>(undefined);
  const [gstRate, setGstRate] = useState<number | undefined>(undefined);
  const [consolidate, setConsolidate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<inventoryReportApi.StockTransactionRow[]>([]);
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);
  const [groups, setGroups] = useState<inventoryApi.StockGroup[]>([]);
  const [items, setItems] = useState<inventoryApi.ItemMaster[]>([]);
  const [gstRates, setGstRates] = useState<number[]>([]);

  useEffect(() => {
    Promise.all([inventoryApi.getLocations(branchId), inventoryApi.getStockGroups(branchId), inventoryApi.getItems(branchId), inventoryReportApi.getDistinctGstRates(branchId)])
      .then(([l, g, i, r]) => { setLocations(l.data || []); setGroups(g.data || []); setItems(i.data || []); setGstRates(r.data || []); }).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getTransactionReport(branchId, 65, fromDate, toDate, locationId, groupId, itemId, 0, gstType, consolidate, gstRate);
      setRows(res.data || []);
      if (!(res.data?.length)) Swal.fire("Info", "No data found.", "info");
    } catch (e: unknown) {
      Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error");
    } finally { setLoading(false); }
  };

  const totals = { qty: rows.reduce((s, r) => s + r.qty, 0), taxable: rows.reduce((s, r) => s + r.taxable, 0), cgst: rows.reduce((s, r) => s + r.cgst, 0), sgst: rows.reduce((s, r) => s + r.sgst, 0), igst: rows.reduce((s, r) => s + r.igst, 0), total: rows.reduce((s, r) => s + r.total, 0) };

  const buildExportRows = (): ExportRow[] => {
    const out: ExportRow[] = [];
    out.push({ style: "info", cells: [`From: ${fromDate}  To: ${toDate}${consolidate ? "  (Consolidated)" : ""}`], spanFirst: 1 });
    if (!consolidate) {
      rows.forEach(r => out.push({ cells: [fmtDate(r.date), String(r.voucherNo), r.party, r.stockGroup, r.item, r.hsnCode, r.unit, fmtQty(r.qty), fmt(r.rate), fmt(r.taxable), fmt(r.gstRate), fmt(r.cgst), fmt(r.sgst), fmt(r.igst), fmt(r.total)] }));
    } else {
      rows.forEach(r => out.push({ cells: [r.stockGroup, r.item, r.hsnCode, r.unit, fmtQty(r.qty), fmt(r.rate), fmt(r.taxable), fmt(r.gstRate), fmt(r.cgst), fmt(r.sgst), fmt(r.igst), fmt(r.total)] }));
    }
    out.push({ style: "total", cells: !consolidate ? ["", "", "", "", "", "", "Total", fmtQty(totals.qty), "", fmt(totals.taxable), "", fmt(totals.cgst), fmt(totals.sgst), fmt(totals.igst), fmt(totals.total)] : ["", "", "", "Total", fmtQty(totals.qty), "", fmt(totals.taxable), "", fmt(totals.cgst), fmt(totals.sgst), fmt(totals.igst), fmt(totals.total)] });
    return out;
  };

  const cols = !consolidate
    ? [{ header: "Date" }, { header: "Voucher" }, { header: "Customer" }, { header: "Group" }, { header: "Item" }, { header: "HSN" }, { header: "Unit" }, { header: "Qty", align: "right" as const }, { header: "Rate", align: "right" as const }, { header: "Taxable", align: "right" as const }, { header: "GST%", align: "right" as const }, { header: "CGST", align: "right" as const }, { header: "SGST", align: "right" as const }, { header: "IGST", align: "right" as const }, { header: "Total", align: "right" as const }]
    : [{ header: "Group" }, { header: "Item" }, { header: "HSN" }, { header: "Unit" }, { header: "Qty", align: "right" as const }, { header: "Rate", align: "right" as const }, { header: "Taxable", align: "right" as const }, { header: "GST%", align: "right" as const }, { header: "CGST", align: "right" as const }, { header: "SGST", align: "right" as const }, { header: "IGST", align: "right" as const }, { header: "Total", align: "right" as const }];

  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const grpOpts = [{ value: 0, label: "All Groups" }, ...groups.map(g => ({ value: g.id, label: g.name }))];
  const itemOpts = [{ value: 0, label: "All Items" }, ...items.filter(i => !groupId || i.stockgroupid === groupId).map(i => ({ value: i.id, label: i.name }))];
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = [
    `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}`,
    `Location: ${locationId > 0 ? (locations.find(l => l.id === locationId)?.name ?? "All") : "All Locations"}`,
    groupId > 0 ? `Group: ${groups.find(g => g.id === groupId)?.name}` : null,
    itemId > 0 ? `Item: ${items.find(i => i.id === itemId)?.name}` : null,
    gstType ? `GST Type: ${gstType}` : null,
    gstRate != null ? `GST: ${gstRate}%` : null,
    consolidate ? "Consolidated" : null,
  ].filter(Boolean).join("  |  ");

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-violet-50 p-4">
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <TrendingUp size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Sale Report</h1>
            <p className="text-blue-100 text-xs">Item wise / Consolidated sale transactions</p>
          </div>
          <div className="ml-auto flex gap-2">
            {rows.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Sale Report", filterSummary, fileName: `sale-report-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Sale Report", filterSummary, fileName: `sale-report-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Location</label><Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Stock Group</label><Select options={grpOpts} value={grpOpts.find(o => o.value === groupId)} onChange={o => { setGroupId(o?.value ?? 0); setItemId(0); }} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Item</label><Select options={itemOpts} value={itemOpts.find(o => o.value === itemId)} onChange={o => setItemId(o?.value ?? 0)} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">GST Type</label><Select options={[{ value: "", label: "All" }, { value: "CGST+SGST", label: "CGST+SGST" }, { value: "IGST", label: "IGST" }]} value={{ value: gstType ?? "", label: gstType || "All" }} onChange={o => setGstType(o?.value || undefined)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">GST %</label><Select options={[{ value: -1, label: "All GST %" }, ...gstRates.map(r => ({ value: r, label: `${r}%` }))]} value={gstRate !== undefined ? { value: gstRate, label: `${gstRate}%` } : { value: -1, label: "All GST %" }} onChange={o => setGstRate(o && o.value >= 0 ? o.value : undefined)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
          </div>
          <div className="flex items-center gap-4 mt-3">
            <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-gray-700">
              <input type="checkbox" checked={consolidate} onChange={e => setConsolidate(e.target.checked)} className="rounded" />
              Consolidated (Item Wise Summary)
            </label>
            <button onClick={handleSearch} disabled={loading} className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-60">
              <Search size={15} /> {loading ? "Loading..." : "Show Report"}
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-blue-600 text-white sticky top-0 z-10">
                    <th className="border border-blue-500 px-2 py-2 text-left">#</th>
                    {!consolidate && <th className="border border-blue-500 px-2 py-2 text-left">Date</th>}
                    {!consolidate && <th className="border border-blue-500 px-2 py-2 text-left">Voucher</th>}
                    {!consolidate && <th className="border border-blue-500 px-2 py-2 text-left">Customer</th>}
                    <th className="border border-blue-500 px-2 py-2 text-left">Group</th>
                    <th className="border border-blue-500 px-2 py-2 text-left">Item</th>
                    <th className="border border-blue-500 px-2 py-2 text-left">HSN</th>
                    <th className="border border-blue-500 px-2 py-2 text-left">Unit</th>
                    {!consolidate && <th className="border border-blue-500 px-2 py-2 text-left">Location</th>}
                    <th className="border border-blue-500 px-2 py-2 text-right">Qty</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">Rate</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">Taxable</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">GST%</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">CGST</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">SGST</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">IGST</th>
                    <th className="border border-blue-500 px-2 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-blue-50"}>
                      <td className="border border-gray-200 px-2 py-1 text-gray-500">{i + 1}</td>
                      {!consolidate && <td className="border border-gray-200 px-2 py-1">{fmtDate(r.date)}</td>}
                      {!consolidate && <td className="border border-gray-200 px-2 py-1 text-center">{r.voucherNo}</td>}
                      {!consolidate && <td className="border border-gray-200 px-2 py-1">{r.party}</td>}
                      <td className="border border-gray-200 px-2 py-1">{r.stockGroup}</td>
                      <td className="border border-gray-200 px-2 py-1 font-medium">{r.item}</td>
                      <td className="border border-gray-200 px-2 py-1 text-gray-500">{r.hsnCode}</td>
                      <td className="border border-gray-200 px-2 py-1 text-gray-500">{r.unit}</td>
                      {!consolidate && <td className="border border-gray-200 px-2 py-1 text-gray-500">{r.location}</td>}
                      <td className="border border-gray-200 px-2 py-1 text-right">{fmtQty(r.qty)}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right">{fmt(r.rate)}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right">{fmt(r.taxable)}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right text-gray-500">{fmt(r.gstRate)}%</td>
                      <td className="border border-gray-200 px-2 py-1 text-right">{r.cgst > 0 ? fmt(r.cgst) : "—"}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right">{r.sgst > 0 ? fmt(r.sgst) : "—"}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right">{r.igst > 0 ? fmt(r.igst) : "—"}</td>
                      <td className="border border-gray-200 px-2 py-1 text-right font-medium">{fmt(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-blue-700 text-white font-bold sticky bottom-0">
                    <td colSpan={!consolidate ? 9 : 5} className="border border-blue-600 px-2 py-2 text-right">Total</td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmtQty(totals.qty)}</td>
                    <td className="border border-blue-600 px-2 py-2"></td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmt(totals.taxable)}</td>
                    <td className="border border-blue-600 px-2 py-2"></td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmt(totals.cgst)}</td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmt(totals.sgst)}</td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmt(totals.igst)}</td>
                    <td className="border border-blue-600 px-2 py-2 text-right">{fmt(totals.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="px-4 py-2 bg-gray-50 border-t text-xs text-gray-500">{rows.length} row{rows.length !== 1 ? "s" : ""}</div>
          </div>
        )}
      </div>
    } />
  );
}
