import api from './api';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface InventoryLocation {
  id: number; branchid: number; code: string; name: string; description?: string; isactive: boolean;
  loadingaccid?: number; roundoffaccid?: number; salesmanaccid?: number;
  otherdirectincomeaccid?: number; otherdirectexpenseaccid?: number;
}
export interface StockGroup {
  id: number; branchid: number; code: string; name: string; parentid?: number; isactive: boolean;
  salesaccid?: number; purchaseaccid?: number; salesreturnaccid?: number;
  purchasereturnaccid?: number; stocktransferaccid?: number;
}
export interface UnitItem {
  id: number; branchid: number; code: string; name: string; isactive: boolean;
}
export interface ItemMaster {
  id: number; branchid: number; code: string; name: string;
  stockgroupid: number; unitid: number; hsncode: string; taxtypeid?: number;
  purchaseprice: number; saleprice: number;
  minstock: number; maxstock: number; openingstock: number; openingstockval: number;
  locationid?: number; description?: string; isactive: boolean;
}

// ── Location ──────────────────────────────────────────────────────────────────

export const getLocations = (branchId: number) =>
  api.makeRequest<InventoryLocation[]>(`/InventoryMaster/get_locations/${branchId}`, { method: 'POST' });

export const createLocation = (dto: Omit<InventoryLocation, 'id'> & { Id: number }) =>
  api.makeRequest(`/InventoryMaster/create_location`, { method: 'POST', body: JSON.stringify(dto) });

export const modifyLocation = (dto: InventoryLocation & { Id: number; BranchId: number; Code: string; Name: string; Description?: string; IsActive: boolean }) =>
  api.makeRequest(`/InventoryMaster/modify_location`, { method: 'POST', body: JSON.stringify(dto) });

export const deleteLocation = (id: number, branchId: number) =>
  api.makeRequest(`/InventoryMaster/delete_location`, { method: 'POST', body: JSON.stringify({ Id: id, BranchId: branchId }) });

// ── Stock Group ───────────────────────────────────────────────────────────────

export const getStockGroups = (branchId: number) =>
  api.makeRequest<StockGroup[]>(`/InventoryMaster/get_stock_groups/${branchId}`, { method: 'POST' });

export const createStockGroup = (body: object) =>
  api.makeRequest(`/InventoryMaster/create_stock_group`, { method: 'POST', body: JSON.stringify(body) });

export const modifyStockGroup = (body: object) =>
  api.makeRequest(`/InventoryMaster/modify_stock_group`, { method: 'POST', body: JSON.stringify(body) });

export const deleteStockGroup = (id: number, branchId: number) =>
  api.makeRequest(`/InventoryMaster/delete_stock_group`, { method: 'POST', body: JSON.stringify({ Id: id, BranchId: branchId }) });

// ── Unit ──────────────────────────────────────────────────────────────────────

export const getUnits = (branchId: number) =>
  api.makeRequest<UnitItem[]>(`/InventoryMaster/get_units/${branchId}`, { method: 'POST' });

export const createUnit = (body: object) =>
  api.makeRequest(`/InventoryMaster/create_unit`, { method: 'POST', body: JSON.stringify(body) });

export const modifyUnit = (body: object) =>
  api.makeRequest(`/InventoryMaster/modify_unit`, { method: 'POST', body: JSON.stringify(body) });

export const deleteUnit = (id: number, branchId: number) =>
  api.makeRequest(`/InventoryMaster/delete_unit`, { method: 'POST', body: JSON.stringify({ Id: id, BranchId: branchId }) });

// ── Item Master ───────────────────────────────────────────────────────────────

export const getItems = (branchId: number) =>
  api.makeRequest<ItemMaster[]>(`/InventoryMaster/get_items/${branchId}`, { method: 'POST' });

export const createItem = (body: object) =>
  api.makeRequest(`/InventoryMaster/create_item`, { method: 'POST', body: JSON.stringify(body) });

export const modifyItem = (body: object) =>
  api.makeRequest(`/InventoryMaster/modify_item`, { method: 'POST', body: JSON.stringify(body) });

export const deleteItem = (id: number, branchId: number) =>
  api.makeRequest(`/InventoryMaster/delete_item`, { method: 'POST', body: JSON.stringify({ Id: id, BranchId: branchId }) });

// ── Stock Voucher ─────────────────────────────────────────────────────────────

export interface StockAccountSettings {
  branchId: number;
  purchaseAccId: number; purchaseAccName?: string;
  salesAccId: number;    salesAccName?: string;
  issueAccId: number;    issueAccName?: string;
  adjustmentAccId: number; adjustmentAccName?: string;
  createVoucherWithBill: boolean;
}

export interface StockLocationBalance {
  itemId: number; itemCode: string; itemName: string; unitName: string; availableQty: number;
}

export interface StockBillSummary {
  voucherId: number; voucherNo: number; voucherDate: string; partyName: string; total: number;
}

export interface StockBillDetail {
  itemId: number; itemName: string; locationId?: number; locationName: string;
  originalQty: number; alreadyReturnedQty: number; returnableQty: number;
  rate: number; taxTypeId?: number; taxPercent: number;
}

export interface SaleBillAdjustmentResult {
  adjType: string; accId: number; accName?: string; amount: number; isAdd: boolean;
}

export interface SaleBillSummary {
  id: number; billno: number; billdate: string; customertype: string;
  customerid?: number; customername?: string; locationid?: number;
  subtotal: number; taxamount: number; totalamount: number;
  saletype: string; cashpaid: number; adjamount: number; netbillamount: number;
  isposted: boolean; voucherid?: number; narration?: string; createdat: string;
}

