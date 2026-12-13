import React, { useEffect, useState, useCallback } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate, useLocation } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, Boxes, Save, X, Pencil, Plus, Trash2, FileText } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import superUserSettingsApi from "../../services/superuser/superUserSettingsApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import api from "../../services/api";
import { VoucherPreview } from "../../services/vouchers/voucherOperationsApi";
import LocationSelectModal from "../../components/inventory/LocationSelectModal";

// ── Types ──────────────────────────────────────────────────────────────────────

interface GroupOption { value: number; label: string; }
interface ItemOption {
  value: number; label: string;
  taxTypeId?: number; purchasePrice?: number; salePrice?: number; stockGroupId?: number;
}
interface TaxTypeOption { value: number; label: string; rate: number; }
interface AccOption { value: number; label: string; }
interface LocOption { value: number; label: string; }

interface StagedItem {
  id: string;
  stockGroupId: number; stockGroupName: string;
  itemId: number; itemName: string;
  locationId: number;
  qty: string; rate: string; gstRate: string; taxTypeId?: number;
  taxableAmount: number; cgst: number; sgst: number; igst: number; totalAmount: number;
}

interface OtherAccRow {
  id: string; chargeType: "+" | "-"; accId: number; amount: string;
}

interface SimpleItemRow {
  id: string; itemId: number; locationId: number;
  qty: string; rate: string; taxTypeId: number; taxRate: string;
  amount: number; taxAmount: number; netAmount: number;
}

const COMPLEX_SUBTYPES = [64, 65];

const SUB_TYPES = [
  { value: 64, label: "Stock Purchase",         hasParty: true,  partyLabel: "Supplier / Party" },
  { value: 65, label: "Stock Sale",             hasParty: true,  partyLabel: "Customer / Party" },
  { value: 66, label: "Stock Issue",            hasParty: false, partyLabel: "" },
  { value: 69, label: "Stock Adjustment (In)",  hasParty: false, partyLabel: "" },
  { value: 70, label: "Stock Adjustment (Out)", hasParty: false, partyLabel: "" },
];

