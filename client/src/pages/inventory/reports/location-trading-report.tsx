import React, { useState, useEffect } from "react";
import DashboardLayout from "../../../Common/Layout";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "../../../redux";
import Swal from "sweetalert2";
import { ArrowLeft, BarChart3, Search, Printer, FileSpreadsheet, FileText } from "lucide-react";
import DatePicker from "../../../components/DatePicker";
import { getSessionFromDate } from "../../../utils/sessionUtils";
import commonservice from "../../../services/common/commonservice";
import * as inventoryReportApi from "../../../services/inventoryReportApi";
import * as inventoryApi from "../../../services/inventoryApi";
import { exportToExcel, exportToPdf, ExportRow } from "../../../utils/reportExport";
import Select from "react-select";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const sel = {
  control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }),
  menuPortal: (b: object) => ({ ...b, zIndex: 9999 }),
};

const VALUATION_OPTIONS = [
  { value: "LastPurchaseRate", label: "Last Purchase Rate" },
  { value: "WeightedAverage",  label: "Weighted Average Cost" },
  { value: "FIFO",             label: "FIFO" },
];

export default function LocationTradingReport() {
  const navigate   = useNavigate();
  const user       = useSelector((s: RootState) => s.user);
  const branchId   = user.branchid;
  const workingDate= commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom= getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate,   setFromDate]   = useState(sessionFrom);
  const [toDate,     setToDate]     = useState(workingDate);
  const [locationId, setLocationId] = useState(0);
  const [groupId,    setGroupId]    = useState(0);
  const [valuation, setValuation] = useState(() => localStorage.getItem("inv_valuation_method") ?? "LastPurchaseRate");
  const [loading,    setLoading]    = useState(false);
  const [data,       setData]       = useState<inventoryReportApi.LocationTradingAccount | null>(null);
  const [locations,  setLocations]  = useState<inventoryApi.InventoryLocation[]>([]);
  const [groups,     setGroups]     = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    inventoryApi.getLocations(branchId).then(r => setLocations(r.data ?? [])).catch(() => {});
    inventoryApi.getStockGroups(branchId).then(r => setGroups(r.data ?? [])).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getLocationTradingAccount(branchId, fromDate, toDate, locationId, groupId, valuation);
      setData(res.data ?? null);
      if (!res.data || res.data.groups.length === 0) Swal.fire("Info", "No stock data found for the selected filters.", "info");
    } catch (e: unknown) {
      Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error");
    } finally { setLoading(false); }
  };

  // ── Computed display helpers ──────────────────────────────────────────────────
  const branchTitle    = user.branch_name ?? user.branchCode ?? "Branch";
  const valuationLabel = VALUATION_OPTIONS.find(o => o.value === valuation)?.label ?? valuation;
  const locationLabel  = locationId > 0 ? (locations.find(l => l.id === locationId)?.name ?? "Selected") : "All Locations";
  const groupLabel     = groupId > 0 ? (groups.find(g => g.id === groupId)?.name ?? "Selected Group") : "All Groups";
  const isProfit       = data ? data.grossProfit > 0 : true;
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = [
    `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}`,
    `Location: ${locationLabel}`,
    groupId > 0 ? `Group: ${groupLabel}` : null,
    `Valuation: ${valuationLabel}`,
  ].filter(Boolean).join("  |  ");

  // ── Export helpers ────────────────────────────────────────────────────────────
  const buildExportRows = (): ExportRow[] => {
    if (!data) return [];
    const G = data.groups;
    const rows: ExportRow[] = [
      { style: "info", cells: [`Period: ${fromDate} to ${toDate}  |  Location: ${locationLabel}  |  Group: ${groupLabel}  |  Valuation: ${valuationLabel}`], spanFirst: 1 },
    ];

    // Helper to build N paired group rows
    const addSection = (
      drHeader: string, crHeader: string,
      drGet: (g: inventoryReportApi.LocationTradingGroup) => number,
      crGet: (g: inventoryReportApi.LocationTradingGroup) => number,
      drTotal: number, crTotal: number,
      drTotalLabel: string, crTotalLabel: string,
    ) => {
      rows.push({ cells: [drHeader, "", crHeader, ""] });
      G.forEach(g => rows.push({ cells: [`  ${g.groupName}`, fmt(drGet(g)), `  ${g.groupName}`, fmt(crGet(g))] }));
      rows.push({ style: "subtotal", cells: [drTotalLabel, fmt(drTotal), crTotalLabel, fmt(crTotal)] });
    };

    // Section 1: Opening | Sales
    addSection("Opening Stock", "Sales",
      g => g.opening, g => g.sale,
      data.totalOpening, data.totalSale,
      "Total Opening Stock", "Total Sales");

    // Section 2: Purchases | Less: Sale Return
    addSection("Purchases", "Less: Sale Return",
      g => g.purchase, g => g.saleReturn,
      data.totalPurchase, data.totalSaleReturn,
      "Total Purchases", "Total Sale Return");

    // Section 3: Less: Purchase Return | Closing Stock
    addSection("Less: Purchase Return", "Closing Stock",
      g => g.purchaseReturn, g => g.closing,
      data.totalPurchaseReturn, data.totalClosing,
      "Total Purchase Return", "Total Closing Stock");

    // Net rows
    rows.push({ style: "subtotal", cells: ["Net Purchase", fmt(data.netPurchase), "Net Sales", fmt(data.netSales)] });

    // Other expenses / income (if any)
    if (data.totalStockOut > 0 || data.totalStockIn > 0)
      rows.push({ cells: ["Other Expenses (Issues/Adj)", fmt(data.totalStockOut), "Other Income (Adj In)", fmt(data.totalStockIn)] });

    // Gross Profit / Loss
    if (isProfit)
      rows.push({ cells: ["Gross Profit c/d", fmt(data.grossProfit), "", ""] });
    else
      rows.push({ cells: ["", "", "Gross Loss c/d", fmt(data.grossLoss)] });

    // Grand Total
    rows.push({ style: "total", cells: ["Grand Total", fmt(data.grandTotal), "Grand Total", fmt(data.grandTotal)] });
    return rows;
  };

  const cols = [
    { header: "Dr Particulars" },
    { header: "Amount (₹)", align: "right" as const },
    { header: "Cr Particulars" },
    { header: "Amount (₹)", align: "right" as const },
  ];

  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const grpOpts = [{ value: 0, label: "All Groups" }, ...groups.map(g => ({ value: g.id, label: g.name }))];

  // ── T-Account section rendering ───────────────────────────────────────────────
  const Section = ({ title, rows, total, totalLabel, colorClass }: {
    title: string;
    rows: { label: string; amount: number }[];
    total: number;
    totalLabel: string;
    colorClass: string;
  }) => (
    <div>
      <div className={`px-4 py-2 font-semibold text-sm ${colorClass}`}>{title}</div>
      {rows.map((r, i) => (
        <div key={i} className="flex justify-between px-6 py-1 text-sm border-b border-gray-50">
          <span className="text-gray-700">{r.label}</span>
          <span className="tabular-nums text-gray-800">{r.amount !== 0 ? fmt(r.amount) : "—"}</span>
        </div>
      ))}
      <div className="flex justify-between px-4 py-1.5 font-semibold text-sm bg-gray-50 border-b border-gray-200">
        <span>{totalLabel}</span>
        <span className="tabular-nums">{fmt(total)}</span>
      </div>
    </div>
  );

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-blue-50 to-sky-50 p-4">

        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-sky-700 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors">
            <ArrowLeft size={18} />
          </button>
          <BarChart3 size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Location-wise Trading Report</h1>
            <p className="text-indigo-200 text-xs">Group-wise Debit/Credit format with Gross Profit/Loss</p>
          </div>
          <div className="ml-auto flex gap-2">
            {data && data.groups.length > 0 && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs">
                <Printer size={14} /> Print
              </button>
              <button onClick={() => exportToPdf({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Location-wise Trading Report", filterSummary, fileName: `location-trading-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs">
                <FileText size={14} /> PDF
              </button>
              <button onClick={() => exportToExcel({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Location-wise Trading Report", filterSummary, fileName: `location-trading-${fromDate}-${toDate}`, landscape: true }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs">
                <FileSpreadsheet size={14} /> Excel
              </button>
            </>)}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">From Date</label>
              <DatePicker value={fromDate} onChange={setFromDate} max={toDate} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">To Date</label>
              <DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Location</label>
              <Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Stock Group</label>
              <Select options={grpOpts} value={grpOpts.find(o => o.value === groupId)} onChange={o => setGroupId(o?.value ?? 0)} styles={sel} isSearchable menuPortalTarget={document.body} menuPosition="fixed" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Closing Stock Valuation</label>
              <Select options={VALUATION_OPTIONS} value={VALUATION_OPTIONS.find(o => o.value === valuation)} onChange={o => { const v = o?.value ?? "LastPurchaseRate"; setValuation(v); localStorage.setItem("inv_valuation_method", v); }} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" />
            </div>
          </div>
          <div className="mt-3">
            <button onClick={handleSearch} disabled={loading} className="flex items-center gap-2 px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-sm font-medium disabled:opacity-60">
              <Search size={15} /> {loading ? "Loading..." : "Show Account"}
            </button>
          </div>
        </div>

        {data && data.groups.length > 0 && (<>

          {/* Summary banner */}
          <div className={`rounded-xl p-4 mb-4 flex flex-wrap items-center gap-6 justify-between ${isProfit ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
            <div>
              <div className={`text-sm font-semibold ${isProfit ? "text-green-700" : "text-red-700"}`}>
                {isProfit ? "Gross Profit" : "Gross Loss"}
              </div>
              <div className={`text-3xl font-bold mt-1 ${isProfit ? "text-green-800" : "text-red-800"}`}>
                ₹ {fmt(isProfit ? data.grossProfit : data.grossLoss)}
              </div>
            </div>
            <div className="flex gap-6 text-xs text-gray-600">
              <div className="text-center">
                <div className="text-gray-500">Net Sales</div>
                <div className="text-base font-semibold text-gray-800">₹ {fmt(data.netSales)}</div>
              </div>
              <div className="text-center">
                <div className="text-gray-500">Net Purchase</div>
                <div className="text-base font-semibold text-gray-800">₹ {fmt(data.netPurchase)}</div>
              </div>
              <div className="text-center">
                <div className="text-gray-500">Closing Stock</div>
                <div className="text-base font-semibold text-gray-800">₹ {fmt(data.totalClosing)}</div>
              </div>
              <div className="text-center">
                <div className="text-gray-500">Grand Total</div>
                <div className="text-base font-semibold text-gray-800">₹ {fmt(data.grandTotal)}</div>
              </div>
            </div>
          </div>

          {/* T-Account Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="grid grid-cols-2 divide-x divide-gray-200">

              {/* ── Debit (Left) Side ── */}
              <div>
                <div className="bg-red-600 text-white text-center py-2.5 text-sm font-bold tracking-wide">Dr (Debit Side)</div>

                {/* Opening Stock */}
                <Section
                  title="Opening Stock"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.opening }))}
                  total={data.totalOpening}
                  totalLabel="Total Opening Stock"
                  colorClass="bg-red-50 text-red-800 border-b border-red-100"
                />

                {/* Purchases */}
                <Section
                  title="Purchases"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.purchase }))}
                  total={data.totalPurchase}
                  totalLabel="Total Purchases"
                  colorClass="bg-orange-50 text-orange-800 border-b border-orange-100"
                />

                {/* Less: Purchase Return */}
                <Section
                  title="Less: Purchase Return"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.purchaseReturn }))}
                  total={data.totalPurchaseReturn}
                  totalLabel="Total Purchase Return"
                  colorClass="bg-yellow-50 text-yellow-800 border-b border-yellow-100"
                />

                {/* Net Purchase */}
                <div className="flex justify-between px-4 py-2 font-bold text-sm bg-blue-50 border-b border-blue-200">
                  <span className="text-blue-800">Net Purchase</span>
                  <span className="tabular-nums text-blue-900">{fmt(data.netPurchase)}</span>
                </div>

                {/* Other Expenses */}
                {data.totalStockOut > 0 && (
                  <div className="flex justify-between px-4 py-1.5 text-sm border-b border-gray-100">
                    <span className="text-gray-600">Other Expenses (Issues/Adj)</span>
                    <span className="tabular-nums text-gray-800">{fmt(data.totalStockOut)}</span>
                  </div>
                )}

                {/* Gross Profit (balancing entry on debit side) */}
                {isProfit && (
                  <div className="flex justify-between px-4 py-2 font-semibold text-sm text-green-700 border-b border-green-100 bg-green-50">
                    <span>Gross Profit c/d</span>
                    <span className="tabular-nums">{fmt(data.grossProfit)}</span>
                  </div>
                )}

                {/* Grand Total */}
                <div className="flex justify-between px-4 py-3 font-bold text-sm bg-gray-800 text-white">
                  <span>Grand Total</span>
                  <span className="tabular-nums">₹ {fmt(data.grandTotal)}</span>
                </div>
              </div>

              {/* ── Credit (Right) Side ── */}
              <div>
                <div className="bg-green-600 text-white text-center py-2.5 text-sm font-bold tracking-wide">Cr (Credit Side)</div>

                {/* Sales */}
                <Section
                  title="Sales"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.sale }))}
                  total={data.totalSale}
                  totalLabel="Total Sales"
                  colorClass="bg-green-50 text-green-800 border-b border-green-100"
                />

                {/* Less: Sale Return */}
                <Section
                  title="Less: Sale Return"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.saleReturn }))}
                  total={data.totalSaleReturn}
                  totalLabel="Total Sale Return"
                  colorClass="bg-teal-50 text-teal-800 border-b border-teal-100"
                />

                {/* Net Sales */}
                <div className="flex justify-between px-4 py-2 font-bold text-sm bg-blue-50 border-b border-blue-200">
                  <span className="text-blue-800">Net Sales</span>
                  <span className="tabular-nums text-blue-900">{fmt(data.netSales)}</span>
                </div>

                {/* Closing Stock */}
                <Section
                  title="Closing Stock"
                  rows={data.groups.map(g => ({ label: g.groupName, amount: g.closing }))}
                  total={data.totalClosing}
                  totalLabel="Total Closing Stock"
                  colorClass="bg-indigo-50 text-indigo-800 border-b border-indigo-100"
                />

                {/* Other Income */}
                {data.totalStockIn > 0 && (
                  <div className="flex justify-between px-4 py-1.5 text-sm border-b border-gray-100">
                    <span className="text-gray-600">Other Income (Adj In)</span>
                    <span className="tabular-nums text-gray-800">{fmt(data.totalStockIn)}</span>
                  </div>
                )}

                {/* Gross Loss (balancing entry on credit side) */}
                {!isProfit && (
                  <div className="flex justify-between px-4 py-2 font-semibold text-sm text-red-700 border-b border-red-100 bg-red-50">
                    <span>Gross Loss c/d</span>
                    <span className="tabular-nums">{fmt(data.grossLoss)}</span>
                  </div>
                )}

                {/* Grand Total */}
                <div className="flex justify-between px-4 py-3 font-bold text-sm bg-gray-800 text-white">
                  <span>Grand Total</span>
                  <span className="tabular-nums">₹ {fmt(data.grandTotal)}</span>
                </div>
              </div>

            </div>{/* grid */}
          </div>{/* card */}

          {/* Info footer */}
          <div className="mt-3 text-xs text-gray-500 text-center">
            Period: {fromDate} to {toDate} &nbsp;|&nbsp; Location: {locationLabel} &nbsp;|&nbsp; Group: {groupLabel} &nbsp;|&nbsp; Valuation: {valuationLabel}
          </div>

        </>)}
      </div>
    } />
  );
}
