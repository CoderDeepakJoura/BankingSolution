import React, { useEffect, useState, useCallback } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate, useLocation } from "react-router-dom";
import Swal from "sweetalert2";
import {
  ArrowLeft,
  Boxes,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  FileText,
  TrendingUp,
  IndianRupee,
  AlertCircle,
} from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import api from "../../services/api";
import { VoucherPreview } from "../../services/vouchers/voucherOperationsApi";
import { Pencil, X } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AccOption  { value: number; label: string; }
interface ItemOption { value: number; label: string; hsnCode?: string; taxTypeId?: number; purchasePrice?: number; salePrice?: number; }
interface TaxOption  { value: number; label: string; }
interface LocOption  { value: number; label: string; }

interface ItemRow {
  id: string;
  itemId: number;
  locationId: number;
  qty: string;
  rate: string;
  taxTypeId: number;
  taxRate: string;
  amount: number;
  taxAmount: number;
  netAmount: number;
}

const SUB_TYPES = [
  { value: 64, label: "Stock Purchase",         hasParty: true,  partyLabel: "Supplier / Cash" },
  { value: 65, label: "Stock Sale",             hasParty: true,  partyLabel: "Customer / Cash" },
  { value: 66, label: "Stock Issue",            hasParty: false, partyLabel: "" },
  { value: 67, label: "Purchase Return",        hasParty: true,  partyLabel: "Supplier / Cash" },
  { value: 68, label: "Sale Return",            hasParty: true,  partyLabel: "Customer / Cash" },
  { value: 69, label: "Stock Adjustment (In)",  hasParty: false, partyLabel: "" },
  { value: 70, label: "Stock Adjustment (Out)", hasParty: false, partyLabel: "" },
];

const EMPTY_ROW = (): ItemRow => ({
  id: crypto.randomUUID(),
  itemId: 0, locationId: 0,
  qty: "", rate: "",
  taxTypeId: 0, taxRate: "",
  amount: 0, taxAmount: 0, netAmount: 0,
});

// Select styles matching cash voucher (blue-focused, 2px border)
const SEL = {
  control: (b: any, s: any) => ({
    ...b,
    minHeight: "48px",
    borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb",
    borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" },
    cursor: "pointer",
  }),
};

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b,
    minHeight: "38px",
    borderWidth: "1.5px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb",
    borderRadius: "0.375rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.15)" : "none",
    fontSize: "13px",
    cursor: "pointer",
  }),
};

// ── Component ─────────────────────────────────────────────────────────────────

