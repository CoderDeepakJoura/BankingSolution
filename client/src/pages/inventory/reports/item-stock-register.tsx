import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, BookOpen, Search, Printer, FileSpreadsheet, FileText } from "lucide-react";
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
const sel = { control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }) };

const TX_COLOR: Record<string, string> = {
  Purchase: "text-green-700", Sale: "text-blue-700", PurchaseReturn: "text-orange-700",
  SaleReturn: "text-red-700", TransferIn: "text-purple-700", TransferOut: "text-indigo-700",
  AdjustmentIn: "text-teal-700", AdjustmentOut: "text-rose-700", Opening: "text-gray-600",
};

export default function ItemStockRegister() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [itemId, setItemId] = useState(0);
  const [locationId, setLocationId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<inventoryReportApi.StockRegisterRow[]>([]);
  const [itemName, setItemName] = useState("");
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);
  const [items, setItems] = useState<inventoryApi.ItemMaster[]>([]);

  useEffect(() => {
    Promise.all([inventoryApi.getLocations(branchId), inventoryApi.getItems(branchId)])
      .then(([l, i]) => { setLocations(l.data || []); setItems(i.data || []); }).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    if (!itemId) { Swal.fire("Validation", "Please select an item.", "warning"); return; }
    setLoading(true);
    try {
      const res = await inventoryReportApi.getItemRegister(branchId, itemId, fromDate, toDate, locationId);
      setRows(res.data || []);
      const sel = items.find(i => i.id === itemId);
      setItemName(sel?.name ?? "");
      if (!(res.data?.length)) Swal.fire("Info", "No transactions found.", "info");
    } catch (e: unknown) { Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error"); }
    finally { setLoading(false); }
  };

  const buildExportRows = (): ExportRow[] => [
    { style: "info", cells: [`Item: ${itemName}  From: ${fromDate}  To: ${toDate}`], spanFirst: 1 },
    { style: "group", cells: ["Date", "Voucher", "Type", "Particulars", "In Qty", "In Rate", "In Amt", "Out Qty", "Out Rate", "Out Amt", "Balance Qty", "Balance Amt"] },
    ...rows.map(r => ({ cells: [r.isOpening ? "" : fmtDate(r.date), r.isOpening ? "" : String(r.voucherNo), r.voucherType, r.particulars, fmtQty(r.inQty), r.inQty > 0 ? fmt(r.inRate) : "", r.inQty > 0 ? fmt(r.inAmt) : "", fmtQty(r.outQty), r.outQty > 0 ? fmt(r.outRate) : "", r.outQty > 0 ? fmt(r.outAmt) : "", fmtQty(r.closingQty), fmt(r.closingAmt)] })),
  ];

  const cols = [{ header: "Date" }, { header: "Voucher" }, { header: "Type" }, { header: "Particulars" }, { header: "In Qty", align: "right" as const }, { header: "In Rate", align: "right" as const }, { header: "In Amt", align: "right" as const }, { header: "Out Qty", align: "right" as const }, { header: "Out Rate", align: "right" as const }, { header: "Out Amt", align: "right" as const }, { header: "Balance Qty", align: "right" as const }, { header: "Balance Amt", align: "right" as const }];

  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const itemOpts = [{ value: 0, label: "-- Select Item --" }, ...items.map(i => ({ value: i.id, label: i.name }))];

  const lastRow = rows.length > 0 ? rows[rows.length - 1] : null;

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-yellow-50 to-lime-50 p-4">
        <div className="bg-gradient-to-r from-amber-600 via-yellow-600 to-lime-600 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <BookOpen size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Item Wise Stock Register</h1>
            <p className="text-amber-100 text-xs">Item-level running stock ledger with FIFO cost tracking</p>
          </div>
          <div className="ml-auto flex gap-2">
            {rows.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: "Item Stock Register", reportTitle: `${itemName} — Stock Register  ${fromDate} to ${toDate}`, fileName: `item-register-${itemId}-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: "Item Stock Register", reportTitle: `${itemName} — Stock Register  ${fromDate} to ${toDate}`, fileName: `item-register-${itemId}-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Item <span className="text-red-500">*</span></label><Select options={itemOpts} value={itemOpts.find(o => o.value === itemId)} onChange={o => setItemId(o?.value ?? 0)} styles={sel} isSearchable /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Location</label><Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} /></div>
            <div><button onClick={handleSearch} disabled={loading} className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium disabled:opacity-60"><Search size={15} /> {loading ? "Loading..." : "Show Register"}</button></div>
          </div>
        </div>

        {rows.length > 0 && (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-3">
              <div className="overflow-x-auto max-h-[55vh] overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead><tr className="bg-amber-600 text-white sticky top-0 z-10">
                    <th className="border border-amber-500 px-2 py-2 text-left">#</th>
                    <th className="border border-amber-500 px-2 py-2 text-left">Date</th>
                    <th className="border border-amber-500 px-2 py-2 text-left">Voucher</th>
                    <th className="border border-amber-500 px-2 py-2 text-left">Type</th>
                    <th className="border border-amber-500 px-2 py-2 text-left">Particulars</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-green-700">In Qty</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-green-700">In Rate</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-green-700">In Amt</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-red-700">Out Qty</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-red-700">Out Rate</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-red-700">Out Amt</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-blue-700">Balance Qty</th>
                    <th className="border border-amber-500 px-2 py-2 text-right bg-blue-700">Balance Amt</th>
                  </tr></thead>
                  <tbody>{rows.map((r, i) => {
                    const txColor = TX_COLOR[r.voucherType] ?? "text-gray-700";
                    return (
                      <tr key={i} className={r.isOpening ? "bg-gray-100 font-semibold" : i % 2 === 0 ? "bg-white" : "bg-amber-50"}>
                        <td className="border border-gray-200 px-2 py-1 text-gray-500">{r.isOpening ? "" : i}</td>
                        <td className="border border-gray-200 px-2 py-1">{r.isOpening ? "" : fmtDate(r.date)}</td>
                        <td className="border border-gray-200 px-2 py-1 text-center">{r.isOpening ? "" : r.voucherNo}</td>
                        <td className={`border border-gray-200 px-2 py-1 font-medium ${txColor}`}>{r.voucherType}</td>
                        <td className="border border-gray-200 px-2 py-1 text-gray-600">{r.particulars}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-green-700">{r.inQty > 0 ? fmtQty(r.inQty) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-green-600">{r.inQty > 0 ? fmt(r.inRate) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-green-600">{r.inQty > 0 ? fmt(r.inAmt) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-red-700">{r.outQty > 0 ? fmtQty(r.outQty) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-red-600">{r.outQty > 0 ? fmt(r.outRate) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right text-red-600">{r.outQty > 0 ? fmt(r.outAmt) : ""}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right font-medium text-blue-700">{fmtQty(r.closingQty)}</td>
                        <td className="border border-gray-200 px-2 py-1 text-right font-medium text-blue-700">{fmt(r.closingAmt)}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            </div>

            {lastRow && (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
                  <div className="text-xs text-green-600 font-medium">Closing Balance (Qty)</div>
                  <div className="text-xl font-bold text-green-700 mt-1">{fmtQty(lastRow.closingQty)}</div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
                  <div className="text-xs text-blue-600 font-medium">Closing Value (FIFO)</div>
                  <div className="text-xl font-bold text-blue-700 mt-1">₹ {fmt(lastRow.closingAmt)}</div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                  <div className="text-xs text-amber-600 font-medium">Average Cost / Unit</div>
                  <div className="text-xl font-bold text-amber-700 mt-1">₹ {lastRow.closingQty > 0 ? fmt(lastRow.closingAmt / lastRow.closingQty) : "0.00"}</div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    } />
  );
}
