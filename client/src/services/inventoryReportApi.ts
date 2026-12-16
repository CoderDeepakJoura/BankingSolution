import api from './api';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StockTransactionRow {
  date: string;
  voucherId: number;
  voucherNo: number;
  party: string;
  itemId: number;
  item: string;
  unit: string;
  hsnCode: string;
  stockGroup: string;
  location: string;
  qty: number;
  rate: number;
  taxable: number;
  gstRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  gstType: string;  // "CGST+SGST" | "IGST"
}

export interface StockTransferRow {
  date: string;
  voucherNo: number;
  fromLocation: string;
  toLocation: string;
  stockGroup: string;
  item: string;
  unit: string;
  qty: number;
  fifoCost: number;
  value: number;
}

export interface StockMovement {
  qty: number;
  amount: number;
}

export interface StockGroupDetailItem {
  itemId: number;
  item: string;
  unit: string;
  hsnCode: string;
  opening: StockMovement;
  purchase: StockMovement;
  purchaseReturn: StockMovement;
  sale: StockMovement;
  saleReturn: StockMovement;
  stockIn: StockMovement;
  stockOut: StockMovement;
  closing: StockMovement;
}

export interface StockGroupDetail {
  groupId: number;
  groupName: string;
  items: StockGroupDetailItem[];
  groupTotal: StockGroupDetailItem;
}

export interface StockRegisterRow {
  date: string;
  voucherNo: number;
  voucherType: string;
  particulars: string;
  inQty: number;
  inRate: number;
  inAmt: number;
  outQty: number;
  outRate: number;
  outAmt: number;
  closingQty: number;
  closingAmt: number;
  isOpening: boolean;
}

export interface TradingAccountGroup {
  groupName: string;
  openingStock: number;
  purchase: number;
  purchaseReturn: number;
  sale: number;
  saleReturn: number;
  tradeExpenses: number;
  tradeIncome: number;
  closingStock: number;
}

export interface LocationTradingGroup {
  groupId: number;
  groupName: string;
  opening: number;
  purchase: number;
  purchaseReturn: number;
  sale: number;
  saleReturn: number;
  stockIn: number;
  stockOut: number;
  closing: number;
}

export interface LocationTradingAccount {
  groups: LocationTradingGroup[];
  totalOpening: number;
  totalPurchase: number;
  totalPurchaseReturn: number;
  netPurchase: number;
  totalSale: number;
  totalSaleReturn: number;
  netSales: number;
  totalClosing: number;
  totalStockIn: number;
  totalStockOut: number;
  grossProfit: number;
  grossLoss: number;
  grandTotal: number;
}

export interface DirectAccountItem {
  name: string;
  amount: number;
}

export interface TradingAccount {
  locationName: string;
  // Debit side
  openingStockValue: number;
  purchase: number;
  purchaseReturn: number;
  netPurchase: number;
  tradeExpenses: number;
  directExpenses: DirectAccountItem[];
  totalDirectExpenses: number;
  grossProfit: number;
  // Credit side
  sales: number;
  saleReturn: number;
  netSales: number;
  tradeIncome: number;
  closingStockValue: number;
  directIncome: DirectAccountItem[];
  totalDirectIncome: number;
  grossLoss: number;
  // Totals
  totalDebit: number;
  totalCredit: number;
  groups: TradingAccountGroup[];
}

// ── API calls ─────────────────────────────────────────────────────────────────

function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') p.append(k, String(v));
  }
  return p.toString();
}

export const getTransactionReport = (
  branchId: number, subType: number,
  fromDate: string, toDate: string,
  locationId = 0, stockGroupId = 0, itemId = 0,
  partyAccId = 0, gstType?: string, consolidate = false,
  gstRate?: number
) =>
  api.makeRequest<StockTransactionRow[]>(
    `/StockReport/transaction?${qs({ branchId, subType, fromDate, toDate, locationId, stockGroupId, itemId, partyAccId, gstType, consolidate, gstRate })}`,
    { method: 'GET' }
  );

export const getDistinctGstRates = (branchId: number) =>
  api.makeRequest<number[]>(`/StockReport/gst-rates?${qs({ branchId })}`, { method: 'GET' });

export const getTransferReport = (
  branchId: number, fromDate: string, toDate: string,
  fromLocId = 0, toLocId = 0, stockGroupId = 0, itemId = 0
) =>
  api.makeRequest<StockTransferRow[]>(
    `/StockReport/transfer?${qs({ branchId, fromDate, toDate, fromLocId, toLocId, stockGroupId, itemId })}`,
    { method: 'GET' }
  );

export const getStockGroupDetail = (
  branchId: number, fromDate: string, toDate: string,
  locationId = 0, stockGroupId = 0, itemId = 0, valuationMethod = 'WeightedAverage'
) =>
  api.makeRequest<StockGroupDetail[]>(
    `/StockReport/stock-group-detail?${qs({ branchId, fromDate, toDate, locationId, stockGroupId, itemId, valuationMethod })}`,
    { method: 'GET' }
  );

export const getItemRegister = (
  branchId: number, itemId: number, fromDate: string, toDate: string,
  locationId = 0, stockGroupId = 0, valuationMethod = 'LastPurchaseRate'
) =>
  api.makeRequest<StockRegisterRow[]>(
    `/StockReport/item-register?${qs({ branchId, itemId, fromDate, toDate, locationId, stockGroupId, valuationMethod })}`,
    { method: 'GET' }
  );

export const getTradingAccount = (
  branchId: number, fromDate: string, toDate: string,
  locationId = 0, valuationMethod = 'WeightedAverage'
) =>
  api.makeRequest<TradingAccount>(
    `/StockReport/trading-account?${qs({ branchId, fromDate, toDate, locationId, valuationMethod })}`,
    { method: 'GET' }
  );

export const getLocationTradingAccount = (
  branchId: number, fromDate: string, toDate: string,
  locationId = 0, groupId = 0, valuationMethod = 'LastPurchaseRate'
) =>
  api.makeRequest<LocationTradingAccount>(
    `/StockReport/location-trading?${qs({ branchId, fromDate, toDate, locationId, groupId, valuationMethod })}`,
    { method: 'GET' }
  );