const StockVoucher: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");

  // Edit mode
  const [isEditMode, setIsEditMode]       = useState(false);
  const [editVoucherId, setEditVoucherId] = useState<number | null>(null);

  // Form state
  const [subType, setSubType]           = useState(64);
  const [voucherDate, setVoucherDate]   = useState(workingDate);
  const [partyAccId, setPartyAccId]     = useState(0);
  const [narration, setNarration]       = useState("");
  const [rows, setRows]                 = useState<ItemRow[]>([EMPTY_ROW()]);
  const [saving, setSaving]             = useState(false);

  // Reference data
  const [loading, setLoading]               = useState(true);
  const [partyAccounts, setPartyAccounts]   = useState<AccOption[]>([]);
  const [items, setItems]                   = useState<ItemOption[]>([]);
  const [taxOptions, setTaxOptions]         = useState<TaxOption[]>([]);
  const [locations, setLocations]           = useState<LocOption[]>([]);

  // Party balance
  const [partyBalance, setPartyBalance]     = useState<number | null>(null);
  const [balLoading, setBalLoading]         = useState(false);

  const subTypeMeta = SUB_TYPES.find((s) => s.value === subType)!;

  // ── Load reference data ───────────────────────────────────────────────────

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [accRes, itemsRes, taxRes, locRes] = await Promise.allSettled([
        commonservice.accounts_by_type(branchId, 3),
        inventoryApi.getItems(branchId),
        api.makeRequest<any>(`/TaxType/list/${branchId}`, { method: "GET" }),
        inventoryApi.getLocations(branchId),
      ]);
      if (accRes.status === "fulfilled") {
        const list: any[] = (accRes.value as any).data || [];
        setPartyAccounts(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
      if (itemsRes.status === "fulfilled") {
        const list: any[] = (itemsRes.value as any).data || [];
        setItems(list.map((i: any) => ({
          value: i.id,
          label: `${i.code} — ${i.name}`,
          hsnCode: i.hsncode,
          taxTypeId: i.taxtypeid,
          purchasePrice: i.purchaseprice,
          salePrice: i.saleprice,
        })));
      }
      if (taxRes.status === "fulfilled") {
        const list: any[] = (taxRes.value as any).items || (taxRes.value as any).data || [];
        setTaxOptions(list.map((t: any) => ({
          value: t.id,
          label: `${t.code ? t.code + " — " : ""}${t.description}`,
        })));
      }
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        setLocations(list.map((l: any) => ({ value: l.id, label: l.name })));
      }
      setLoading(false);
    };
    load();
  }, [branchId]);

  // ── Edit mode: restore from VoucherPreview ───────────────────────────────

  useEffect(() => {
    const editVoucher = (location.state as any)?.editVoucher as VoucherPreview | undefined;
    if (!editVoucher) return;

    setIsEditMode(true);
    setEditVoucherId(editVoucher.voucherId);

    (async () => {
      try {
        const detail = await inventoryApi.getStockVoucherById(editVoucher.voucherId, branchId);
        const d = (detail as any).data ?? detail;
        if (!d) return;

        setSubType(d.voucherSubType ?? editVoucher.voucherSubType);
        setVoucherDate(d.voucherDate ? d.voucherDate.split("T")[0] : workingDate);
        setNarration(d.narration ?? "");
        setPartyAccId(d.partyAccId ?? 0);

        if ((d.partyAccId ?? 0) > 0) fetchPartyBalance(d.partyAccId);

        if (d.items && d.items.length > 0) {
          setRows(d.items.map((item: any) => ({
            id: crypto.randomUUID(),
            itemId: item.itemId ?? 0,
            locationId: item.locationId ?? 0,
            qty: item.qty != null ? String(item.qty) : "",
            rate: item.rate != null ? String(item.rate) : "",
            taxTypeId: item.taxTypeId ?? 0,
            taxRate: item.taxPercent != null ? String(item.taxPercent) : "",
            amount: item.amount ?? 0,
            taxAmount: item.taxAmount ?? 0,
            netAmount: item.netAmount ?? 0,
          })));
        }
      } catch {
        Swal.fire("Error", "Failed to load voucher details for editing.", "error");
      }
    })();
  }, []);

  // ── Party balance ─────────────────────────────────────────────────────────

  const fetchPartyBalance = useCallback(async (accId: number) => {
    if (!accId) { setPartyBalance(null); return; }
    setBalLoading(true);
    try {
      const res = await commonservice.get_account_balance(branchId, accId);
      setPartyBalance(typeof (res as any).data === "number" ? (res as any).data : null);
    } catch { setPartyBalance(null); }
    finally { setBalLoading(false); }
  }, [branchId]);

  // ── Row helpers ───────────────────────────────────────────────────────────

  const recalc = (r: ItemRow): ItemRow => {
    const qty     = parseFloat(r.qty)     || 0;
    const rate    = parseFloat(r.rate)    || 0;
    const taxRate = parseFloat(r.taxRate) || 0;
    const amount    = Math.round(qty * rate * 100) / 100;
    const taxAmount = Math.round(amount * taxRate / 100 * 100) / 100;
    return { ...r, amount, taxAmount, netAmount: Math.round((amount + taxAmount) * 100) / 100 };
  };

  const updateRow = (id: string, patch: Partial<ItemRow>) =>
    setRows((prev) => prev.map((r) => r.id === id ? recalc({ ...r, ...patch }) : r));

  const addRow    = () => setRows((p) => [...p, EMPTY_ROW()]);
  const removeRow = (id: string) => setRows((p) => p.length > 1 ? p.filter((r) => r.id !== id) : p);

  const handleItemSelect = (rowId: string, opt: ItemOption | null) => {
    if (!opt) { updateRow(rowId, { itemId: 0 }); return; }
    const isPurchase = subType === 64 || subType === 67;
    const autoRate   = isPurchase ? (opt.purchasePrice ?? 0) : (opt.salePrice ?? 0);
    updateRow(rowId, {
      itemId: opt.value,
      taxTypeId: opt.taxTypeId ?? 0,
      rate: autoRate > 0 ? String(autoRate) : "",
    });
  };

  const handleReset = () => {
    setRows([EMPTY_ROW()]);
    setPartyAccId(0);
    setNarration("");
    setPartyBalance(null);
  };

  // ── Totals ────────────────────────────────────────────────────────────────

  const subtotal   = rows.reduce((s, r) => s + r.amount, 0);
  const totalTax   = rows.reduce((s, r) => s + r.taxAmount, 0);
  const grandTotal = rows.reduce((s, r) => s + r.netAmount, 0);

  // ── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (subTypeMeta.hasParty && !partyAccId) {
      Swal.fire("Validation", `Please select the ${subTypeMeta.partyLabel}.`, "warning"); return;
    }
    const validRows = rows.filter((r) => r.itemId > 0 && parseFloat(r.qty) > 0);
    if (!validRows.length) {
      Swal.fire("Validation", "Add at least one item with a valid quantity.", "warning"); return;
    }
    const dto = {
      BranchId: branchId,
      VoucherDate: voucherDate,
      VoucherSubType: subType,
      PartyAccId: partyAccId || null,
      Narration: narration || subTypeMeta.label,
      Items: validRows.map((r) => ({
        ItemId: r.itemId,
        LocationId: r.locationId || null,
        Qty: parseFloat(r.qty),
        Rate: parseFloat(r.rate) || 0,
        TaxTypeId: r.taxTypeId || null,
        TaxPercent: parseFloat(r.taxRate) || 0,
      })),
    };

    setSaving(true);
    try {
      const res = isEditMode && editVoucherId
        ? await inventoryApi.updateStockVoucher(editVoucherId, dto)
        : await inventoryApi.saveStockVoucher(dto);
      await Swal.fire({ icon: "success", title: isEditMode ? "Updated!" : "Saved!", text: (res as any).message || (isEditMode ? "Voucher updated successfully." : "Voucher saved successfully."), confirmButtonColor: "#3B82F6" });
      if (isEditMode) {
        navigate("/voucher-search");
      } else {
        handleReset();
      }
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save voucher.", confirmButtonColor: "#EF4444" });
    } finally {
      setSaving(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <DashboardLayout
        mainContent={
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
          </div>
        }
      />
    );
  }

  return (
    <DashboardLayout
      enableScroll={true}
      mainContent={
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-4 sm:p-6 lg:p-8">
          <div className="w-full space-y-6">
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">

              {/* ── Header ── */}
              <div className={`bg-gradient-to-r ${isEditMode ? "from-amber-50 to-orange-50" : "from-emerald-50 to-teal-50"} border-b border-gray-200 px-6 py-4`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 bg-gradient-to-r ${isEditMode ? "from-amber-500 to-orange-500" : "from-emerald-600 to-teal-600"} rounded-lg flex items-center justify-center shadow-md`}>
                      {isEditMode ? <Pencil className="w-5 h-5 text-white" /> : <Boxes className="w-5 h-5 text-white" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-bold text-gray-800">Stock Voucher</h2>
                        {isEditMode && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-700 border border-amber-300 rounded text-xs font-semibold">
                            Edit Mode
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">
                        {isEditMode ? "Modify transaction details below" : "Purchase · Sale · Issue · Adjustment · Returns"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate(isEditMode ? "/voucher-search" : "/dashboard")}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-colors duration-200"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {isEditMode ? "Back to Search" : "Back"}
                  </button>
                </div>
              </div>

              {/* ── Form Body ── */}
              <div className="p-6 space-y-6">

                {/* Row 1 – Transaction Type / Voucher Date / Party Account */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                  {/* Transaction Type */}
                  <div className="flex flex-col">
                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                      Transaction Type
                      <span className="text-red-500 text-xs ml-1">*</span>
                    </label>
                    <select
                      value={subType}
                      onChange={(e) => { setSubType(Number(e.target.value)); setPartyAccId(0); setPartyBalance(null); }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-200 text-sm bg-white cursor-pointer"
                    >
                      {SUB_TYPES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Voucher Date */}
                  <div className="flex flex-col">
                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                      Voucher Date
                      <span className="text-red-500 text-xs ml-1">*</span>
                    </label>
                    <input
                      type="date"
                      value={voucherDate}
                      onChange={(e) => setVoucherDate(e.target.value)}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-200"
                    />
                  </div>

                  {/* Party Account */}
                  {subTypeMeta.hasParty && (
                    <div className="flex flex-col">
                      <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                        {subTypeMeta.partyLabel}
                        <span className="text-red-500 text-xs ml-1">*</span>
                      </label>
                      <Select
                        options={partyAccounts}
                        value={partyAccounts.find((a) => a.value === partyAccId) || null}
                        onChange={(o) => { setPartyAccId(o?.value || 0); fetchPartyBalance(o?.value || 0); }}
                        isClearable
                        placeholder="Select account…"
                        styles={SEL}
                      />
                      {partyAccId > 0 && (
                        <p className="text-xs text-gray-500 mt-1">
                          Balance:{" "}
                          {balLoading
                            ? "loading…"
                            : partyBalance !== null
                            ? <span className={`font-semibold ${partyBalance >= 0 ? "text-blue-600" : "text-red-500"}`}>₹{Math.abs(partyBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                            : "—"}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* ── Items Section ── */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-600" />
                      <h3 className="text-base font-semibold text-gray-800">Items</h3>
                    </div>
                    <button
                      type="button"
                      onClick={addRow}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg"
                    >
                      <Plus className="w-4 h-4" />
                      Add Row
                    </button>
                  </div>

                  <div className="space-y-3">
                    {rows.map((row, idx) => (
                      <ItemRowCard
                        key={row.id}
                        row={row}
                        idx={idx}
                        items={items}
                        locations={locations}
                        taxOptions={taxOptions}
                        canRemove={rows.length > 1}
                        onItemSelect={handleItemSelect}
                        onUpdate={updateRow}
                        onRemove={removeRow}
                      />
                    ))}
                  </div>
                </div>

                {/* ── Totals ── */}
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    <h3 className="text-base font-semibold text-gray-800">Summary</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4">
                      <p className="text-xs font-medium text-gray-500 mb-1">Subtotal</p>
                      <div className="flex items-center gap-1">
                        <IndianRupee className="w-4 h-4 text-gray-600" />
                        <p className="text-xl font-bold text-gray-700 font-mono">
                          {subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                    <div className="bg-orange-50 border-2 border-orange-200 rounded-lg p-4">
                      <p className="text-xs font-medium text-gray-500 mb-1">GST / Tax</p>
                      <div className="flex items-center gap-1">
                        <IndianRupee className="w-4 h-4 text-orange-600" />
                        <p className="text-xl font-bold text-orange-700 font-mono">
                          {totalTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                    <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-4">
                      <p className="text-xs font-medium text-gray-500 mb-1">Grand Total</p>
                      <div className="flex items-center gap-1">
                        <IndianRupee className="w-4 h-4 text-blue-700" />
                        <p className="text-xl font-bold text-blue-700 font-mono">
                          {grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Narration + Action Buttons ── */}
                <div className="flex flex-col gap-4 pt-2 border-t border-gray-200">
                  <div className="flex flex-col">
                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                      Narration
                    </label>
                    <input
                      type="text"
                      value={narration}
                      onChange={(e) => setNarration(e.target.value)}
                      placeholder={`${subTypeMeta.label} voucher…`}
                      maxLength={200}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-200"
                    />
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={isEditMode ? () => navigate("/voucher-search") : handleReset}
                      className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all duration-200 shadow-sm hover:shadow"
                    >
                      {isEditMode ? <X className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                      {isEditMode ? "Cancel" : "Reset"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={saving}
                      className={`flex items-center gap-2 px-8 py-3 text-sm font-medium text-white bg-gradient-to-r ${isEditMode ? "from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600" : "from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"} rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg`}
                    >
                      {saving ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          {isEditMode ? "Updating…" : "Saving…"}
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          {isEditMode ? "Update Voucher" : "Save Voucher"}
                        </>
                      )}
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      }
    />
  );
};

// ── Item Row Card ─────────────────────────────────────────────────────────────

interface ItemRowCardProps {
  row: ItemRow;
  idx: number;
  items: ItemOption[];
  locations: LocOption[];
  taxOptions: TaxOption[];
  canRemove: boolean;
  onItemSelect: (rowId: string, opt: ItemOption | null) => void;
  onUpdate: (id: string, patch: Partial<ItemRow>) => void;
  onRemove: (id: string) => void;
}

const ItemRowCard: React.FC<ItemRowCardProps> = ({
  row, idx, items, locations, taxOptions, canRemove,
  onItemSelect, onUpdate, onRemove,
}) => {
  const SEL_ROW = {
    control: (b: any, s: any) => ({
      ...b,
      minHeight: "38px",
      borderWidth: "1.5px",
      borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb",
      borderRadius: "0.375rem",
      boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.15)" : "none",
      fontSize: "13px",
      cursor: "pointer",
    }),
  };

  return (
    <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4 hover:border-blue-200 transition-colors">
      <div className="flex items-start gap-3">
        {/* Row number */}
        <div className="flex-shrink-0 w-7 h-7 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center mt-2.5">
          {idx + 1}
        </div>

        <div className="flex-1 space-y-3">
          {/* Row 1: Item + Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Item</label>
              <Select
                options={items}
                value={items.find((i) => i.value === row.itemId) || null}
                onChange={(o) => onItemSelect(row.id, o as ItemOption | null)}
                isClearable
                placeholder="Select item…"
                styles={SEL_ROW}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Location</label>
              <Select
                options={locations}
                value={locations.find((l) => l.value === row.locationId) || null}
                onChange={(o) => onUpdate(row.id, { locationId: o?.value || 0 })}
                isClearable
                placeholder="Location…"
                styles={SEL_ROW}
              />
            </div>
          </div>

          {/* Row 2: Qty / Rate / Tax Type / Tax % / Amounts */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Qty</label>
              <input
                type="number" min={0} step="any" value={row.qty}
                onChange={(e) => onUpdate(row.id, { qty: e.target.value })}
                placeholder="0"
                className="w-full text-right border-2 border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Rate (₹)</label>
              <input
                type="number" min={0} step="any" value={row.rate}
                onChange={(e) => onUpdate(row.id, { rate: e.target.value })}
                placeholder="0.00"
                className="w-full text-right border-2 border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
              />
            </div>
            <div className="sm:col-span-1 lg:col-span-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Tax Type</label>
              <Select
                options={taxOptions}
                value={taxOptions.find((t) => t.value === row.taxTypeId) || null}
                onChange={(o) => onUpdate(row.id, { taxTypeId: o?.value || 0 })}
                isClearable
                placeholder="No GST"
                styles={SEL_ROW}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Tax %</label>
              <input
                type="number" min={0} max={100} step="any" value={row.taxRate}
                onChange={(e) => onUpdate(row.id, { taxRate: e.target.value })}
                placeholder="0"
                className="w-full text-right border-2 border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Net (₹)</label>
              <div className="flex items-center h-9 px-3 bg-blue-50 border-2 border-blue-100 rounded-lg">
                <span className="text-sm font-bold text-blue-700 font-mono ml-auto">
                  {row.netAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Row 3: Amount breakdown */}
          {(row.amount > 0 || row.taxAmount > 0) && (
            <div className="flex gap-4 text-xs text-gray-500">
              <span>Amount: <span className="font-semibold text-gray-700">₹{row.amount.toFixed(2)}</span></span>
              {row.taxAmount > 0 && (
                <span>Tax: <span className="font-semibold text-orange-600">₹{row.taxAmount.toFixed(2)}</span></span>
              )}
            </div>
          )}
        </div>

        {/* Remove */}
        {canRemove && (
          <button
            onClick={() => onRemove(row.id)}
            className="flex-shrink-0 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-colors mt-2"
            title="Remove row"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default StockVoucher;
