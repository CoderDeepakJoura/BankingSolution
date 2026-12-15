import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, Layers, Search, Printer, FileSpreadsheet, FileText } from "lucide-react";
import DatePicker from "../../../components/DatePicker";
import { getSessionFromDate } from "../../../utils/sessionUtils";
import commonservice from "../../../services/common/commonservice";
import * as inventoryReportApi from "../../../services/inventoryReportApi";
import * as inventoryApi from "../../../services/inventoryApi";
import { exportToExcel, exportToPdf, ExportRow } from "../../../utils/reportExport";
import Select from "react-select";

const fmt    = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQty = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const sel = {
  control:    (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }),
  menuPortal: (b: object) => ({ ...b, zIndex: 9999 }),
};

const VALUATION_OPTIONS = [
  { value: "LastPurchaseRate", label: "Last Purchase Rate" },
  { value: "WeightedAverage",  label: "Weighted Average Cost" },
  { value: "FIFO",             label: "FIFO" },
];

type ItemRow = inventoryReportApi.StockGroupDetailItem;
const closeRate = (i: ItemRow) => i.closing.qty > 0 ? i.closing.amount / i.closing.qty : 0;
const sameUnit  = (items: ItemRow[]) => new Set(items.map(i => i.unit)).size <= 1;
const qOrDash   = (same: boolean, qty: number) => same ? fmtQty(qty) : "—";

