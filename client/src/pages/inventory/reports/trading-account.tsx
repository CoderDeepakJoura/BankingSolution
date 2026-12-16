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
import { exportToExcel, exportToPdf, ExportRow } from "../../../utils/reportExport";
import Select, { MultiValue } from "react-select";

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sel = {
  control: (b: object) => ({ ...b, cursor: "pointer", minHeight: 32 }),
  menuPortal: (b: object) => ({ ...b, zIndex: 9999 }),
};

const VALUATION_OPTIONS = [
  { value: "LastPurchaseRate", label: "Last Purchase Rate" },
  { value: "WeightedAverage", label: "Weighted Average Cost" },
  { value: "FIFO", label: "FIFO" },
];

type LocOpt = { value: number; label: string };

function TradingPanel({ data, locationLabel }: { data: inventoryReportApi.TradingAccount; locationLabel: string }) {
  const isProfit = data.grossProfit > 0;
  const groups = data.groups ?? [];

  const DrSection = ({ label, groups: gs, field, totalLabel, total, isMinus }: {
    label: string;
    groups: inventoryReportApi.TradingAccountGroup[];
    field: keyof inventoryReportApi.TradingAccountGroup;
    totalLabel: string;
    total: number;
    isMinus?: boolean;
  }) => (
    <>
      <tr className="bg-slate-50 border-b border-slate-200">
        <td className="px-3 py-1.5 font-semibold text-slate-700 text-xs">{label}</td>
        <td />
      </tr>
      {gs.filter(g => (g[field] as number) > 0).map(g => (
        <tr key={g.groupName} className="border-b border-gray-100">
          <td className="px-3 py-1 pl-6 text-gray-600 text-xs">{g.groupName}</td>
          <td className="px-3 py-1 text-right text-xs font-mono">{isMinus ? `(${fmt(g[field] as number)})` : fmt(g[field] as number)}</td>
        </tr>
      ))}
      <tr className="bg-gray-50 border-b border-gray-200">
        <td className="px-3 py-1.5 font-medium text-gray-700 text-xs">{totalLabel}</td>
        <td className="px-3 py-1.5 text-right font-semibold text-xs font-mono">{isMinus ? `(${fmt(total)})` : fmt(total)}</td>
      </tr>
    </>
  );

  const CrSection = ({ label, groups: gs, field, totalLabel, total, isMinus }: {
    label: string;
    groups: inventoryReportApi.TradingAccountGroup[];
    field: keyof inventoryReportApi.TradingAccountGroup;
    totalLabel: string;
    total: number;
    isMinus?: boolean;
  }) => (
    <>
      <tr className="bg-slate-50 border-b border-slate-200">
        <td className="px-3 py-1.5 font-semibold text-slate-700 text-xs">{label}</td>
        <td />
      </tr>
      {gs.filter(g => (g[field] as number) > 0).map(g => (
        <tr key={g.groupName} className="border-b border-gray-100">
          <td className="px-3 py-1 pl-6 text-gray-600 text-xs">{g.groupName}</td>
          <td className="px-3 py-1 text-right text-xs font-mono">{isMinus ? `(${fmt(g[field] as number)})` : fmt(g[field] as number)}</td>
        </tr>
      ))}
      <tr className="bg-gray-50 border-b border-gray-200">
        <td className="px-3 py-1.5 font-medium text-gray-700 text-xs">{totalLabel}</td>
        <td className="px-3 py-1.5 text-right font-semibold text-xs font-mono">{isMinus ? `(${fmt(total)})` : fmt(total)}</td>
      </tr>
    </>
  );

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      {locationLabel !== "All Locations" && (
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
          Location: {locationLabel}
        </div>
      )}

      {/* Summary bar */}
      <div className={`px-4 py-3 flex items-center justify-between ${isProfit ? "bg-green-50 border-b border-green-200" : "bg-red-50 border-b border-red-200"}`}>
        <div>
          <div className={`text-xs font-semibold ${isProfit ? "text-green-700" : "text-red-700"}`}>
            {isProfit ? "Gross Profit" : "Gross Loss"}
          </div>
          <div className={`text-2xl font-bold mt-0.5 ${isProfit ? "text-green-800" : "text-red-800"}`}>
            ₹ {fmt(isProfit ? data.grossProfit : data.grossLoss)}
          </div>
        </div>
        <div className="text-right text-xs text-gray-500 space-y-0.5">
          <div>Net Sales: <span className="font-medium text-gray-700">₹ {fmt(data.netSales)}</span></div>
          <div>Net Purchase: <span className="font-medium text-gray-700">₹ {fmt(data.netPurchase)}</span></div>
          <div>Closing Stock: <span className="font-medium text-gray-700">₹ {fmt(data.closingStockValue)}</span></div>
        </div>
      </div>

      {/* T-Account tables */}
      <div className="grid grid-cols-2 divide-x divide-gray-200">
        {/* Dr Side */}
        <div>
          <div className="bg-red-600 text-white text-xs font-bold px-4 py-2 text-center tracking-wide">
            Dr (Debit Side)
          </div>
          <table className="w-full">
            <tbody>
              {/* Opening Stock */}
              <DrSection
                label="Opening Stock"
                groups={groups}
                field="openingStock"
                totalLabel="Total Opening Stock"
                total={data.openingStockValue}
              />

              {/* Purchases */}
              <DrSection
                label="Purchases"
                groups={groups}
                field="purchase"
                totalLabel="Total Purchases"
                total={data.purchase}
              />

              {/* Purchase Return */}
              {data.purchaseReturn > 0 && (
                <DrSection
                  label="Less: Purchase Return"
                  groups={groups}
                  field="purchaseReturn"
                  totalLabel="Total Purchase Return"
                  total={data.purchaseReturn}
                  isMinus
                />
              )}

              {/* Net Purchase */}
              <tr className="bg-blue-50 border-b border-blue-200">
                <td className="px-3 py-2 font-bold text-blue-800 text-xs">Net Purchases</td>
                <td className="px-3 py-2 text-right font-bold text-blue-800 text-xs font-mono">{fmt(data.netPurchase)}</td>
              </tr>

              {/* Trade Expenses */}
              {data.tradeExpenses > 0 && (
                <tr className="border-b border-gray-100">
                  <td className="px-3 py-1.5 text-gray-700 text-xs">Trade Expenses (Issues / Adj Out)</td>
                  <td className="px-3 py-1.5 text-right text-xs font-mono">{fmt(data.tradeExpenses)}</td>
                </tr>
              )}

              {/* Direct Expenses */}
              {(data.directExpenses?.length ?? 0) > 0 && (
                <>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <td className="px-3 py-1.5 font-semibold text-slate-700 text-xs">Direct Expenses</td>
                    <td />
                  </tr>
                  {data.directExpenses.map(e => (
                    <tr key={e.name} className="border-b border-gray-100">
                      <td className="px-3 py-1 pl-6 text-gray-600 text-xs">{e.name}</td>
                      <td className="px-3 py-1 text-right text-xs font-mono">{fmt(e.amount)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <td className="px-3 py-1.5 font-medium text-gray-700 text-xs">Total Direct Expenses</td>
                    <td className="px-3 py-1.5 text-right font-semibold text-xs font-mono">{fmt(data.totalDirectExpenses)}</td>
                  </tr>
                </>
              )}

              {/* Gross Profit */}
              {isProfit && (
                <tr className="bg-green-50 border-b border-green-200">
                  <td className="px-3 py-2 font-bold text-green-700 text-xs italic">Gross Profit c/d</td>
                  <td className="px-3 py-2 text-right font-bold text-green-700 text-xs font-mono">{fmt(data.grossProfit)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-red-700 text-white">
                <td className="px-3 py-2 font-bold text-xs">Total</td>
                <td className="px-3 py-2 text-right font-bold text-xs font-mono">{fmt(data.totalDebit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Cr Side */}
        <div>
          <div className="bg-green-600 text-white text-xs font-bold px-4 py-2 text-center tracking-wide">
            Cr (Credit Side)
          </div>
          <table className="w-full">
            <tbody>
              {/* Sales */}
              <CrSection
                label="Sales"
                groups={groups}
                field="sale"
                totalLabel="Total Sales"
                total={data.sales}
              />

              {/* Sale Return */}
              {data.saleReturn > 0 && (
                <CrSection
                  label="Less: Sale Return"
                  groups={groups}
                  field="saleReturn"
                  totalLabel="Total Sale Return"
                  total={data.saleReturn}
                  isMinus
                />
              )}

              {/* Net Sales */}
              <tr className="bg-blue-50 border-b border-blue-200">
                <td className="px-3 py-2 font-bold text-blue-800 text-xs">Net Sales</td>
                <td className="px-3 py-2 text-right font-bold text-blue-800 text-xs font-mono">{fmt(data.netSales)}</td>
              </tr>

              {/* Trade Income */}
              {data.tradeIncome > 0 && (
                <tr className="border-b border-gray-100">
                  <td className="px-3 py-1.5 text-gray-700 text-xs">Trade Income (Adj In)</td>
                  <td className="px-3 py-1.5 text-right text-xs font-mono">{fmt(data.tradeIncome)}</td>
                </tr>
              )}

              {/* Closing Stock */}
              <CrSection
                label="Closing Stock"
                groups={groups}
                field="closingStock"
                totalLabel="Total Closing Stock"
                total={data.closingStockValue}
              />

              {/* Direct Income */}
              {(data.directIncome?.length ?? 0) > 0 && (
                <>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <td className="px-3 py-1.5 font-semibold text-slate-700 text-xs">Direct Income</td>
                    <td />
                  </tr>
                  {data.directIncome.map(e => (
                    <tr key={e.name} className="border-b border-gray-100">
                      <td className="px-3 py-1 pl-6 text-gray-600 text-xs">{e.name}</td>
                      <td className="px-3 py-1 text-right text-xs font-mono">{fmt(e.amount)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <td className="px-3 py-1.5 font-medium text-gray-700 text-xs">Total Direct Income</td>
                    <td className="px-3 py-1.5 text-right font-semibold text-xs font-mono">{fmt(data.totalDirectIncome)}</td>
                  </tr>
                </>
              )}

              {/* Gross Loss */}
              {!isProfit && data.grossLoss > 0 && (
                <tr className="bg-red-50 border-b border-red-200">
                  <td className="px-3 py-2 font-bold text-red-700 text-xs italic">Gross Loss c/d</td>
                  <td className="px-3 py-2 text-right font-bold text-red-700 text-xs font-mono">{fmt(data.grossLoss)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-green-700 text-white">
                <td className="px-3 py-2 font-bold text-xs">Total</td>
                <td className="px-3 py-2 text-right font-bold text-xs font-mono">{fmt(data.totalCredit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function TradingAccount() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [selectedLocs, setSelectedLocs] = useState<LocOpt[]>([]);
  const [valuation, setValuation] = useState(() => localStorage.getItem("inv_valuation_method") ?? "LastPurchaseRate");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<inventoryReportApi.TradingAccount[]>([]);
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);

  useEffect(() => {
    inventoryApi.getLocations(branchId).then(l => setLocations(l.data || [])).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      if (selectedLocs.length === 0) {
        // All Locations — single call with locationId=0
        const res = await inventoryReportApi.getTradingAccount(branchId, fromDate, toDate, 0, valuation);
        setResults(res.data ? [res.data] : []);
        if (!res.data) Swal.fire("Info", "No trading data found.", "info");
      } else {
        // Parallel calls per selected location
        const calls = selectedLocs.map(l =>
          inventoryReportApi.getTradingAccount(branchId, fromDate, toDate, l.value, valuation)
        );
        const responses = await Promise.all(calls);
        const data = responses.map(r => r.data).filter(Boolean) as inventoryReportApi.TradingAccount[];
        setResults(data);
        if (!data.length) Swal.fire("Info", "No trading data found for selected locations.", "info");
      }
    } catch (e: unknown) {
      Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error");
    } finally {
      setLoading(false);
    }
  };

  const branchTitle = user.branch_name ?? user.branchCode ?? "Branch";
  const valuationLabel = VALUATION_OPTIONS.find(o => o.value === valuation)?.label ?? valuation;
  const locationLabel =
    selectedLocs.length === 0 ? "All Locations" :
    selectedLocs.length === 1 ? selectedLocs[0].label :
    `${selectedLocs.length} Locations`;
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}  |  Location: ${locationLabel}  |  Valuation: ${valuationLabel}`;

  const buildExportRows = (): ExportRow[] => {
    const rows: ExportRow[] = [];
    for (const data of results) {
      if (rows.length > 0) rows.push({ style: "info", cells: ["", "", "", ""], spanFirst: 4 });
      if (results.length > 1) {
        rows.push({ style: "subtotal", cells: [`Location: ${data.locationName}`, "", "", ""], spanFirst: 4 });
      }
      rows.push({ style: "info", cells: [filterSummary, "", "", ""], spanFirst: 4 });

      const isProfit = data.grossProfit > 0;
      const groups = data.groups ?? [];

      const drItems: string[][] = [];
      const crItems: string[][] = [];

      // Opening Stock
      drItems.push(["Opening Stock", ""]);
      groups.filter(g => g.openingStock > 0).forEach(g => drItems.push([`  ${g.groupName}`, fmt(g.openingStock)]));
      drItems.push(["Total Opening Stock", fmt(data.openingStockValue)]);

      // Purchases
      drItems.push(["Purchases", ""]);
      groups.filter(g => g.purchase > 0).forEach(g => drItems.push([`  ${g.groupName}`, fmt(g.purchase)]));
      drItems.push(["Total Purchases", fmt(data.purchase)]);

      if (data.purchaseReturn > 0) {
        drItems.push(["Less: Purchase Return", ""]);
        groups.filter(g => g.purchaseReturn > 0).forEach(g => drItems.push([`  ${g.groupName}`, `(${fmt(g.purchaseReturn)})`]));
        drItems.push(["Total Purchase Return", `(${fmt(data.purchaseReturn)})`]);
      }

      drItems.push(["Net Purchases", fmt(data.netPurchase)]);
      if (data.tradeExpenses > 0) drItems.push(["Trade Expenses", fmt(data.tradeExpenses)]);
      if ((data.directExpenses?.length ?? 0) > 0) {
        drItems.push(["Direct Expenses", ""]);
        data.directExpenses.forEach(e => drItems.push([`  ${e.name}`, fmt(e.amount)]));
        drItems.push(["Total Direct Expenses", fmt(data.totalDirectExpenses)]);
      }
      if (isProfit) drItems.push(["Gross Profit c/d", fmt(data.grossProfit)]);

      // Sales
      crItems.push(["Sales", ""]);
      groups.filter(g => g.sale > 0).forEach(g => crItems.push([`  ${g.groupName}`, fmt(g.sale)]));
      crItems.push(["Total Sales", fmt(data.sales)]);

      if (data.saleReturn > 0) {
        crItems.push(["Less: Sale Return", ""]);
        groups.filter(g => g.saleReturn > 0).forEach(g => crItems.push([`  ${g.groupName}`, `(${fmt(g.saleReturn)})`]));
        crItems.push(["Total Sale Return", `(${fmt(data.saleReturn)})`]);
      }

      crItems.push(["Net Sales", fmt(data.netSales)]);
      if (data.tradeIncome > 0) crItems.push(["Trade Income", fmt(data.tradeIncome)]);

      crItems.push(["Closing Stock", ""]);
      groups.filter(g => g.closingStock > 0).forEach(g => crItems.push([`  ${g.groupName}`, fmt(g.closingStock)]));
      crItems.push(["Total Closing Stock", fmt(data.closingStockValue)]);

      if ((data.directIncome?.length ?? 0) > 0) {
        crItems.push(["Direct Income", ""]);
        data.directIncome.forEach(e => crItems.push([`  ${e.name}`, fmt(e.amount)]));
        crItems.push(["Total Direct Income", fmt(data.totalDirectIncome)]);
      }
      if (!isProfit && data.grossLoss > 0) crItems.push(["Gross Loss c/d", fmt(data.grossLoss)]);

      const maxLen = Math.max(drItems.length, crItems.length);
      for (let i = 0; i < maxLen; i++) {
        rows.push({ cells: [...(drItems[i] ?? ["", ""]), ...(crItems[i] ?? ["", ""])] });
      }
      rows.push({ style: "total", cells: ["Total", fmt(data.totalDebit), "Total", fmt(data.totalCredit)] });
    }
    return rows;
  };

  const cols = [
    { header: "Dr Side" },
    { header: "Amount (₹)", align: "right" as const },
    { header: "Cr Side" },
    { header: "Amount (₹)", align: "right" as const },
  ];

  const locOpts: LocOpt[] = locations.map(l => ({ value: l.id, label: l.name }));

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-zinc-50 to-gray-50 p-4">
        <div className="bg-gradient-to-r from-slate-700 via-zinc-700 to-gray-700 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors">
            <ArrowLeft size={18} />
          </button>
          <TrendingUp size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Trading Account</h1>
            <p className="text-slate-300 text-xs">Group-wise Debit / Credit with Gross Profit / Loss</p>
          </div>
          <div className="ml-auto flex gap-2">
            {results.length > 0 && (
              <>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"
                >
                  <Printer size={14} /> Print
                </button>
                <button
                  onClick={() => exportToPdf({
                    meta: { title: branchTitle, subtitle: user.address, reportTitle: "Trading Account", filterSummary, fileName: `trading-account-${fromDate}-${toDate}`, landscape: false },
                    columns: cols,
                    rows: buildExportRows(),
                  })}
                  className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"
                >
                  <FileText size={14} /> PDF
                </button>
                <button
                  onClick={() => exportToExcel({
                    meta: { title: branchTitle, subtitle: user.address, reportTitle: "Trading Account", filterSummary, fileName: `trading-account-${fromDate}-${toDate}`, landscape: false },
                    columns: cols,
                    rows: buildExportRows(),
                  })}
                  className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"
                >
                  <FileSpreadsheet size={14} /> Excel
                </button>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">From Date</label>
              <DatePicker value={fromDate} onChange={setFromDate} max={toDate} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">To Date</label>
              <DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">
                Location <span className="text-gray-400">(empty = All)</span>
              </label>
              <Select<LocOpt, true>
                isMulti
                options={locOpts}
                value={selectedLocs}
                onChange={(opts: MultiValue<LocOpt>) => setSelectedLocs(opts as LocOpt[])}
                styles={sel}
                placeholder="All Locations..."
                menuPortalTarget={document.body}
                menuPosition="fixed"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Closing Stock Valuation</label>
              <Select
                options={VALUATION_OPTIONS}
                value={VALUATION_OPTIONS.find(o => o.value === valuation)}
                onChange={o => { const v = o?.value ?? "LastPurchaseRate"; setValuation(v); localStorage.setItem("inv_valuation_method", v); }}
                styles={sel}
                isSearchable={false}
                menuPortalTarget={document.body}
                menuPosition="fixed"
              />
            </div>
          </div>
          <div className="mt-3">
            <button
              onClick={handleSearch}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"
            >
              <Search size={15} /> {loading ? "Loading..." : "Show Account"}
            </button>
          </div>
        </div>

        {results.length > 0 && (
          <div className="space-y-6">
            {results.map((d, i) => (
              <TradingPanel
                key={i}
                data={d}
                locationLabel={selectedLocs.length === 0 ? "All Locations" : (selectedLocs.find(l => l.label === d.locationName)?.label ?? d.locationName)}
              />
            ))}
          </div>
        )}
      </div>
    } />
  );
}
