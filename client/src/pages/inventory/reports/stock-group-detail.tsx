import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, Layers, Search, Printer, FileSpreadsheet, FileText, ChevronDown, ChevronRight } from "lucide-react";
import DatePicker from "../../../components/DatePicker";
import { getSessionFromDate } from "../../../utils/sessionUtils";
import commonservice from "../../../services/common/commonservice";
import * as inventoryReportApi from "../../../services/inventoryReportApi";
import * as inventoryApi from "../../../services/inventoryApi";
import { exportToExcel, exportToPdf, ExportRow } from "../../../utils/reportExport";
import Select from "react-select";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQty = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const sel = { control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }) };

const VALUATION_OPTIONS = [
  { value: "LastPurchaseRate", label: "Last Purchase Rate" },
  { value: "WeightedAverage", label: "Weighted Average Cost" },
  { value: "FIFO", label: "FIFO" },
];

type ItemRow = inventoryReportApi.StockGroupDetailItem;

const inQty  = (i: ItemRow) => i.purchase.qty + i.saleReturn.qty + i.stockIn.qty;
const inVal  = (i: ItemRow) => i.purchase.amount + i.saleReturn.amount + i.stockIn.amount;
const outQty = (i: ItemRow) => i.sale.qty + i.purchaseReturn.qty + i.stockOut.qty;
const outVal = (i: ItemRow) => i.sale.amount + i.purchaseReturn.amount + i.stockOut.amount;

