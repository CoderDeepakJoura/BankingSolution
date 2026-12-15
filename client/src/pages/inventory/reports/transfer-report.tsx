import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, ArrowRightLeft, Search, Printer, FileSpreadsheet, FileText } from "lucide-react";
import DatePicker from "../../../components/DatePicker";
import { getSessionFromDate } from "../../../utils/sessionUtils";
import commonservice from "../../../services/common/commonservice";
import * as inventoryReportApi from "../../../services/inventoryReportApi";
import * as inventoryApi from "../../../services/inventoryApi";
import { exportToExcel, exportToPdf, ExportRow } from "../../../utils/reportExport";
import Select from "react-select";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQty = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const fmtDate = (iso: string) => { const [y, m, d] = iso.split("T")[0].split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB"); };
const sel = {
  control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }),
  menuPortal: (b: object) => ({ ...b, zIndex: 9999 }),
};

export default function TransferReport() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchTitle = user.branch_name ?? user.branchCode ?? "Branch";
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [fromLocId, setFromLocId] = useState(0);
  const [toLocId, setToLocId] = useState(0);
  const [groupId, setGroupId] = useState(0);
  const [itemId, setItemId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<inventoryReportApi.StockTransferRow[]>([]);
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);
  const [groups, setGroups] = useState<inventoryApi.StockGroup[]>([]);
  const [items, setItems] = useState<inventoryApi.ItemMaster[]>([]);

  useEffect(() => {
    Promise.all([inventoryApi.getLocations(branchId), inventoryApi.getStockGroups(branchId), inventoryApi.getItems(branchId)])
      .then(([l, g, i]) => { setLocations(l.data || []); setGroups(g.data || []); setItems(i.data || []); }).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getTransferReport(branchId, fromDate, toDate, fromLocId, toLocId, groupId, itemId);
      setRows(res.data || []);
      if (!(res.data?.length)) Swal.fire("Info", "No transfer data found.", "info");
    } catch (e: unknown) { Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error"); }
    finally { setLoading(false); }
  };

  const totals = { qty: rows.reduce((s, r) => s + r.qty, 0), value: rows.reduce((s, r) => s + r.value, 0) };

  const buildExportRows = (): ExportRow[] => [
    { style: "info", cells: [`From: ${fromDate}  To: ${toDate}`], spanFirst: 1 },
    ...rows.map(r => ({ cells: [fmtDate(r.date), String(r.voucherNo), r.fromLocation, r.toLocation, r.stockGroup, r.item, r.unit, fmtQty(r.qty), fmt(r.fifoCost), fmt(r.value)] })),
    { style: "total", cells: ["", "", "", "", "", "", "Total", fmtQty(totals.qty), "", fmt(totals.value)] },
  ];

  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const grpOpts = [{ value: 0, label: "All Groups" }, ...groups.map(g => ({ value: g.id, label: g.name }))];
  const itemOpts = [{ value: 0, label: "All Items" }, ...items.filter(i => !groupId || i.stockgroupid === groupId).map(i => ({ value: i.id, label: i.name }))];
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = [
    `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}`,
    `From: ${fromLocId > 0 ? (locations.find(l => l.id === fromLocId)?.name ?? "All") : "All Locations"}`,
    `To: ${toLocId > 0 ? (locations.find(l => l.id === toLocId)?.name ?? "All") : "All Locations"}`,
    groupId > 0 ? `Group: ${groups.find(g => g.id === groupId)?.name}` : null,
    itemId > 0 ? `Item: ${items.find(i => i.id === itemId)?.name}` : null,
  ].filter(Boolean).join("  |  ");

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-violet-50 to-indigo-50 p-4">
        <div className="bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <ArrowRightLeft size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Stock Transfer Report</h1>
            <p className="text-purple-100 text-xs">Inter-location stock transfer details with cost valuation</p>
          </div>
          <div className="ml-auto flex gap-2">
            {rows.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Stock Transfer Report", filterSummary, fileName: `transfer-report-${fromDate}-${toDate}`, landscape: true }, columns: [{ header: "Date" }, { header: "Voucher" }, { header: "From Location" }, { header: "To Location" }, { header: "Group" }, { header: "Item" }, { header: "Unit" }, { header: "Qty", align: "right" }, { header: "WAC Cost", align: "right" }, { header: "Value", align: "right" }], rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Stock Transfer Report", filterSummary, fileName: `transfer-report-${fromDate}-${toDate}`, landscape: true }, columns: [{ header: "Date" }, { header: "Voucher" }, { header: "From Location" }, { header: "To Location" }, { header: "Group" }, { header: "Item" }, { header: "Unit" }, { header: "Qty", align: "right" }, { header: "WAC Cost", align: "right" }, { header: "Value", align: "right" }], rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Location</label><Select options={locOpts} value={locOpts.find(o => o.value === fromLocId)} onChange={o => setFromLocId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Location</label><Select options={locOpts} value={locOpts.find(o => o.value === toLocId)} onChange={o => setToLocId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Stock Group</label><Select options={grpOpts} value={grpOpts.find(o => o.value === groupId)} onChange={o => { setGroupId(o?.value ?? 0); setItemId(0); }} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Item</label><Select options={itemOpts} value={itemOpts.find(o => o.value === itemId)} onChange={o => setItemId(o?.value ?? 0)} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
          </div>
          <div className="mt-3">
            <button onClick={handleSearch} disabled={loading} className="flex items-center gap-2 px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium disabled:opacity-60"><Search size={15} /> {loading ? "Loading..." : "Show Report"}</button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead><tr className="bg-purple-600 text-white sticky top-0 z-10">
                  <th className="border border-purple-500 px-2 py-2 text-left">#</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">Date</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">Voucher</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">From Location</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">To Location</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">Group</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">Item</th>
                  <th className="border border-purple-500 px-2 py-2 text-left">Unit</th>
                  <th className="border border-purple-500 px-2 py-2 text-right">Qty</th>
                  <th className="border border-purple-500 px-2 py-2 text-right">WAC Cost</th>
                  <th className="border border-purple-500 px-2 py-2 text-right">Value</th>
                </tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-purple-50"}>
                    <td className="border border-gray-200 px-2 py-1 text-gray-500">{i + 1}</td>
                    <td className="border border-gray-200 px-2 py-1">{fmtDate(r.date)}</td>
                    <td className="border border-gray-200 px-2 py-1 text-center">{r.voucherNo}</td>
                    <td className="border border-gray-200 px-2 py-1">{r.fromLocation}</td>
                    <td className="border border-gray-200 px-2 py-1">{r.toLocation}</td>
                    <td className="border border-gray-200 px-2 py-1">{r.stockGroup}</td>
                    <td className="border border-gray-200 px-2 py-1 font-medium">{r.item}</td>
                    <td className="border border-gray-200 px-2 py-1 text-gray-500">{r.unit}</td>
                    <td className="border border-gray-200 px-2 py-1 text-right">{fmtQty(r.qty)}</td>
                    <td className="border border-gray-200 px-2 py-1 text-right text-gray-600">{fmt(r.fifoCost)}</td>
                    <td className="border border-gray-200 px-2 py-1 text-right font-medium">{fmt(r.value)}</td>
                  </tr>
                ))}</tbody>
                <tfoot><tr className="bg-purple-700 text-white font-bold sticky bottom-0">
                  <td colSpan={8} className="border border-purple-600 px-2 py-2 text-right">Total</td>
                  <td className="border border-purple-600 px-2 py-2 text-right">{fmtQty(totals.qty)}</td>
                  <td className="border border-purple-600 px-2 py-2"></td>
                  <td className="border border-purple-600 px-2 py-2 text-right">{fmt(totals.value)}</td>
                </tr></tfoot>
              </table>
            </div>
            <div className="px-4 py-2 bg-gray-50 border-t text-xs text-gray-500">{rows.length} rows</div>
          </div>
        )}
      </div>
    } />
  );
}