export interface SaleBillResult {
  id: number; branchId: number; billNo: number; billDate: string;
  customerType: string; customerId?: number; customerName?: string;
  locationId?: number; locationName?: string;
  subtotal: number; taxAmount: number; totalAmount: number;
  saleType: string; cashPaid: number; adjAmount: number; netBillAmount: number;
  isPosted: boolean; voucherId?: number; narration?: string; createdAt: string;
  items: SaleBillDetailResult[];
  adjustments: SaleBillAdjustmentResult[];
}

export interface SaleBillDetailResult {
  itemId: number; itemName: string; locationId?: number;
  qty: number; rate: number; amount: number;
  taxTypeId?: number; taxPercent: number; taxAmount: number; netAmount: number;
}

export interface StockVoucherItem {
  itemId: number; locationId?: number;
  qty: number; rate: number;
  taxTypeId?: number; taxPercent: number;
}

export interface StockBalanceRow {
  itemId: number; itemCode: string; itemName: string; unitName: string;
  openingQty: number; purchaseQty: number; saleQty: number;
  issueQty: number; adjustmentIn: number; adjustmentOut: number;
  closingQty: number; closingValue: number;
}

export const getStockSettings = (branchId: number) =>
  api.makeRequest<StockAccountSettings>(`/StockVoucher/settings/${branchId}`, { method: 'GET' });

export const saveStockSettings = (dto: object) =>
  api.makeRequest(`/StockVoucher/settings`, { method: 'POST', body: JSON.stringify(dto) });

export const saveStockVoucher = (dto: object) =>
  api.makeRequest(`/StockVoucher/save`, { method: 'POST', body: JSON.stringify(dto) });

export const updateStockVoucher = (voucherId: number, dto: object) =>
  api.makeRequest(`/StockVoucher/${voucherId}`, { method: 'PUT', body: JSON.stringify(dto) });

export const getStockVoucherById = (voucherId: number, branchId: number) =>
  api.makeRequest<any>(`/StockVoucher/${voucherId}/${branchId}`, { method: 'GET' });

export const getStockBalance = (branchId: number) =>
  api.makeRequest<StockBalanceRow[]>(`/StockVoucher/balance/${branchId}`, { method: 'GET' });

export const getStockBalanceByLocation = (branchId: number, locationId: number) =>
  api.makeRequest<StockLocationBalance[]>(`/StockVoucher/stock_balance_by_location/${branchId}/${locationId}`, { method: 'GET' });

export const getAvailableQty = (branchId: number, itemId: number, locationId: number) =>
  api.makeRequest<{ availableQty: number }>(`/StockVoucher/available_qty/${branchId}/${itemId}/${locationId}`, { method: 'GET' });

export const getPurchaseBills = (branchId: number, locationId = 0) =>
  api.makeRequest<StockBillSummary[]>(`/StockVoucher/purchase_bills/${branchId}${locationId > 0 ? `?locationId=${locationId}` : ''}`, { method: 'GET' });

export const getPurchaseBillDetails = (voucherId: number, branchId: number, locationId = 0) =>
  api.makeRequest<StockBillDetail[]>(`/StockVoucher/purchase_bill_details/${voucherId}/${branchId}${locationId > 0 ? `?locationId=${locationId}` : ''}`, { method: 'GET' });

export const getSaleBills = (branchId: number, locationId = 0) =>
  api.makeRequest<StockBillSummary[]>(`/StockVoucher/sale_bills/${branchId}${locationId > 0 ? `?locationId=${locationId}` : ''}`, { method: 'GET' });

export const getSaleBillDetails = (voucherId: number, branchId: number, locationId = 0) =>
  api.makeRequest<StockBillDetail[]>(`/StockVoucher/sale_bill_details/${voucherId}/${branchId}${locationId > 0 ? `?locationId=${locationId}` : ''}`, { method: 'GET' });

export const getNextItemCode = (branchId: number) =>
  api.makeRequest<{ code: string }>(`/InventoryMaster/next_item_code/${branchId}`, { method: 'GET' });

// ── Sale Bill ─────────────────────────────────────────────────────────────────

export const listSaleBills = (branchId: number, isPosted?: boolean) => {
  const q = isPosted !== undefined ? `?isPosted=${isPosted}` : '';
  return api.makeRequest<SaleBillSummary[]>(`/SaleBill/list/${branchId}${q}`, { method: 'GET' });
};

export const getSaleBill = (id: number, branchId: number) =>
  api.makeRequest<SaleBillResult>(`/SaleBill/${id}/${branchId}`, { method: 'GET' });

export const saveSaleBill = (dto: object) =>
  api.makeRequest(`/SaleBill/save`, { method: 'POST', body: JSON.stringify(dto) });

export const deleteSaleBill = (id: number, branchId: number) =>
  api.makeRequest(`/SaleBill/${id}/${branchId}`, { method: 'DELETE' });

export const postSaleBills = (dto: object) =>
  api.makeRequest(`/SaleBill/post`, { method: 'POST', body: JSON.stringify(dto) });

// ── Item Opening Stock (per-location) ─────────────────────────────────────────

export interface ItemOpeningStockRow {
  id?: number;
  locationid?: number;
  qty: number;
  value: number;
}

export const getItemOpeningStock = (branchId: number, itemId: number) =>
  api.makeRequest<ItemOpeningStockRow[]>(`/InventoryMaster/opening_stock/${branchId}/${itemId}`, { method: 'GET' });

export const saveItemOpeningStock = (branchId: number, itemId: number, rows: { LocationId?: number; Qty: number; Value: number }[]) =>
  api.makeRequest(`/InventoryMaster/save_opening_stock`, { method: 'POST', body: JSON.stringify({ BranchId: branchId, ItemId: itemId, Rows: rows }) });
