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
import Select from "react-select";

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

export default function TradingAccount() {
  const navigate = useNavigate();
  const user = useSelector((s: RootState) => s.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFrom = getSessionFromDate(user.sessionInfo, workingDate);

  const [fromDate, setFromDate] = useState(sessionFrom);
  const [toDate, setToDate] = useState(workingDate);
  const [locationId, setLocationId] = useState(0);
  const [valuation, setValuation] = useState(() => localStorage.getItem("inv_valuation_method") ?? "LastPurchaseRate");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<inventoryReportApi.TradingAccount | null>(null);
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);

  useEffect(() => {
    inventoryApi.getLocations(branchId).then(l => setLocations(l.data || [])).catch(() => {});
  }, [branchId]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await inventoryReportApi.getTradingAccount(branchId, fromDate, toDate, locationId, valuation);
      setData(res.data ?? null);
      if (!res.data) Swal.fire("Info", "No trading data found.", "info");
    } catch (e: unknown) { Swal.fire("Error", e instanceof Error ? e.message : "Failed to load report.", "error"); }
    finally { setLoading(false); }
  };

  const branchTitle = user.branch_name ?? user.branchCode ?? "Branch";
  const valuationLabel = VALUATION_OPTIONS.find(o => o.value === valuation)?.label ?? valuation;
  const locationLabel = locationId > 0 ? (locations.find(l => l.id === locationId)?.name ?? "Selected") : "All Locations";
  const fmtD = (s: string) => s.split("-").reverse().join("-");
  const filterSummary = `Period: ${fmtD(fromDate)} to ${fmtD(toDate)}  |  Location: ${locationLabel}  |  Valuation: ${valuationLabel}`;

  const buildExportRows = (): ExportRow[] => {
    if (!data) return [];
    const isProfit = data.grossProfit > 0;
    const rows: ExportRow[] = [
      { style: "info", cells: [`Period: ${fromDate} to ${toDate}  |  Location: ${locationLabel}  |  Valuation: ${valuationLabel}`], spanFirst: 1 },
    ];
    const drItems: string[][] = [
      ["Opening Stock", fmt(data.openingStockValue)],
      ["Purchase", fmt(data.purchase)],
      ["Less: Purchase Return", `(${fmt(data.purchaseReturn)})`],
      ["Net Purchase", fmt(data.netPurchase)],
      ...(data.tradeExpenses > 0 ? [["Trade Expenses (Issues/Adj)", fmt(data.tradeExpenses)]] : []),
      ...(isProfit ? [["Gross Profit c/d", fmt(data.grossProfit)]] : []),
    ];
    const crItems: string[][] = [
      ["Sale", fmt(data.sales)],
      ["Less: Sale Return", `(${fmt(data.saleReturn)})`],
      ["Net Sale", fmt(data.netSales)],
      ...(data.tradeIncome > 0 ? [["Trade Income (Adj In)", fmt(data.tradeIncome)]] : []),
      ["Closing Stock", fmt(data.closingStockValue)],
      ...(!isProfit && data.grossLoss > 0 ? [["Gross Loss c/d", fmt(data.grossLoss)]] : []),
    ];
    const maxLen = Math.max(drItems.length, crItems.length);
    for (let i = 0; i < maxLen; i++) rows.push({ cells: [...(drItems[i] ?? ["", ""]), ...(crItems[i] ?? ["", ""])] });
    rows.push({ style: "total", cells: ["Total", fmt(data.totalDebit), "Total", fmt(data.totalCredit)] });
    return rows;
  };

  const cols = [{ header: "Dr Side" }, { header: "Amount (₹)", align: "right" as const }, { header: "Cr Side" }, { header: "Amount (₹)", align: "right" as const }];
  const locOpts = [{ value: 0, label: "All Locations" }, ...locations.map(l => ({ value: l.id, label: l.name }))];
  const isProfit = data ? data.grossProfit > 0 : true;
  const profitLossAmt = data ? (isProfit ? data.grossProfit : data.grossLoss) : 0;

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-zinc-50 to-gray-50 p-4">
        <div className="bg-gradient-to-r from-slate-700 via-zinc-700 to-gray-700 rounded-xl shadow-lg p-4 mb-4 flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><ArrowLeft size={18} /></button>
          <TrendingUp size={22} className="text-white" />
          <div>
            <h1 className="text-lg font-bold text-white">Trading Account</h1>
            <p className="text-slate-300 text-xs">Debit/Credit format with Gross Profit/Loss calculation</p>
          </div>
          <div className="ml-auto flex gap-2">
            {data && (<>
              <button onClick={() => window.print()} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><Printer size={14} /> Print</button>
              <button onClick={() => exportToPdf({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Trading Account", filterSummary, fileName: `trading-account-${fromDate}-${toDate}`, landscape: false }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileText size={14} /> PDF</button>
              <button onClick={() => exportToExcel({ meta: { title: branchTitle, subtitle: user.address, reportTitle: "Trading Account", filterSummary, fileName: `trading-account-${fromDate}-${toDate}`, landscape: false }, columns: cols, rows: buildExportRows() })} className="flex items-center gap-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs"><FileSpreadsheet size={14} /> Excel</button>
            </>)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div><label className="text-xs font-medium text-gray-600 block mb-1">From Date</label><DatePicker value={fromDate} onChange={setFromDate} max={toDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">To Date</label><DatePicker value={toDate} onChange={setToDate} min={fromDate} max={workingDate} /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Location</label><Select options={locOpts} value={locOpts.find(o => o.value === locationId)} onChange={o => setLocationId(o?.value ?? 0)} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
            <div><label className="text-xs font-medium text-gray-600 block mb-1">Closing Stock Valuation</label><Select options={VALUATION_OPTIONS} value={VALUATION_OPTIONS.find(o => o.value === valuation)} onChange={o => { const v = o?.value ?? "LastPurchaseRate"; setValuation(v); localStorage.setItem("inv_valuation_method", v); }} styles={sel} isSearchable={false} menuPortalTarget={document.body} menuPosition="fixed" /></div>
          </div>
          <div className="mt-3">
            <button onClick={handleSearch} disabled={loading} className="flex items-center gap-2 px-5 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-sm font-medium disabled:opacity-60"><Search size={15} /> {loading ? "Loading..." : "Show Account"}</button>
          </div>
        </div>

        {data && (
          <>
            <div className={`rounded-xl p-4 mb-4 flex items-center justify-between ${isProfit ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
              <div>
                <div className={`text-sm font-semibold ${isProfit ? "text-green-700" : "text-red-700"}`}>{isProfit ? "Gross Profit" : "Gross Loss"}</div>
                <div className={`text-3xl font-bold mt-1 ${isProfit ? "text-green-800" : "text-red-800"}`}>₹ {fmt(profitLossAmt)}</div>
              </div>
              <div className="text-right text-xs text-gray-500">
                <div>Net Sale: <span className="font-medium text-gray-700">₹ {fmt(data.netSales)}</span></div>
                <div>Net Purchase: <span className="font-medium text-gray-700">₹ {fmt(data.netPurchase)}</span></div>
                <div>Closing Stock: <span className="font-medium text-gray-700">₹ {fmt(data.closingStockValue)}</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-gray-200">
                <div>
                  <div className="bg-red-600 text-white text-xs font-bold px-4 py-2 text-center tracking-wide">Dr (Debit Side)</div>
                  <table className="w-full text-xs">
                    <tbody>
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 text-gray-700">Opening Stock</td>
                        <td className="px-4 py-2 text-right font-medium">{fmt(data.openingStockValue)}</td>
                      </tr>
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 text-gray-700">Purchase</td>
                        <td className="px-4 py-2 text-right">{fmt(data.purchase)}</td>
                      </tr>
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 pl-6 text-gray-500">Less: Purchase Return</td>
                        <td className="px-4 py-2 text-right text-gray-500">({fmt(data.purchaseReturn)})</td>
                      </tr>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <td className="px-4 py-2 font-semibold text-gray-800">Net Purchase</td>
                        <td className="px-4 py-2 text-right font-semibold">{fmt(data.netPurchase)}</td>
                      </tr>
                      {data.tradeExpenses > 0 && (
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-700">Trade Expenses</td>
                          <td className="px-4 py-2 text-right">{fmt(data.tradeExpenses)}</td>
                        </tr>
                      )}
                      {isProfit && (
                        <tr className="bg-green-50 border-b border-green-200">
                          <td className="px-4 py-2 font-semibold text-green-700">Gross Profit c/d</td>
                          <td className="px-4 py-2 text-right font-semibold text-green-700">{fmt(data.grossProfit)}</td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot><tr className="bg-red-700 text-white">
                      <td className="px-4 py-2 font-bold">Total</td>
                      <td className="px-4 py-2 text-right font-bold">{fmt(data.totalDebit)}</td>
                    </tr></tfoot>
                  </table>
                </div>

                <div>
                  <div className="bg-green-600 text-white text-xs font-bold px-4 py-2 text-center tracking-wide">Cr (Credit Side)</div>
                  <table className="w-full text-xs">
                    <tbody>
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 text-gray-700">Sale</td>
                        <td className="px-4 py-2 text-right">{fmt(data.sales)}</td>
                      </tr>
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 pl-6 text-gray-500">Less: Sale Return</td>
                        <td className="px-4 py-2 text-right text-gray-500">({fmt(data.saleReturn)})</td>
                      </tr>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <td className="px-4 py-2 font-semibold text-gray-800">Net Sale</td>
                        <td className="px-4 py-2 text-right font-semibold">{fmt(data.netSales)}</td>
                      </tr>
                      {data.tradeIncome > 0 && (
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-700">Trade Income</td>
                          <td className="px-4 py-2 text-right">{fmt(data.tradeIncome)}</td>
                        </tr>
                      )}
                      <tr className="border-b border-gray-100">
                        <td className="px-4 py-2 font-semibold text-gray-700">Closing Stock</td>
                        <td className="px-4 py-2 text-right font-semibold text-teal-700">{fmt(data.closingStockValue)}</td>
                      </tr>
                      {!isProfit && data.grossLoss > 0 && (
                        <tr className="bg-red-50 border-b border-red-200">
                          <td className="px-4 py-2 font-semibold text-red-700">Gross Loss c/d</td>
                          <td className="px-4 py-2 text-right font-semibold text-red-700">{fmt(data.grossLoss)}</td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot><tr className="bg-green-700 text-white">
                      <td className="px-4 py-2 font-bold">Total</td>
                      <td className="px-4 py-2 text-right font-bold">{fmt(data.totalCredit)}</td>
                    </tr></tfoot>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    } />
  );
}