export default function StockGroupDetail() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [locationId, setLocationId] = useState(0);
  const [groupId, setGroupId] = useState(0);
  const [valuation, setValuation] = useState("WeightedAverage");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<inventoryReportApi.StockGroupDetail[]>([]);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);
  const [groups, setGroups] = useState<inventoryApi.StockGroup[]>([]);

  useEffect(() => {
    Promise.all([inventoryApi.getLocations(branchId), inventoryApi.getStockGroups(branchId)])
      .then(([l, g]) => { setLocations(l.data || []); setGroups(g.data || []); }).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getStockGroupDetail(branchId, fromDate, toDate, locationId, groupId, valuation);
      const rows = res.data || [];
      setData(rows);
      setExpanded(new Set(rows.map((_: inventoryReportApi.StockGroupDetail, i: number) => i)));
      if (!rows.length) Swal.fire("Info", "No stock data found.", "info");
    } catch (e: unknown) { Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error"); }
    finally { setLoading(false); }
  };

  const grandTotals = {
    openQty: data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + i.opening.qty, 0), 0),
    openVal: data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + i.opening.amount, 0), 0),
    inQty:   data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + inQty(i), 0), 0),
    inVal:   data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + inVal(i), 0), 0),
    outQty:  data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + outQty(i), 0), 0),
    outVal:  data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + outVal(i), 0), 0),
    closeQty: data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + i.closing.qty, 0), 0),
    closeVal: data.reduce((s, g) => s + g.items.reduce((ss, i) => ss + i.closing.amount, 0), 0),
  };

  const buildExportRows = (): ExportRow[] => {
    const rows: ExportRow[] = [
      { style: "info", cells: [`From: ${fromDate}  To: ${toDate}  Valuation: ${valuation}`], spanFirst: 1 },
      { style: "group", cells: ["Group / Item", "Unit", "Open Qty", "Open Value", "In Qty", "In Value", "Out Qty", "Out Value", "Close Qty", "Close Value"] },
    ];
    data.forEach(g => {
      const gt = g.groupTotal;
      rows.push({ style: "subtotal", cells: [g.groupName, "", fmtQty(gt.opening.qty), fmt(gt.opening.amount), fmtQty(inQty(gt)), fmt(inVal(gt)), fmtQty(outQty(gt)), fmt(outVal(gt)), fmtQty(gt.closing.qty), fmt(gt.closing.amount)] });
      g.items.forEach(i => rows.push({ cells: [`  ${i.item}`, i.unit, fmtQty(i.opening.qty), fmt(i.opening.amount), fmtQty(inQty(i)), fmt(inVal(i)), fmtQty(outQty(i)), fmt(outVal(i)), fmtQty(i.closing.qty), fmt(i.closing.amount)] }));
    });
    rows.push({ style: "total", cells: ["Grand Total", "", fmtQty(grandTotals.openQty), fmt(grandTotals.openVal), fmtQty(grandTotals.inQty), fmt(grandTotals.inVal), fmtQty(grandTotals.outQty), fmt(grandTotals.outVal), fmtQty(grandTotals.closeQty), fmt(grandTotals.closeVal)] });
    return rows;
  };

  const cols = [{ header: "Group / Item" }, { header: "Unit" }, { header: "Open Qty", align: "right" as const }, { header: "Open Value", align: "right" as const }, { header: "In Qty", align: "right" as const }, { header: "In Value", align: "right" as const }, { header: "Out Qty", align: "right" as const }, { header: "Out Value", align: "right" as const }, { header: "Close Qty", align: "right" as const }, { header: "Close Value", align: "right" as const }];

  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const grpOpts = [{ value: 0, label: "All Groups" }, ...groups.map(g => ({ value: g.id, label: g.name }))];
  const valOpt = VALUATION_OPTIONS.find(o => o.value === valuation);

  const toggleGroup = (i: number) => setExpanded(prev => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; });

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-cyan-50 to-sky-50 p-4">
        <div className="bg-gradient-to-r from-teal-600 via-cyan-600 to-sky-600 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <Layers size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Stock Group Detail Report</h1>
            <p className="text-teal-100 text-xs">Group-wise opening, in, out, and closing stock with valuation</p>
          </div>
          <div className="ml-auto flex gap-2">
            {data.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: "Stock Group Detail", reportTitle: `Stock Group Detail  ${fromDate} to ${toDate}`, fileName: `stock-group-detail-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: "Stock Group Detail", reportTitle: `Stock Group Detail  ${fromDate} to ${toDate}`, fileName: `stock-group-detail-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Location</label><Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Stock Group</label><Select options={grpOpts} value={grpOpts.find(o => o.value === groupId)} onChange={o => setGroupId(o?.value ?? 0)} styles={sel} isSearchable /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Valuation Method</label><Select options={VALUATION_OPTIONS} value={valOpt} onChange={o => setValuation(o?.value ?? "WeightedAverage")} styles={sel} isSearchable={false} /></div>
            <div><button onClick={handleSearch} disabled={loading} className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium disabled:opacity-60"><Search size={15} /> {loading ? "Loading..." : "Show Report"}</button></div>
          </div>
        </div>

        {data.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead><tr className="bg-teal-600 text-white sticky top-0 z-10">
                  <th className="border border-teal-500 px-2 py-2 text-left">Group / Item</th>
                  <th className="border border-teal-500 px-2 py-2 text-left">Unit</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Open Qty</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Open Value</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">In Qty</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">In Value</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Out Qty</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Out Value</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Close Qty</th>
                  <th className="border border-teal-500 px-2 py-2 text-right">Close Value</th>
                </tr></thead>
                <tbody>
                  {data.map((g, gi) => {
                    const gt = g.groupTotal;
                    const isExp = expanded.has(gi);
                    return (
                      <React.Fragment key={gi}>
                        <tr className="bg-teal-50 cursor-pointer hover:bg-teal-100 font-semibold" onClick={() => toggleGroup(gi)}>
                          <td className="border border-gray-200 px-2 py-1.5 flex items-center gap-1 text-teal-800">{isExp ? <ChevronDown size={12} /> : <ChevronRight size={12} />}{g.groupName}</td>
                          <td className="border border-gray-200 px-2 py-1.5"></td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right">{fmtQty(gt.opening.qty)}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right">{fmt(gt.opening.amount)}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-green-700">{fmtQty(inQty(gt))}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-green-700">{fmt(inVal(gt))}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-red-700">{fmtQty(outQty(gt))}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-red-700">{fmt(outVal(gt))}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-teal-700">{fmtQty(gt.closing.qty)}</td>
                          <td className="border border-gray-200 px-2 py-1.5 text-right text-teal-700 font-bold">{fmt(gt.closing.amount)}</td>
                        </tr>
                        {isExp && g.items.map((item, ii) => (
                          <tr key={ii} className={ii % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                            <td className="border border-gray-200 px-2 py-1 pl-6">{item.item}</td>
                            <td className="border border-gray-200 px-2 py-1 text-gray-500">{item.unit}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right">{fmtQty(item.opening.qty)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right">{fmt(item.opening.amount)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right text-green-600">{fmtQty(inQty(item))}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right text-green-600">{fmt(inVal(item))}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right text-red-600">{fmtQty(outQty(item))}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right text-red-600">{fmt(outVal(item))}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right font-medium">{fmtQty(item.closing.qty)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-right font-medium text-teal-700">{fmt(item.closing.amount)}</td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot><tr className="bg-teal-700 text-white font-bold sticky bottom-0">
                  <td colSpan={2} className="border border-teal-600 px-2 py-2 text-right">Grand Total</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmtQty(grandTotals.openQty)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmt(grandTotals.openVal)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmtQty(grandTotals.inQty)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmt(grandTotals.inVal)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmtQty(grandTotals.outQty)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmt(grandTotals.outVal)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmtQty(grandTotals.closeQty)}</td>
                  <td className="border border-teal-600 px-2 py-2 text-right">{fmt(grandTotals.closeVal)}</td>
                </tr></tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    } />
  );
}