export default function StockGroupDetail() {
  const navigate   = useNavigate();
  const user       = useSelector((s: RootState) => s.user);
  const branchId   = user.branchid;
  const workingDate  = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom  = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate,    setFromDate]   = useState(sessionFrom);
  const [toDate,      setToDate]     = useState(workingDate);
  const [locationId,  setLocationId] = useState(0);
  const [groupId,     setGroupId]    = useState(0);
  const [itemId,      setItemId]     = useState(0);
  const [valuation,   setValuation]  = useState(() => localStorage.getItem("inv_valuation_method") ?? "LastPurchaseRate");
  const [loading,     setLoading]    = useState(false);
  const [data,        setData]       = useState<inventoryReportApi.StockGroupDetail[]>([]);
  const [locations,   setLocations]  = useState<inventoryApi.InventoryLocation[]>([]);
  const [groups,      setGroups]     = useState<inventoryApi.StockGroup[]>([]);
  const [items,       setItems]      = useState<inventoryApi.ItemMaster[]>([]);

  useEffect(() => {
    Promise.all([
      inventoryApi.getLocations(branchId),
      inventoryApi.getStockGroups(branchId),
      inventoryApi.getItems(branchId),
    ]).then(([l, g, i]) => {
      setLocations(l.data || []);
      setGroups(g.data || []);
      setItems(i.data || []);
    }).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getStockGroupDetail(branchId, fromDate, toDate, locationId, groupId, itemId, valuation);
      const rows = res.data || [];
      setData(rows);
      if (!rows.length) Swal.fire("Info", "No stock data found.", "info");
    } catch (e: unknown) {
      Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error");
    } finally { setLoading(false); }
  };

  const allItems   = data.flatMap(g => g.items);
  const grandSame  = sameUnit(allItems);

  const grandTotals = {
    openQty:     allItems.reduce((s, i) => s + i.opening.qty,       0),
    openVal:     allItems.reduce((s, i) => s + i.opening.amount,    0),
    purQty:      allItems.reduce((s, i) => s + i.purchase.qty,      0),
    purVal:      allItems.reduce((s, i) => s + i.purchase.amount,   0),
    purRetQty:   allItems.reduce((s, i) => s + i.purchaseReturn.qty,  0),
    purRetVal:   allItems.reduce((s, i) => s + i.purchaseReturn.amount, 0),
    saleQty:     allItems.reduce((s, i) => s + i.sale.qty,          0),
    saleVal:     allItems.reduce((s, i) => s + i.sale.amount,       0),
    saleRetQty:  allItems.reduce((s, i) => s + i.saleReturn.qty,    0),
    saleRetVal:  allItems.reduce((s, i) => s + i.saleReturn.amount, 0),
    outQty:      allItems.reduce((s, i) => s + i.stockOut.qty,      0),
    outVal:      allItems.reduce((s, i) => s + i.stockOut.amount,   0),
    inQty:       allItems.reduce((s, i) => s + i.stockIn.qty,       0),
    inVal:       allItems.reduce((s, i) => s + i.stockIn.amount,    0),
    closeQty:    allItems.reduce((s, i) => s + i.closing.qty,       0),
    closeVal:    allItems.reduce((s, i) => s + i.closing.amount,    0),
  };

  const branchTitle    = user.branch_name ?? user.branchCode ?? "Branch";
  const valuationLabel = VALUATION_OPTIONS.find(o => o.value === valuation)?.label ?? valuation;
  const locationLabel  = locationId > 0 ? (locations.find(l => l.id === locationId)?.name ?? "Selected") : "All Locations";
  const groupLabel     = groupId > 0    ? (groups.find(g => g.id === groupId)?.name ?? "Selected")       : "All Groups";
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = [
    `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}`,
    `Location: ${locationLabel}`,
    groupId > 0 ? `Group: ${groupLabel}` : null,
    itemId > 0 ? `Item: ${items.find(i => i.id === itemId)?.name}` : null,
    `Valuation: ${valuationLabel}`,
  ].filter(Boolean).join("  |  ");

  // Column order: Opening | Purchase | PurchaseReturn | Sale | SaleReturn | StockOut | StockIn | Closing
  const iCells = (i: ItemRow, same = true): string[] => [
    qOrDash(same, i.opening.qty),       fmt(i.opening.amount),
    qOrDash(same, i.purchase.qty),      fmt(i.purchase.amount),
    qOrDash(same, i.purchaseReturn.qty),fmt(i.purchaseReturn.amount),
    qOrDash(same, i.sale.qty),          fmt(i.sale.amount),
    qOrDash(same, i.saleReturn.qty),    fmt(i.saleReturn.amount),
    qOrDash(same, i.stockOut.qty),      fmt(i.stockOut.amount),
    qOrDash(same, i.stockIn.qty),       fmt(i.stockIn.amount),
    qOrDash(same, i.closing.qty),       closeRate(i) > 0 ? fmt(closeRate(i)) : "—", fmt(i.closing.amount),
  ];

  const buildExportRows = (): ExportRow[] => {
    const rows: ExportRow[] = [
      { style: "info", cells: [`Period: ${fromDate} to ${toDate}  |  Location: ${locationLabel}  |  Group: ${groupLabel}  |  Valuation: ${valuationLabel}`], spanFirst: 1 },
    ];
    data.forEach(g => {
      rows.push({ style: "group", cells: [`Stock Group — ${g.groupName}`, "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""] });
      g.items.forEach(i => rows.push({ cells: [`  ${i.item}`, i.unit, ...iCells(i)] }));
      const gs = sameUnit(g.items);
      rows.push({ style: "subtotal", cells: [`Total ${g.groupName}`, "", ...iCells(g.groupTotal, gs)] });
    });
    rows.push({ style: "total", cells: ["Location Total", "",
      qOrDash(grandSame, grandTotals.openQty),    fmt(grandTotals.openVal),
      qOrDash(grandSame, grandTotals.purQty),     fmt(grandTotals.purVal),
      qOrDash(grandSame, grandTotals.purRetQty),  fmt(grandTotals.purRetVal),
      qOrDash(grandSame, grandTotals.saleQty),    fmt(grandTotals.saleVal),
      qOrDash(grandSame, grandTotals.saleRetQty), fmt(grandTotals.saleRetVal),
      qOrDash(grandSame, grandTotals.outQty),     fmt(grandTotals.outVal),
      qOrDash(grandSame, grandTotals.inQty),      fmt(grandTotals.inVal),
      qOrDash(grandSame, grandTotals.closeQty),   "—", fmt(grandTotals.closeVal),
    ] });
    return rows;
  };

  const cols = [
    { header: "Group / Item" }, { header: "Unit" },
    { header: "Open Qty",    align: "right" as const }, { header: "Open Val",    align: "right" as const },
    { header: "Purch Qty",   align: "right" as const }, { header: "Purch Val",   align: "right" as const },
    { header: "PurRet Qty",  align: "right" as const }, { header: "PurRet Val",  align: "right" as const },
    { header: "Sale Qty",    align: "right" as const }, { header: "Sale Val",    align: "right" as const },
    { header: "SalRet Qty",  align: "right" as const }, { header: "SalRet Val",  align: "right" as const },
    { header: "StockOut Qty",align: "right" as const }, { header: "StockOut Val",align: "right" as const },
    { header: "StockIn Qty", align: "right" as const }, { header: "StockIn Val", align: "right" as const },
    { header: "Close Qty",   align: "right" as const }, { header: "Close Rate",  align: "right" as const }, { header: "Close Val", align: "right" as const },
  ];

  const locOpts  = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id,  label: l.name }))];
  const grpOpts  = [{ value: 0, label: "All Groups" },    ...groups.map(g    => ({ value: g.id,  label: g.name }))];
  const itemOpts = [{ value: 0, label: "All Items" },     ...items.filter(i  => !groupId || i.stockgroupid === groupId).map(i => ({ value: i.id, label: i.name }))];

  // TD helpers
  const td  = (val: string, extra = "") => <td className={`border border-gray-200 px-2 py-1 text-right ${extra}`}>{val}</td>;
  const tdb = (val: string, extra = "") => <td className={`border border-gray-200 px-2 py-1 text-right font-semibold ${extra}`}>{val}</td>;

  const itemTds = (i: ItemRow, bold = false) => {
    const T = bold ? tdb : td;
    return <>
      {T(fmtQty(i.opening.qty))}        {T(fmt(i.opening.amount))}
      {T(fmtQty(i.purchase.qty),      "text-green-700")} {T(fmt(i.purchase.amount),      "text-green-700")}
      {T(fmtQty(i.purchaseReturn.qty),"text-orange-700")}{T(fmt(i.purchaseReturn.amount),"text-orange-700")}
      {T(fmtQty(i.sale.qty),          "text-blue-700")}  {T(fmt(i.sale.amount),          "text-blue-700")}
      {T(fmtQty(i.saleReturn.qty),    "text-purple-700")}{T(fmt(i.saleReturn.amount),    "text-purple-700")}
      {T(fmtQty(i.stockOut.qty),      "text-rose-700")}  {T(fmt(i.stockOut.amount),      "text-rose-700")}
      {T(fmtQty(i.stockIn.qty),       "text-teal-700")}  {T(fmt(i.stockIn.amount),       "text-teal-700")}
      {T(fmtQty(i.closing.qty),       "text-indigo-700")}{T(closeRate(i) > 0 ? fmt(closeRate(i)) : "—","text-indigo-600")}{T(fmt(i.closing.amount),"text-indigo-700")}
    </>;
  };

  const totalTds = (i: ItemRow, same: boolean) => {
    const q = (qty: number) => same ? fmtQty(qty) : "—";
    return <>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold">{q(i.opening.qty)}</td>       <td className="border border-gray-200 px-2 py-1.5 text-right font-bold">{fmt(i.opening.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-green-800">{q(i.purchase.qty)}</td>      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-green-800">{fmt(i.purchase.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-orange-800">{q(i.purchaseReturn.qty)}</td><td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-orange-800">{fmt(i.purchaseReturn.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-blue-800">{q(i.sale.qty)}</td>          <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-blue-800">{fmt(i.sale.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-purple-800">{q(i.saleReturn.qty)}</td>  <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-purple-800">{fmt(i.saleReturn.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-rose-800">{q(i.stockOut.qty)}</td>      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-rose-800">{fmt(i.stockOut.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-teal-800">{q(i.stockIn.qty)}</td>       <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-teal-800">{fmt(i.stockIn.amount)}</td>
      <td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-indigo-800">{q(i.closing.qty)}</td><td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-indigo-700">{closeRate(i) > 0 ? fmt(closeRate(i)) : "—"}</td><td className="border border-gray-200 px-2 py-1.5 text-right font-bold text-indigo-800">{fmt(i.closing.amount)}</td>
    </>;
  };

  const COLS = 21; // Group/Item + Unit + 17 value + Rate

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-cyan-50 to-sky-50 p-4">
        <div className="bg-gradient-to-r from-teal-600 via-cyan-600 to-sky-600 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <Layers size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Stock Group Detail Report</h1>
            <p className="text-teal-100 text-xs">Purchase, sale, returns and closing stock — group &amp; item wise</p>
          </div>
          <div className="ml-auto flex gap-2">
            {data.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Stock Group Detail Report", filterSummary, fileName: `stock-group-detail-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Stock Group Detail Report", filterSummary, fileName: `stock-group-detail-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Location</label><Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Stock Group</label><Select options={grpOpts} value={grpOpts.find(o => o.value === groupId)} onChange={o => { setGroupId(o?.value ?? 0); setItemId(0); }} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Item</label><Select options={itemOpts} value={itemOpts.find(o => o.value === itemId)} onChange={o => setItemId(o?.value ?? 0)} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Valuation Method</label><Select options={VALUATION_OPTIONS} value={VALUATION_OPTIONS.find(o => o.value === valuation)} onChange={o => { const v = o?.value ?? "LastPurchaseRate"; setValuation(v); localStorage.setItem("inv_valuation_method", v); }} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
          </div>
          <div className="flex justify-end mt-3">
            <button onClick={handleSearch} disabled={loading} className="flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium disabled:opacity-60"><Search size={15} /> {loading ? "Loading..." : "Show Report"}</button>
          </div>
        </div>

        {data.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
              <table className="w-full text-xs border-collapse" style={{ minWidth: 1800 }}>
                <thead>
                  <tr className="bg-teal-800 text-white sticky top-0 z-10 text-center">
                    <th className="border border-teal-700 px-2 py-1.5 text-left" rowSpan={2}>Group / Item</th>
                    <th className="border border-teal-700 px-2 py-1.5" rowSpan={2}>Unit</th>
                    <th className="border border-teal-700 px-2 py-1.5" colSpan={2}>Opening Stock</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-green-800" colSpan={2}>Purchases</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-orange-800" colSpan={2}>Purchase Returns</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-blue-800" colSpan={2}>Sales</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-purple-800" colSpan={2}>Sale Returns</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-rose-800" colSpan={2}>Stock Outward</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-teal-700" colSpan={2}>Stock Inward</th>
                    <th className="border border-teal-700 px-2 py-1.5 bg-indigo-800" colSpan={3}>Closing Stock</th>
                  </tr>
                  <tr className="bg-teal-700 text-white sticky text-xs" style={{ top: 30 }}>
                    <th className="border border-teal-600 px-2 py-1 text-right">Qty</th><th className="border border-teal-600 px-2 py-1 text-right">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-green-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-green-700">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-orange-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-orange-700">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-blue-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-blue-700">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-purple-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-purple-700">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-rose-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-rose-700">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-teal-600">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-teal-600">Amount</th>
                    <th className="border border-teal-600 px-2 py-1 text-right bg-indigo-700">Qty</th><th className="border border-teal-600 px-2 py-1 text-right bg-indigo-700">Val.Rate</th><th className="border border-teal-600 px-2 py-1 text-right bg-indigo-700">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((g, gi) => {
                    const gs = sameUnit(g.items);
                    return (
                      <React.Fragment key={gi}>
                        {/* Group header banner */}
                        <tr className="bg-teal-700">
                          <td colSpan={COLS} className="border border-teal-600 px-3 py-1.5 text-white font-semibold text-xs tracking-wide">
                            Stock Group — {g.groupName}
                          </td>
                        </tr>
                        {/* Item rows */}
                        {g.items.map((item, ii) => (
                          <tr key={ii} className={ii % 2 === 0 ? "bg-white hover:bg-teal-50" : "bg-gray-50 hover:bg-teal-50"}>
                            <td className="border border-gray-200 px-2 py-1 pl-5">{item.item}</td>
                            <td className="border border-gray-200 px-2 py-1 text-gray-500 text-center">{item.unit}</td>
                            {itemTds(item)}
                          </tr>
                        ))}
                        {/* Group total row */}
                        <tr className="bg-teal-50 border-t-2 border-teal-300">
                          <td className="border border-gray-300 px-2 py-1.5 font-bold text-teal-800">Total {g.groupName}</td>
                          <td className="border border-gray-300 px-2 py-1.5 text-center text-gray-400 text-xs">{gs ? g.items[0]?.unit ?? "" : "Mixed"}</td>
                          {totalTds(g.groupTotal, gs)}
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-teal-800 text-white font-bold sticky bottom-0 text-right text-xs">
                    <td className="border border-teal-700 px-2 py-2 text-left" colSpan={2}>Location Total</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.openQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.openVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.purQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.purVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.purRetQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.purRetVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.saleQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.saleVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.saleRetQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.saleRetVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.outQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.outVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.inQty)}</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.inVal)}</td>
                    <td className="border border-teal-700 px-2 py-2">{qOrDash(grandSame, grandTotals.closeQty)}</td><td className="border border-teal-700 px-2 py-2">—</td><td className="border border-teal-700 px-2 py-2">{fmt(grandTotals.closeVal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 flex gap-6">
              <span>Valuation: <strong>{valuationLabel}</strong></span>
              <span>Period: <strong>{fromDate}</strong> to <strong>{toDate}</strong></span>
              <span>Location: <strong>{locationLabel}</strong></span>
              {groupLabel !== "All" && <span>Group: <strong>{groupLabel}</strong></span>}
              <span className="ml-auto text-gray-400">Closing = Opening + Purchase − Pur.Return − Sale + Sale Return + Stock In − Stock Out</span>
            </div>
            {/* Purchase & Sale Summary */}
            <div className="px-4 py-3 border-t border-teal-100 bg-teal-50">
              <div className="text-xs font-semibold text-teal-700 mb-2">Purchase &amp; Sale Summary (GST-exclusive, tallies with Trading Account)</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total Purchase",     val: grandTotals.purVal,                  cls: "text-green-700" },
                  { label: "Purchase Return",     val: grandTotals.purRetVal,               cls: "text-orange-600" },
                  { label: "Net Purchase",        val: grandTotals.purVal - grandTotals.purRetVal, cls: "text-green-800 font-bold" },
                  { label: "",                    val: 0,                                   cls: "", empty: true },
                  { label: "Total Sale",          val: grandTotals.saleVal,                 cls: "text-blue-700" },
                  { label: "Sale Return",         val: grandTotals.saleRetVal,              cls: "text-purple-600" },
                  { label: "Net Sale",            val: grandTotals.saleVal - grandTotals.saleRetVal, cls: "text-blue-800 font-bold" },
                  { label: "",                    val: 0,                                   cls: "", empty: true },
                ].map((r, i) => r.empty ? <div key={i} /> : (
                  <div key={i} className="bg-white rounded-lg border border-gray-200 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-gray-500">{r.label}</span>
                    <span className={`text-sm tabular-nums ${r.cls}`}>{fmt(r.val)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    } />
  );
}