const SEL_BLUE = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "44px", borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb",
    borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" }, cursor: "pointer", backgroundColor: "#fff",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, color: "#374151", fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "38px", borderWidth: "1.5px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb",
    borderRadius: "0.375rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.15)" : "none",
    fontSize: "13px", cursor: "pointer", backgroundColor: "#fff",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "12px" }),
  singleValue: (b: any) => ({ ...b, color: "#374151", fontSize: "12px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function calcTax(taxable: number, gst: number, mode: string) {
  if (mode === "IGST") return { cgst: 0, sgst: 0, igst: Math.round(taxable * gst / 100 * 100) / 100 };
  const half = Math.round(taxable * gst / 2 / 100 * 100) / 100;
  return { cgst: half, sgst: half, igst: 0 };
}

const EMPTY_SIMPLE = (): SimpleItemRow => ({
  id: crypto.randomUUID(), itemId: 0, locationId: 0,
  qty: "", rate: "", taxTypeId: 0, taxRate: "",
  amount: 0, taxAmount: 0, netAmount: 0,
});

// ── Main Component ─────────────────────────────────────────────────────────────

const StockVoucher: React.FC = () => {
  const navigate = useNavigate();
  const loc = useLocation();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [isEditMode, setIsEditMode] = useState(false);
  const [editVoucherId, setEditVoucherId] = useState<number | null>(null);

  const [subType, setSubType] = useState(64);
  const [voucherDate, setVoucherDate] = useState(workingDate);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Complex form (64/65)
  const [paymentType, setPaymentType] = useState("cash");
  const [partyAccId, setPartyAccId] = useState(0);
  const [partyBalance, setPartyBalance] = useState<number | null>(null);
  const [balLoading, setBalLoading] = useState(false);
  const [billNo, setBillNo] = useState("");
  const [locationId, setLocationId] = useState(0);
  const [taxMode, setTaxMode] = useState("CGST+SGST");
  const [stagedItems, setStagedItems] = useState<StagedItem[]>([]);
  const [otherAccRows, setOtherAccRows] = useState<OtherAccRow[]>([]);
  const [cashPaidNow, setCashPaidNow] = useState("");
  const [entryGroupId, setEntryGroupId] = useState(0);
  const [entryItemId, setEntryItemId] = useState(0);
  const [entryQtyInHand, setEntryQtyInHand] = useState("");
  const [entryQty, setEntryQty] = useState("");
  const [entryRate, setEntryRate] = useState("");
  const [entryGstRate, setEntryGstRate] = useState("");
  const [entryTaxTypeId, setEntryTaxTypeId] = useState<number | null>(null);
  const [newChargeType, setNewChargeType] = useState<"+" | "-">("+");
  const [newAccId, setNewAccId] = useState(0);
  const [newAccAmount, setNewAccAmount] = useState("");

  // Simple form (66/69/70)
  const [simpleRows, setSimpleRows] = useState<SimpleItemRow[]>([EMPTY_SIMPLE()]);
  const [simpleNarration, setSimpleNarration] = useState("");

  // Reference data
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [allItems, setAllItems] = useState<ItemOption[]>([]);
  const [taxTypeOptions, setTaxTypeOptions] = useState<TaxTypeOption[]>([]);
  const [partyAccounts, setPartyAccounts] = useState<AccOption[]>([]);
  const [locations, setLocations] = useState<LocOption[]>([]);
  const [allowGstDeduction, setAllowGstDeduction] = useState(true);
  const [createWithBill, setCreateWithBill] = useState(false);

  // Location modal
  const [showLocModal, setShowLocModal] = useState(false);
  const [confirmedLocId, setConfirmedLocId] = useState(0);

  // Edit mode raw data bridge
  const [rawEditData, setRawEditData] = useState<any>(null);

  const isComplex = COMPLEX_SUBTYPES.includes(subType);
  const subTypeMeta = SUB_TYPES.find((s) => s.value === subType)!;
  const filteredItems = entryGroupId ? allItems.filter(i => i.stockGroupId === entryGroupId) : allItems;

  // ── Load reference data ────────────────────────────────────────────────────

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [accRes, itemsRes, taxRes, locRes, grpRes, suRes, stRes] = await Promise.allSettled([
        commonservice.accounts_by_type(branchId, 3),
        inventoryApi.getItems(branchId),
        api.makeRequest<any>(`/Tax/list/${branchId}`, { method: "GET" }),
        inventoryApi.getLocations(branchId),
        inventoryApi.getStockGroups(branchId),
        superUserSettingsApi.getSettings(branchId),
        inventoryApi.getStockSettings(branchId),
      ]);
      if (accRes.status === "fulfilled") {
        const list: any[] = (accRes.value as any).data || [];
        setPartyAccounts(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
      if (itemsRes.status === "fulfilled") {
        const list: any[] = (itemsRes.value as any).data || [];
        setAllItems(list.map((i: any) => ({
          value: i.id, label: `${i.code} — ${i.name}`,
          taxTypeId: i.taxtypeid, purchasePrice: i.purchaseprice, salePrice: i.saleprice,
          stockGroupId: i.stockgroupid,
        })));
      }
      if (taxRes.status === "fulfilled") {
        const list: any[] = (taxRes.value as any).items || (taxRes.value as any).data || [];
        setTaxTypeOptions(list.map((t: any) => ({
          value: t.id,
          label: `${t.name} (${t.taxPercentage}%)`,
          rate: t.taxPercentage ?? 0,
        })));
      }
      let locList: LocOption[] = [];
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        locList = list.map((l: any) => ({ value: l.id, label: l.name }));
        setLocations(locList);
      }
      if (grpRes.status === "fulfilled") {
        const list: any[] = (grpRes.value as any).data || [];
        setGroups(list.map((g: any) => ({ value: g.id, label: g.name })));
      }
      if (suRes.status === "fulfilled") {
        setAllowGstDeduction((suRes.value as any).data?.allowGSTDeduction ?? true);
      }
      if (stRes.status === "fulfilled") {
        setCreateWithBill((stRes.value as any).data?.createVoucherWithBill ?? false);
      }
      setLoading(false);
      const isEditing = !!(loc.state as any)?.editVoucher;
      if (!isEditing && locList.length > 0) setShowLocModal(true);
    };
    load();
  }, [branchId]);

  // ── Edit mode restore ──────────────────────────────────────────────────────

  useEffect(() => {
    const editVoucher = (loc.state as any)?.editVoucher as VoucherPreview | undefined;
    if (!editVoucher) return;
    setIsEditMode(true);
    setEditVoucherId(editVoucher.voucherId);
    (async () => {
      try {
        const detail = await inventoryApi.getStockVoucherById(editVoucher.voucherId, branchId);
        const d = (detail as any).data ?? detail;
        if (!d) return;
        const st = d.voucherSubType ?? editVoucher.voucherSubType;
        setSubType(st);
        setVoucherDate(d.voucherDate ? d.voucherDate.split("T")[0] : workingDate);
        setPartyAccId(d.partyAccId ?? 0);
        if (d.partyAccId) { fetchPartyBalance(d.partyAccId); fetchPartyState(d.partyAccId); }
        if (COMPLEX_SUBTYPES.includes(st)) {
          setRawEditData(d);
        } else {
          if (d.items?.length > 0) {
            setSimpleRows(d.items.map((item: any) => ({
              id: crypto.randomUUID(),
              itemId: item.itemId ?? 0, locationId: item.locationId ?? 0,
              qty: item.qty != null ? String(item.qty) : "",
              rate: item.rate != null ? String(item.rate) : "",
              taxTypeId: item.taxTypeId ?? 0,
              taxRate: item.taxPercent != null ? String(item.taxPercent) : "",
              amount: item.amount ?? 0, taxAmount: item.taxAmount ?? 0, netAmount: item.netAmount ?? 0,
            })));
          }
        }
      } catch {
        Swal.fire("Error", "Failed to load voucher details.", "error");
      }
    })();
  }, []);

  // Restore complex edit after allItems loads
  useEffect(() => {
    if (!rawEditData || !allItems.length || !groups.length) return;
    const d = rawEditData;
    setRawEditData(null);
    if (d.items?.length > 0) {
      setStagedItems(d.items.map((item: any) => {
        const itemOpt = allItems.find(i => i.value === item.itemId);
        const grp = groups.find(g => g.value === itemOpt?.stockGroupId);
        const taxable = (item.qty ?? 0) * (item.rate ?? 0);
        const gst = item.taxPercent ?? 0;
        const { cgst, sgst, igst } = calcTax(taxable, gst, taxMode);
        return {
          id: crypto.randomUUID(),
          stockGroupId: itemOpt?.stockGroupId ?? 0, stockGroupName: grp?.label ?? "—",
          itemId: item.itemId,
          itemName: itemOpt ? itemOpt.label.split(" — ").slice(1).join(" — ") : `Item #${item.itemId}`,
          locationId: item.locationId ?? 0,
          qty: String(item.qty ?? 0), rate: String(item.rate ?? 0), gstRate: String(gst),
          taxTypeId: item.taxTypeId ?? undefined,
          taxableAmount: taxable, cgst, sgst, igst,
          totalAmount: Math.round((taxable + cgst + sgst + igst) * 100) / 100,
        };
      }));
    }
  }, [allItems, groups, rawEditData]);

  const fetchPartyBalance = useCallback(async (accId: number) => {
    if (!accId) { setPartyBalance(null); return; }
    setBalLoading(true);
    try {
      const res = await commonservice.get_account_balance(branchId, accId);
      setPartyBalance(typeof (res as any).data === "number" ? (res as any).data : null);
    } catch { setPartyBalance(null); }
    finally { setBalLoading(false); }
  }, [branchId]);

  const fetchPartyState = useCallback(async (accId: number) => {
    if (!accId || !allowGstDeduction) return;
    try {
      const res = await api.makeRequest<any>(`/fetchdata/account-state/${branchId}/${accId}`, { method: "GET" });
      const stateId: number = (res as any).stateId ?? 0;
      if (stateId > 0 && user.branchStateId > 0) {
        setTaxMode(stateId === user.branchStateId ? "CGST+SGST" : "IGST");
      }
    } catch { /* keep current taxMode */ }
  }, [branchId, allowGstDeduction, user.branchStateId]);

  const fetchAvailableQty = async (itemId: number, locId: number) => {
    if (!itemId || !locId) { setEntryQtyInHand(""); return; }
    try {
      const res = await inventoryApi.getAvailableQty(branchId, itemId, locId);
      const qty = (res as any).data?.availableQty ?? (res as any).availableQty ?? 0;
      setEntryQtyInHand(String(qty));
    } catch { setEntryQtyInHand("0"); }
  };

  const handleEntryGroupChange = (opt: GroupOption | null) => {
    setEntryGroupId(opt?.value ?? 0);
    setEntryItemId(0); setEntryQtyInHand(""); setEntryRate(""); setEntryGstRate(""); setEntryTaxTypeId(null);
  };

  const handleEntryItemChange = (opt: ItemOption | null) => {
    if (!opt) { setEntryItemId(0); setEntryQtyInHand(""); setEntryRate(""); setEntryGstRate(""); setEntryTaxTypeId(null); return; }
    setEntryItemId(opt.value);
    const autoRate = subType === 64 ? (opt.purchasePrice ?? 0) : (opt.salePrice ?? 0);
    if (autoRate > 0) setEntryRate(String(autoRate));
    if (opt.taxTypeId) {
      const tx = taxTypeOptions.find(t => t.value === opt.taxTypeId);
      if (tx != null) { setEntryGstRate(String(tx.rate)); setEntryTaxTypeId(opt.taxTypeId); }
      else { setEntryGstRate(""); setEntryTaxTypeId(null); }
    } else { setEntryGstRate(""); setEntryTaxTypeId(null); }
    fetchAvailableQty(opt.value, locationId || confirmedLocId);
  };

  const handleAddItem = () => {
    if ((subType === 64 || subType === 65) && !entryGroupId) {
      Swal.fire("Validation", "Select a Stock Group before adding an item.", "warning"); return;
    }
    if (!entryItemId) { Swal.fire("Validation", "Select an item.", "warning"); return; }
    const qty = parseFloat(entryQty);
    if (!qty || qty <= 0) { Swal.fire("Validation", "Enter a valid quantity.", "warning"); return; }
    if (subType === 65 && entryQtyInHand !== "") {
      const available = parseFloat(entryQtyInHand);
      if (!isNaN(available) && qty > available) {
        Swal.fire("Insufficient Stock!", `Sale Quantity cannot exceed Available Stock Quantity (${entryQtyInHand}).`, "warning");
        return;
      }
    }
    const rate = parseFloat(entryRate) || 0;
    const gst = parseFloat(entryGstRate) || 0;
    const taxable = Math.round(qty * rate * 100) / 100;
    const { cgst, sgst, igst } = calcTax(taxable, gst, taxMode);
    const total = Math.round((taxable + cgst + sgst + igst) * 100) / 100;
    const itemOpt = allItems.find(i => i.value === entryItemId);
    const grp = groups.find(g => g.value === entryGroupId);
    setStagedItems(prev => [...prev, {
      id: crypto.randomUUID(),
      stockGroupId: entryGroupId, stockGroupName: grp?.label ?? "—",
      itemId: entryItemId,
      itemName: itemOpt ? itemOpt.label.split(" — ").slice(1).join(" — ") : `Item #${entryItemId}`,
      locationId: locationId || confirmedLocId,
      qty: String(qty), rate: String(rate), gstRate: String(gst), taxTypeId: entryTaxTypeId ?? undefined,
      taxableAmount: taxable, cgst, sgst, igst, totalAmount: total,
    }]);
    setEntryGroupId(0); setEntryItemId(0); setEntryQtyInHand(""); setEntryQty(""); setEntryRate(""); setEntryGstRate(""); setEntryTaxTypeId(null);
  };

  const handleAddOtherAcc = () => {
    if (!newAccId) { Swal.fire("Validation", "Select an account.", "warning"); return; }
    const amt = parseFloat(newAccAmount);
    if (!amt || amt <= 0) { Swal.fire("Validation", "Enter a valid amount.", "warning"); return; }
    setOtherAccRows(prev => [...prev, { id: crypto.randomUUID(), chargeType: newChargeType, accId: newAccId, amount: String(amt) }]);
    setNewAccId(0); setNewAccAmount("");
  };

  const handleLocationConfirmed = (locId: number) => {
    setConfirmedLocId(locId); setLocationId(locId); setShowLocModal(false);
    setSimpleRows(prev => prev.map(r => ({ ...r, locationId: locId })));
  };

  const handleReset = () => {
    if (isComplex) {
      setStagedItems([]); setOtherAccRows([]); setPartyAccId(0); setBillNo(""); setCashPaidNow(""); setPartyBalance(null);
      setPaymentType("cash"); setEntryGroupId(0); setEntryItemId(0); setEntryQtyInHand(""); setEntryQty(""); setEntryRate(""); setEntryGstRate(""); setEntryTaxTypeId(null);
    } else {
      setSimpleRows([EMPTY_SIMPLE()]); setSimpleNarration("");
    }
  };

  // Totals
  const taxableTotal = stagedItems.reduce((s, i) => s + i.taxableAmount, 0);
  const cgstTotal    = stagedItems.reduce((s, i) => s + i.cgst, 0);
  const sgstTotal    = stagedItems.reduce((s, i) => s + i.sgst, 0);
  const igstTotal    = stagedItems.reduce((s, i) => s + i.igst, 0);
  const itemsTotal   = stagedItems.reduce((s, i) => s + i.totalAmount, 0);
  const otherAdd     = otherAccRows.filter(r => r.chargeType === "+").reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
  const otherDed     = otherAccRows.filter(r => r.chargeType === "-").reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
  const finalNet     = itemsTotal + otherAdd - otherDed;

  // Simple form helpers
  const recalcSimple = (r: SimpleItemRow): SimpleItemRow => {
    const qty = parseFloat(r.qty) || 0, rate = parseFloat(r.rate) || 0, tx = parseFloat(r.taxRate) || 0;
    const amount = Math.round(qty * rate * 100) / 100;
    const taxAmount = Math.round(amount * tx / 100 * 100) / 100;
    return { ...r, amount, taxAmount, netAmount: Math.round((amount + taxAmount) * 100) / 100 };
  };
  const updateSimple = (id: string, patch: Partial<SimpleItemRow>) =>
    setSimpleRows(prev => prev.map(r => r.id === id ? recalcSimple({ ...r, ...patch }) : r));

  const handleSubmit = async () => {
    if (voucherDate < sessionFromDate || voucherDate > workingDate) {
      Swal.fire("Validation", `Date must be between ${sessionFromDate} and ${workingDate}.`, "warning"); return;
    }
    if (isComplex) {
      if (subTypeMeta.hasParty && !partyAccId) { Swal.fire("Validation", `Select the ${subTypeMeta.partyLabel}.`, "warning"); return; }
      if (!stagedItems.length) { Swal.fire("Validation", "Add at least one item.", "warning"); return; }
      const dto: any = {
        BranchId: branchId, VoucherDate: voucherDate, VoucherSubType: subType,
        PartyAccId: partyAccId || null, Narration: `${subTypeMeta.label}${billNo ? ` — Bill#${billNo}` : ""}`,
        BillNo: billNo || null, PaymentType: paymentType, TaxMode: taxMode,
        CashPaidNow: parseFloat(cashPaidNow) || 0,
        OtherAccounts: otherAccRows.map(r => ({ AccId: r.accId, ChargeType: r.chargeType, Amount: parseFloat(r.amount) || 0 })),
        Items: stagedItems.map(i => ({
          ItemId: i.itemId, LocationId: i.locationId || null,
          Qty: parseFloat(i.qty), Rate: parseFloat(i.rate) || 0, TaxTypeId: i.taxTypeId ?? null, TaxPercent: parseFloat(i.gstRate) || 0,
        })),
      };
      setSaving(true);
      try {
        const res = isEditMode && editVoucherId
          ? await inventoryApi.updateStockVoucher(editVoucherId, dto)
          : await inventoryApi.saveStockVoucher(dto);
        await Swal.fire({ icon: "success", title: isEditMode ? "Updated!" : "Saved!", text: (res as any).message || "Voucher saved successfully.", confirmButtonColor: "#3B82F6" });
        if (isEditMode) navigate("/voucher-search"); else handleReset();
      } catch (err: any) {
        Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save." });
      } finally { setSaving(false); }
    } else {
      const validRows = simpleRows.filter(r => r.itemId > 0 && parseFloat(r.qty) > 0);
      if (!validRows.length) { Swal.fire("Validation", "Add at least one item.", "warning"); return; }
      const dto = {
        BranchId: branchId, VoucherDate: voucherDate, VoucherSubType: subType,
        PartyAccId: null, Narration: simpleNarration || subTypeMeta.label,
        Items: validRows.map(r => ({
          ItemId: r.itemId, LocationId: r.locationId || null,
          Qty: parseFloat(r.qty), Rate: parseFloat(r.rate) || 0,
          TaxTypeId: r.taxTypeId || null, TaxPercent: parseFloat(r.taxRate) || 0,
        })),
      };
      setSaving(true);
      try {
        const res = isEditMode && editVoucherId
          ? await inventoryApi.updateStockVoucher(editVoucherId, dto)
          : await inventoryApi.saveStockVoucher(dto);
        await Swal.fire({ icon: "success", title: isEditMode ? "Updated!" : "Saved!", text: (res as any).message || "Voucher saved successfully.", confirmButtonColor: "#3B82F6" });
        if (isEditMode) navigate("/voucher-search"); else handleReset();
      } catch (err: any) {
        Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save." });
      } finally { setSaving(false); }
    }
  };

  if (loading) return (
    <DashboardLayout mainContent={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" /></div>} />
  );

  // ── Live entry calculation ─────────────────────────────────────────────────
  const entryTaxable = (parseFloat(entryQty) || 0) * (parseFloat(entryRate) || 0);
  const entryGst = parseFloat(entryGstRate) || 0;
  const entryCalc = calcTax(entryTaxable, entryGst, taxMode);
  const entryTotal = entryTaxable + entryCalc.cgst + entryCalc.sgst + entryCalc.igst;

  return (
    <>
      <LocationSelectModal
        isOpen={showLocModal}
        locations={locations}
        title="Select Inventory Location"
        onConfirm={handleLocationConfirmed}
        onCancel={() => confirmedLocId ? setShowLocModal(false) : navigate(-1)}
      />
      <DashboardLayout enableScroll={true} mainContent={
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 sm:p-6">
          <div className="w-full space-y-5">

            {/* ── Header bar ── */}
            <div className={`bg-gradient-to-r ${isEditMode ? "from-amber-600 to-orange-600" : "from-blue-700 to-indigo-700"} rounded-xl shadow-lg px-6 py-4 flex items-center justify-between`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  {isEditMode ? <Pencil className="w-5 h-5 text-white" /> : <Boxes className="w-5 h-5 text-white" />}
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white">{isEditMode ? "Edit Stock Voucher" : "Stock Voucher"}</h1>
                  <p className="text-blue-100 text-sm">Purchase · Sale · Issue · Adjustment</p>
                </div>
              </div>
              <button
                onClick={() => navigate(isEditMode ? "/voucher-search" : "/dashboard")}
                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                {isEditMode ? "Back to Search" : "Back"}
              </button>
            </div>

            {/* ── Type + Date ── */}
            <div className="bg-white rounded-xl shadow border border-gray-200 p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Transaction Type <span className="text-red-500">*</span></label>
                  <select
                    value={subType}
                    onChange={e => { setSubType(Number(e.target.value)); if (!isEditMode) handleReset(); }}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none bg-white cursor-pointer text-sm"
                  >
                    {SUB_TYPES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Voucher Date <span className="text-red-500">*</span></label>
                  <input
                    type="date" value={voucherDate} min={sessionFromDate} max={workingDate}
                    onChange={e => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {isComplex ? (
              <>
                {/* Auto-post banner */}
                {subType === 65 && createWithBill && (
                  <div className="bg-green-50 border border-green-300 rounded-xl px-5 py-3 flex items-center gap-3">
                    <div className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0" />
                    <p className="text-sm text-green-700 font-medium">Auto Post Mode: Sale voucher & stock will update automatically on save.</p>
                  </div>
                )}

                {/* Section 1 */}
                <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3">
                    <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                      Section 1 — {subType === 64 ? "Payment & Supplier Bill Information" : "Sale Bill & Customer Information"}
                    </h2>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5">{subType === 64 ? "Purchase Type" : "Sale Type"} <span className="text-red-500">*</span></label>
                        <select
                          value={paymentType}
                          onChange={e => setPaymentType(e.target.value)}
                          className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none bg-white cursor-pointer text-sm"
                        >
                          <option value="cash">Cash (100% Cash)</option>
                          <option value="credit">Credit (100% Khata)</option>
                          <option value="partcash">Part Cash + Credit</option>
                        </select>
                      </div>
                      <div className="lg:col-span-2">
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5">{subTypeMeta.partyLabel}</label>
                        <Select
                          options={partyAccounts}
                          value={partyAccounts.find(a => a.value === partyAccId) || null}
                          onChange={o => { setPartyAccId(o?.value || 0); fetchPartyBalance(o?.value || 0); fetchPartyState(o?.value || 0); }}
                          isClearable placeholder="Select account…"
                          styles={SEL_BLUE} menuPortalTarget={document.body} menuPosition="fixed"
                        />
                        {partyAccId > 0 && (
                          <p className="text-xs text-gray-500 mt-1">
                            Balance: {balLoading ? "…" : partyBalance !== null
                              ? <span className={`font-semibold ${partyBalance >= 0 ? "text-blue-600" : "text-red-500"}`}>₹{fmt(Math.abs(partyBalance))}</span>
                              : "—"}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Bill No. / Voucher No.</label>
                        <input
                          type="text" inputMode="numeric" value={billNo} onChange={e => { if (/^\d*$/.test(e.target.value)) setBillNo(e.target.value); }}
                          placeholder="Auto"
                          className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Location <span className="text-red-500">*</span></label>
                        <Select
                          options={locations}
                          value={locations.find(l => l.value === locationId) || null}
                          onChange={o => { const id = o?.value || 0; setLocationId(id); setConfirmedLocId(id); }}
                          isClearable={false} placeholder="Location…" isDisabled={confirmedLocId > 0}
                          styles={SEL_BLUE} menuPortalTarget={document.body} menuPosition="fixed"
                        />
                      </div>
                    </div>
                    {allowGstDeduction && (
                      <div className="flex items-center gap-6 pt-1 border-t border-gray-100">
                        <span className="text-xs font-semibold text-gray-600">GST Mode:</span>
                        {["CGST+SGST", "IGST"].map(mode => (
                          <label key={mode} className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="taxMode" value={mode} checked={taxMode === mode} onChange={() => setTaxMode(mode)} className="accent-blue-600" />
                            <span className="text-sm font-medium text-gray-700">{mode}</span>
                          </label>
                        ))}
                        <span className="text-xs text-gray-400">
                          {taxMode === "CGST+SGST" ? "Same State — auto-detected" : "Inter-State — auto-detected"}
                          {" (override manually if needed)"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 2 */}
                <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3">
                    <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                      Section 2 — Item Details & Auto Tax Calculation
                    </h2>
                  </div>
                  <div className="p-5 space-y-4">

                    {/* Entry form */}
                    <div className="bg-emerald-50 border-2 border-emerald-100 rounded-xl p-4">
                      <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-3">Add Item Entry</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1">
                            Stock Group {(subType === 64 || subType === 65) && <span className="text-red-500">*</span>}
                          </label>
                          <Select
                            options={groups}
                            value={groups.find(g => g.value === entryGroupId) || null}
                            onChange={o => handleEntryGroupChange(o as GroupOption | null)}
                            isClearable={subType !== 64 && subType !== 65}
                            placeholder={(subType === 64 || subType === 65) ? "Select Group…" : "All Groups"}
                            styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1">Item Name <span className="text-red-500">*</span></label>
                          <Select
                            options={filteredItems}
                            value={allItems.find(i => i.value === entryItemId) || null}
                            onChange={o => handleEntryItemChange(o as ItemOption | null)}
                            isClearable placeholder="Select item…"
                            styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1">Qty In Hand</label>
                          <input type="text" readOnly value={entryQtyInHand} placeholder="—"
                            className="w-full px-2 py-2 border-2 border-gray-200 rounded-lg bg-gray-50 text-sm text-right text-gray-500 outline-none" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1">{subType === 64 ? "Pur Qty" : "Sale Qty"} <span className="text-red-500">*</span></label>
                          <input type="text" inputMode="decimal" value={entryQty} placeholder="0"
                            onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryQty(e.target.value); }}
                            className="w-full px-2 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm text-right" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 mb-1">Rate ₹ <span className="text-red-500">*</span></label>
                          <input type="text" inputMode="decimal" value={entryRate} placeholder="0.00"
                            onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryRate(e.target.value); }}
                            className="w-full px-2 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm text-right" />
                        </div>
                        {allowGstDeduction && (
                          <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">GST %</label>
                            <div className="w-full px-2 py-2 border-2 border-gray-100 rounded-lg bg-gray-50 text-sm text-right font-mono text-gray-600 min-h-[38px] flex items-center justify-end">
                              {entryGstRate ? `${entryGstRate}%` : "0%"}
                            </div>
                          </div>
                        )}
                      </div>

                      {entryQty && entryRate && (
                        <div className="mt-3 flex flex-wrap gap-4 text-xs bg-white rounded-lg px-3 py-2 border border-emerald-200">
                          <span className="text-gray-600">Taxable: <span className="font-bold text-gray-800">₹{fmt(entryTaxable)}</span></span>
                          {allowGstDeduction && entryGst > 0 && taxMode === "CGST+SGST" && <>
                            <span className="text-gray-600">CGST: <span className="font-bold text-orange-600">₹{fmt(entryCalc.cgst)}</span></span>
                            <span className="text-gray-600">SGST: <span className="font-bold text-orange-600">₹{fmt(entryCalc.sgst)}</span></span>
                          </>}
                          {allowGstDeduction && entryGst > 0 && taxMode === "IGST" && <span className="text-gray-600">IGST: <span className="font-bold text-orange-600">₹{fmt(entryCalc.igst)}</span></span>}
                          <span className="text-gray-600 font-semibold">Total: <span className="font-bold text-blue-700">₹{fmt(entryTotal)}</span></span>
                        </div>
                      )}

                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => { setEntryGroupId(0); setEntryItemId(0); setEntryQtyInHand(""); setEntryQty(""); setEntryRate(""); setEntryGstRate(""); setEntryTaxTypeId(null); }}
                          className="px-4 py-2 text-sm font-medium text-gray-600 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-colors"
                        >
                          Clear
                        </button>
                        <button
                          onClick={handleAddItem}
                          className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-lg transition-all shadow-sm"
                        >
                          <Plus className="w-4 h-4" /> OK (Add Item)
                        </button>
                      </div>
                    </div>

                    {/* Staged items table */}
                    {stagedItems.length > 0 ? (
                      <div className="overflow-x-auto rounded-lg border border-gray-200">
                        <table className="w-full text-xs border-collapse">
                          <thead className="bg-gray-50">
                            <tr>
                              {["#", "GROUP NAME", "ITEM NAME", "QTY", "RATE", "TAXABLE"].concat(
                                allowGstDeduction ? ["GST%", "CGST", "SGST", "IGST"] : []
                              ).concat(["TOTAL AMT", ""]).map(h => (
                                <th key={h} className={`px-3 py-2 ${h === "#" || h === "" ? "text-center" : h === "QTY" || h === "RATE" || h === "TAXABLE" || h === "GST%" || h === "CGST" || h === "SGST" || h === "IGST" || h === "TOTAL AMT" ? "text-right" : "text-left"} font-semibold text-gray-600 border-b border-gray-200`}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {stagedItems.map((item, idx) => (
                              <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-3 py-2 text-center text-gray-500 border-b border-gray-100">{idx + 1}</td>
                                <td className="px-3 py-2 text-gray-700 border-b border-gray-100">{item.stockGroupName}</td>
                                <td className="px-3 py-2 font-medium text-gray-800 border-b border-gray-100">{item.itemName}</td>
                                <td className="px-3 py-2 text-right font-mono text-gray-700 border-b border-gray-100">{item.qty}</td>
                                <td className="px-3 py-2 text-right font-mono text-gray-700 border-b border-gray-100">₹{item.rate}</td>
                                <td className="px-3 py-2 text-right font-mono text-gray-700 border-b border-gray-100">₹{fmt(item.taxableAmount)}</td>
                                {allowGstDeduction && <td className="px-3 py-2 text-right font-mono text-gray-600 border-b border-gray-100">{item.gstRate}%</td>}
                                {allowGstDeduction && <td className="px-3 py-2 text-right font-mono text-orange-600 border-b border-gray-100">₹{fmt(item.cgst)}</td>}
                                {allowGstDeduction && <td className="px-3 py-2 text-right font-mono text-orange-600 border-b border-gray-100">₹{fmt(item.sgst)}</td>}
                                {allowGstDeduction && <td className="px-3 py-2 text-right font-mono text-purple-600 border-b border-gray-100">₹{fmt(item.igst)}</td>}
                                <td className="px-3 py-2 text-right font-mono font-bold text-blue-700 border-b border-gray-100">₹{fmt(item.totalAmount)}</td>
                                <td className="px-3 py-2 text-center border-b border-gray-100">
                                  <button onClick={() => setStagedItems(prev => prev.filter(i => i.id !== item.id))} className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-lg">
                        <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">No items added yet. Use the form above to add items.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 3 */}
                <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-3">
                    <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                      Section 3 — Other Accounts & Save
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                      {/* Left: Other accounts */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-700 mb-3">Add Other Account Charges / Deductions</h3>
                        <div className="flex gap-2 mb-3 flex-wrap">
                          <select value={newChargeType} onChange={e => setNewChargeType(e.target.value as "+" | "-")}
                            className="px-3 py-2 border-2 border-gray-200 rounded-lg text-sm focus:border-violet-500 outline-none bg-white cursor-pointer">
                            <option value="+">+ Add (Dr)</option>
                            <option value="-">- Deduct (Cr)</option>
                          </select>
                          <div className="flex-1 min-w-32">
                            <Select options={partyAccounts}
                              value={partyAccounts.find(a => a.value === newAccId) || null}
                              onChange={o => setNewAccId(o?.value || 0)}
                              isClearable placeholder="Account Head…"
                              styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                          </div>
                          <input type="text" inputMode="decimal" value={newAccAmount} placeholder="Amount"
                            onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setNewAccAmount(e.target.value); }}
                            className="w-28 px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-violet-500 outline-none text-sm text-right" />
                          <button onClick={handleAddOtherAcc}
                            className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors">
                            <Plus className="w-4 h-4" /> Add
                          </button>
                        </div>
                        <div className="space-y-2">
                          {otherAccRows.map(r => {
                            const name = partyAccounts.find(a => a.value === r.accId)?.label ?? `Acc#${r.accId}`;
                            return (
                              <div key={r.id} className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${r.chargeType === "+" ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"}`}>{r.chargeType}</span>
                                <span className="flex-1 text-sm text-gray-700 truncate">{name}</span>
                                <span className="text-sm font-mono font-semibold text-gray-800">₹{fmt(parseFloat(r.amount) || 0)}</span>
                                <button onClick={() => setOtherAccRows(prev => prev.filter(x => x.id !== r.id))} className="p-1 text-red-400 hover:text-red-600 rounded transition-colors">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                          {otherAccRows.length === 0 && <p className="text-xs text-gray-400 italic">No other charges added.</p>}
                        </div>
                      </div>

                      {/* Right: Summary */}
                      <div>
                        <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4 space-y-2.5">
                          <h3 className="text-sm font-bold text-gray-700 pb-2 border-b border-gray-200">Bill Summary</h3>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Items Taxable Value</span>
                            <span className="font-mono font-semibold text-gray-800">₹{fmt(taxableTotal)}</span>
                          </div>
                          {allowGstDeduction && taxMode === "CGST+SGST" && (
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">CGST + SGST</span>
                              <span className="font-mono font-semibold text-orange-600">₹{fmt(cgstTotal + sgstTotal)}</span>
                            </div>
                          )}
                          {allowGstDeduction && taxMode === "IGST" && (
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">IGST</span>
                              <span className="font-mono font-semibold text-orange-600">₹{fmt(igstTotal)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Items Total (Incl. GST)</span>
                            <span className="font-mono font-semibold text-gray-800">₹{fmt(itemsTotal)}</span>
                          </div>
                          {otherAdd > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">+ Other Charges</span>
                              <span className="font-mono text-orange-600">₹{fmt(otherAdd)}</span>
                            </div>
                          )}
                          {otherDed > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">- Deductions</span>
                              <span className="font-mono text-green-600">₹{fmt(otherDed)}</span>
                            </div>
                          )}
                          <div className="border-t border-gray-300 pt-2.5">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-bold text-gray-800">Final Net Bill Amount</span>
                              <span className="text-xl font-bold text-blue-700 font-mono">₹{fmt(finalNet)}</span>
                            </div>
                          </div>
                          {(paymentType === "cash" || paymentType === "partcash") && (
                            <div className="border-t border-gray-200 pt-2.5">
                              <label className="block text-xs font-semibold text-gray-600 mb-1">Cash Paid Now ₹</label>
                              <input type="text" inputMode="decimal" value={cashPaidNow}
                                onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setCashPaidNow(e.target.value); }}
                                placeholder="0.00"
                                className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm text-right" />
                            </div>
                          )}
                          {partyAccId > 0 && partyBalance !== null && (
                            <div className="flex justify-between text-xs text-gray-500 border-t border-gray-200 pt-2">
                              <span>Khata Standing (Credit Bal)</span>
                              <span className={`font-mono font-semibold ${partyBalance >= 0 ? "text-blue-600" : "text-red-500"}`}>₹{fmt(Math.abs(partyBalance))}</span>
                            </div>
                          )}
                        </div>

                        <button onClick={handleSubmit} disabled={saving}
                          className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg">
                          {saving
                            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {isEditMode ? "Updating…" : "Saving…"}</>
                            : <><Save className="w-4 h-4" /> {isEditMode ? "Update Voucher" : `Save ${subType === 64 ? "Purchase" : "Sale"} Voucher`}</>}
                        </button>
                        {isEditMode && (
                          <button onClick={() => navigate("/voucher-search")}
                            className="w-full mt-2 flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-xl transition-all">
                            <X className="w-4 h-4" /> Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              // ── Simple form ───────────────────────────────────────────────
              <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-slate-600 to-gray-700 px-5 py-3">
                  <h2 className="text-xs font-bold text-white uppercase tracking-widest">{subTypeMeta.label} — Item Details</h2>
                </div>
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-600">Add items for this transaction</p>
                    <button onClick={() => setSimpleRows(p => [...p, { ...EMPTY_SIMPLE(), locationId: confirmedLocId }])}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-lg shadow-sm">
                      <Plus className="w-4 h-4" /> Add Row
                    </button>
                  </div>
                  <div className="space-y-3">
                    {simpleRows.map((row, idx) => (
                      <div key={row.id} className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4 hover:border-blue-200 transition-colors">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 w-7 h-7 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center mt-2.5">{idx + 1}</div>
                          <div className="flex-1 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Item</label>
                                <Select options={allItems} value={allItems.find(i => i.value === row.itemId) || null}
                                  onChange={o => {
                                    const patch: Partial<SimpleItemRow> = { itemId: o?.value || 0 };
                                    if (o?.taxTypeId) {
                                      const tx = taxTypeOptions.find(t => t.value === o.taxTypeId);
                                      if (tx) { patch.taxTypeId = tx.value; patch.taxRate = String(tx.rate); }
                                      else { patch.taxTypeId = 0; patch.taxRate = ""; }
                                    } else { patch.taxTypeId = 0; patch.taxRate = ""; }
                                    updateSimple(row.id, patch);
                                  }}
                                  isClearable placeholder="Select item…"
                                  styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Location</label>
                                <Select options={locations} value={locations.find(l => l.value === row.locationId) || null}
                                  onChange={o => updateSimple(row.id, { locationId: o?.value || 0 })}
                                  isClearable={false} placeholder="Location…" isDisabled={confirmedLocId > 0}
                                  styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                              </div>
                            </div>
                            <div className={`grid gap-3 ${allowGstDeduction ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
                              <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Qty</label>
                                <input type="text" inputMode="decimal" value={row.qty} placeholder="0"
                                  onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) updateSimple(row.id, { qty: e.target.value }); }}
                                  className="w-full text-right border-2 border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400" />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Rate (₹)</label>
                                <input type="text" inputMode="decimal" value={row.rate} placeholder="0.00"
                                  onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) updateSimple(row.id, { rate: e.target.value }); }}
                                  className="w-full text-right border-2 border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400" />
                              </div>
                              {allowGstDeduction && (
                                <div>
                                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Tax %</label>
                                  <div className="w-full text-right border-2 border-gray-100 rounded-lg px-2 py-2 text-sm bg-gray-50 font-mono text-gray-600 min-h-[38px] flex items-center justify-end">
                                    {row.taxRate ? `${row.taxRate}%` : "0%"}
                                  </div>
                                </div>
                              )}
                              <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Net (₹)</label>
                                <div className="flex items-center h-9 px-3 bg-blue-50 border-2 border-blue-100 rounded-lg">
                                  <span className="text-sm font-bold text-blue-700 font-mono ml-auto">{row.netAmount.toFixed(2)}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          {simpleRows.length > 1 && (
                            <button onClick={() => setSimpleRows(p => p.filter(r => r.id !== row.id))} className="flex-shrink-0 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-colors mt-2">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-gray-200 space-y-3">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1.5">Narration</label>
                      <input type="text" value={simpleNarration} onChange={e => setSimpleNarration(e.target.value)}
                        placeholder={`${subTypeMeta.label} narration…`} maxLength={200}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" />
                    </div>
                    <div className="flex justify-end gap-3">
                      <button onClick={isEditMode ? () => navigate("/voucher-search") : handleReset}
                        className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all shadow-sm">
                        {isEditMode ? <><X className="w-4 h-4" /> Cancel</> : "Reset"}
                      </button>
                      <button onClick={handleSubmit} disabled={saving}
                        className="flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-lg disabled:opacity-50 shadow-md">
                        {saving ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</> : <><Save className="w-4 h-4" /> Save Voucher</>}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      } />
    </>
  );
};

export default StockVoucher;
