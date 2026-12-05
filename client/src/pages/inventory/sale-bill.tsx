import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, Receipt, Save, RotateCcw, PlusCircle, Trash2 } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import superUserSettingsApi from "../../services/superuser/superUserSettingsApi";
import api from "../../services/api";
import LocationSelectModal from "../../components/inventory/LocationSelectModal";

interface AccOption    { value: number; label: string; }
interface GroupOption  { value: number; label: string; }
interface ItemOption   { value: number; label: string; stockGroupId?: number; rate?: number; taxPercent?: number; taxTypeId?: number; }
interface TaxOption    { value: number; label: string; rate: number; }
interface LocOption    { value: number; label: string; }

interface StagedItem {
  itemId: number; itemName: string; locationId?: number;
  qty: number; rate: number; taxTypeId?: number; taxPercent: number;
  taxMode: "CGST/SGST" | "IGST";
  cgst: number; sgst: number; igst: number; amount: number; netAmount: number;
}

function calcTax(taxable: number, gst: number, mode: string) {
  if (mode === "IGST") return { cgst: 0, sgst: 0, igst: Math.round(taxable * gst / 100 * 100) / 100 };
  const half = Math.round(taxable * gst / 2 / 100 * 100) / 100;
  return { cgst: half, sgst: half, igst: 0 };
}

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SEL_BLUE = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "44px", borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb", borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" }, cursor: "pointer",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "38px", borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb", borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" }, cursor: "pointer", fontSize: "13px",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const SaleBill: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [billDate, setBillDate]           = useState(workingDate);
  const [customerType, setCustomerType]   = useState<"WalkIn" | "Account">("WalkIn");
  const [customerAccId, setCustomerAccId] = useState(0);
  const [customerName, setCustomerName]   = useState("");
  const [billingAddr, setBillingAddr]     = useState("");
  const [shippingAddr, setShippingAddr]   = useState("");
  const [sameAsBilling, setSameAsBilling] = useState(false);
  const [locationId, setLocationId]       = useState(0);
  const [confirmedLocId, setConfirmedLocId] = useState(0);
  const [showLocModal, setShowLocModal]   = useState(true);
  const [taxMode, setTaxMode]             = useState<"CGST/SGST" | "IGST">("CGST/SGST");
  const [narration, setNarration]         = useState("");
  const [saving, setSaving]               = useState(false);
  const [loading, setLoading]             = useState(true);
  const [partyGstin, setPartyGstin]       = useState("");
  const [saleBillNo, setSaleBillNo]       = useState("");

  const [entryGroupId, setEntryGroupId]   = useState(0);
  const [entryItemId, setEntryItemId]     = useState(0);
  const [entryQty, setEntryQty]           = useState("");
  const [entryRate, setEntryRate]         = useState("");
  const [entryGstRate, setEntryGstRate]   = useState(0);
  const [entryTaxTypeId, setEntryTaxTypeId] = useState<number | null>(null);

  const [groups, setGroups]           = useState<GroupOption[]>([]);
  const [allItems, setAllItems]       = useState<ItemOption[]>([]);
  const [taxTypes, setTaxTypes]       = useState<TaxOption[]>([]);
  const [locations, setLocations]     = useState<LocOption[]>([]);
  const [accOptions, setAccOptions]   = useState<AccOption[]>([]);
  const [stagedItems, setStagedItems] = useState<StagedItem[]>([]);
  const [settings, setSettings]       = useState<inventoryApi.StockAccountSettings | null>(null);
  const [allowGst, setAllowGst]       = useState(false);

  const filteredItems = entryGroupId ? allItems.filter(i => i.stockGroupId === entryGroupId) : allItems;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [itemsRes, locRes, grpRes, taxRes, accRes, settingsRes, suRes] = await Promise.allSettled([
        inventoryApi.getItems(branchId),
        inventoryApi.getLocations(branchId),
        inventoryApi.getStockGroups(branchId),
        api.makeRequest<any>(`/TaxType/list/${branchId}`, { method: "GET" }),
        commonservice.accounts_by_type(branchId, 3),
        inventoryApi.getStockSettings(branchId),
        superUserSettingsApi.getSettings(branchId),
      ]);
      if (itemsRes.status === "fulfilled") {
        const list: any[] = (itemsRes.value as any).data || [];
        setAllItems(list.map((i: any) => ({ value: i.id, label: `${i.code} — ${i.name}`, stockGroupId: i.stockgroupid, rate: i.saleprice, taxPercent: i.taxtypeid ? undefined : 0, taxTypeId: i.taxtypeid })));
      }
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        setLocations(list.map((l: any) => ({ value: l.id, label: l.name })));
      }
      if (grpRes.status === "fulfilled") {
        const list: any[] = (grpRes.value as any).data || [];
        setGroups(list.map((g: any) => ({ value: g.id, label: g.name })));
      }
      if (taxRes.status === "fulfilled") {
        const list: any[] = (taxRes.value as any).items || (taxRes.value as any).data || [];
        setTaxTypes(list.map((t: any) => ({ value: t.id, label: `${t.code ? t.code + " — " : ""}${t.description || t.name} (${t.rate ?? t.percent ?? 0}%)`, rate: t.rate ?? t.percent ?? 0 })));
      }
      if (accRes.status === "fulfilled") {
        const list: any[] = (accRes.value as any).data || [];
        setAccOptions(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
      if (settingsRes.status === "fulfilled") setSettings((settingsRes.value as any).data || settingsRes.value);
      if (suRes.status === "fulfilled") {
        setAllowGst((suRes.value as any).data?.allowGSTDeduction ?? true);
      }
      setLoading(false);
    };
    load();
  }, [branchId]);

  const handleItemSelect = (opt: ItemOption | null) => {
    setEntryItemId(opt?.value ?? 0);
    if (opt?.rate) setEntryRate(String(opt.rate));
    if (opt?.taxTypeId) {
      const tt = taxTypes.find(t => t.value === opt.taxTypeId);
      if (tt) { setEntryTaxTypeId(tt.value); setEntryGstRate(tt.rate); }
    }
  };

  const handleAddItem = () => {
    const qty = parseFloat(entryQty);
    const rate = parseFloat(entryRate);
    if (!entryItemId) { Swal.fire("Validation", "Select an item.", "warning"); return; }
    if (!qty || qty <= 0) { Swal.fire("Validation", "Enter valid quantity.", "warning"); return; }
    if (!rate || rate < 0) { Swal.fire("Validation", "Enter valid rate.", "warning"); return; }
    const amount = Math.round(qty * rate * 100) / 100;
    const tax = calcTax(amount, entryGstRate, taxMode);
    const item = allItems.find(i => i.value === entryItemId)!;
    setStagedItems(prev => [...prev, {
      itemId: entryItemId,
      itemName: item.label.split(" — ").slice(1).join(" — "),
      locationId: confirmedLocId || locationId || undefined,
      qty, rate, taxTypeId: entryTaxTypeId ?? undefined,
      taxPercent: entryGstRate, taxMode,
      cgst: tax.cgst, sgst: tax.sgst, igst: tax.igst,
      amount,
      netAmount: Math.round((amount + tax.cgst + tax.sgst + tax.igst) * 100) / 100,
    }]);
    setEntryItemId(0); setEntryQty(""); setEntryRate(""); setEntryGstRate(0); setEntryTaxTypeId(null);
    setEntryGroupId(0);
  };

  const removeItem = (idx: number) => setStagedItems(prev => prev.filter((_, i) => i !== idx));

  const subtotal    = stagedItems.reduce((s, r) => s + r.amount, 0);
  const cgstTotal   = stagedItems.reduce((s, r) => s + r.cgst, 0);
  const sgstTotal   = stagedItems.reduce((s, r) => s + r.sgst, 0);
  const igstTotal   = stagedItems.reduce((s, r) => s + r.igst, 0);
  const taxTotal    = cgstTotal + sgstTotal + igstTotal;
  const grandTotal  = subtotal + taxTotal;

  const handleReset = () => {
    setBillDate(workingDate); setCustomerType("WalkIn"); setCustomerAccId(0);
    setCustomerName(""); setBillingAddr(""); setShippingAddr(""); setSameAsBilling(false);
    setLocationId(0); setTaxMode("CGST/SGST"); setNarration(""); setStagedItems([]);
    setPartyGstin(""); setSaleBillNo("");
    setEntryGroupId(0); setEntryItemId(0); setEntryQty(""); setEntryRate(""); setEntryGstRate(0); setEntryTaxTypeId(null);
  };

  const handleSave = async () => {
    if (billDate < sessionFromDate || billDate > workingDate) {
      Swal.fire("Validation", `Date must be between ${sessionFromDate} and ${workingDate}.`, "warning"); return;
    }
    if (customerType === "Account" && !customerAccId) {
      Swal.fire("Validation", "Select customer account.", "warning"); return;
    }
    if (stagedItems.length === 0) { Swal.fire("Validation", "Add at least one item.", "warning"); return; }

    const dto = {
      BranchId: branchId, BillDate: billDate,
      CustomerType: customerType,
      CustomerId: customerType === "Account" ? customerAccId : null,
      CustomerName: customerType === "WalkIn" ? (customerName || "Walk-In Customer") : null,
      LocationId: confirmedLocId || locationId || null,
      BillingAddress: billingAddr || null,
      ShippingAddress: sameAsBilling ? billingAddr : (shippingAddr || null),
      Narration: narration || null,
      Gstin: partyGstin || null,
      SaleBillNo: saleBillNo || null,
      Subtotal: subtotal, TaxAmount: taxTotal, TotalAmount: grandTotal,
      Items: stagedItems.map(r => ({
        ItemId: r.itemId, LocationId: r.locationId ?? locationId ?? null,
        Qty: r.qty, Rate: r.rate, Amount: r.amount,
        TaxTypeId: r.taxTypeId ?? null, TaxPercent: r.taxPercent, TaxAmount: r.cgst + r.sgst + r.igst,
        NetAmount: r.netAmount,
      })),
    };
    setSaving(true);
    try {
      const res = await inventoryApi.saveSaleBill(dto);
      const msg = (res as any).message || "Sale bill saved.";
      const result = await Swal.fire({
        icon: "success", title: "Sale Bill Saved!", text: msg,
        showDenyButton: true,
        confirmButtonText: "Print Invoice",
        denyButtonText: "Skip",
        confirmButtonColor: "#2563eb",
      });
      if (result.isConfirmed) {
        Swal.fire("Info", "Print / Invoice feature coming soon.", "info");
      }
      handleReset();
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save bill.", confirmButtonColor: "#ef4444" });
    } finally { setSaving(false); }
  };

  if (loading) return (
    <DashboardLayout mainContent={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" /></div>} />
  );

  const autoPost = settings?.createVoucherWithBill;

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 sm:p-6">

        <LocationSelectModal
          isOpen={showLocModal && !loading && locations.length > 0}
          locations={locations}
          title="Select Sale Location"
          onConfirm={id => { setConfirmedLocId(id); setLocationId(id); setShowLocModal(false); }}
          onCancel={() => { if (confirmedLocId) setShowLocModal(false); else navigate(-1); }}
        />

        <div className="w-full space-y-5">

          {/* Header */}
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 rounded-xl shadow-lg px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Receipt className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Sale Bill</h1>
                <p className="text-blue-100 text-sm">Create a new sale bill with itemized GST breakdown</p>
              </div>
            </div>
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </div>

          {autoPost && (
            <div className="bg-green-50 border border-green-300 rounded-xl px-5 py-3 flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-sm text-green-800 font-medium">Auto-Post is enabled — this bill will automatically generate a stock voucher when saved.</p>
            </div>
          )}

          {/* Section 1 — Customer & Billing */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Section 1 — Customer & Billing Information</h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Bill Date <span className="text-red-500">*</span></label>
                  <input type="date" value={billDate} min={sessionFromDate} max={workingDate}
                    onChange={e => setBillDate(e.target.value)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Customer Type</label>
                  <select value={customerType} onChange={e => { setCustomerType(e.target.value as any); setCustomerAccId(0); setCustomerName(""); }}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm bg-white cursor-pointer">
                    <option value="WalkIn">Walk-In Customer</option>
                    <option value="Account">Account Holder</option>
                  </select>
                </div>
                {customerType === "Account" ? (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Customer Account <span className="text-red-500">*</span></label>
                    <Select options={accOptions} value={accOptions.find(a => a.value === customerAccId) || null}
                      onChange={o => setCustomerAccId(o?.value || 0)} isClearable placeholder="Search account…"
                      styles={SEL_BLUE} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Customer Name</label>
                    <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Walk-In Customer"
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm" />
                  </div>
                )}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Location</label>
                  <div className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-lg bg-blue-50 text-sm text-blue-800 font-medium">
                    {confirmedLocId ? (locations.find(l => l.value === confirmedLocId)?.label ?? "Selected") : (
                      <button type="button" onClick={() => setShowLocModal(true)} className="text-blue-600 underline text-sm">Select location…</button>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Sale Bill No.</label>
                  <input type="text" inputMode="numeric" value={saleBillNo}
                    onChange={e => { if (/^\d*$/.test(e.target.value)) setSaleBillNo(e.target.value); }}
                    placeholder="Auto"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Party GSTIN</label>
                  <input type="text" value={partyGstin}
                    onChange={e => setPartyGstin(e.target.value.toUpperCase())}
                    maxLength={15} placeholder="e.g. 07AAACM2929J1Z3"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Billing Address</label>
                  <textarea value={billingAddr} onChange={e => { setBillingAddr(e.target.value); if (sameAsBilling) setShippingAddr(e.target.value); }}
                    rows={2} placeholder="Billing address (optional)"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm resize-none" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-semibold text-gray-700">Shipping Address</label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={sameAsBilling} onChange={e => { setSameAsBilling(e.target.checked); if (e.target.checked) setShippingAddr(billingAddr); }}
                        className="w-3.5 h-3.5 accent-blue-600" />
                      <span className="text-xs text-gray-500">Same as billing</span>
                    </label>
                  </div>
                  <textarea value={sameAsBilling ? billingAddr : shippingAddr}
                    onChange={e => setShippingAddr(e.target.value)}
                    disabled={sameAsBilling} rows={2} placeholder="Shipping address (optional)"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm resize-none disabled:bg-gray-50 disabled:text-gray-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2 — Item Entry */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-5 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Section 2 — Items &amp; GST</h2>
              {allowGst && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-emerald-100">Tax Mode:</span>
                  {["CGST/SGST", "IGST"].map(m => (
                    <button key={m} onClick={() => setTaxMode(m as any)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${taxMode === m ? "bg-white text-emerald-700" : "bg-emerald-800/40 text-emerald-100 hover:bg-emerald-800/60"}`}>
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5">
              {/* Item entry row */}
              <div className="bg-emerald-50 border-2 border-emerald-100 rounded-xl p-4 mb-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Stock Group</label>
                    <Select options={groups} value={groups.find(g => g.value === entryGroupId) || null}
                      onChange={o => { setEntryGroupId(o?.value ?? 0); setEntryItemId(0); }}
                      isClearable placeholder="All" styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Item <span className="text-red-500">*</span></label>
                    <Select options={filteredItems} value={allItems.find(i => i.value === entryItemId) || null}
                      onChange={o => handleItemSelect(o as ItemOption | null)}
                      isClearable placeholder="Select item…" styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Qty <span className="text-red-500">*</span></label>
                    <input type="text" inputMode="decimal" value={entryQty} placeholder="0"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryQty(e.target.value); }}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 outline-none text-sm text-right" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Rate <span className="text-red-500">*</span></label>
                    <input type="text" inputMode="decimal" value={entryRate} placeholder="0.00"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryRate(e.target.value); }}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 outline-none text-sm text-right" />
                  </div>
                  {allowGst && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">GST %</label>
                      <Select options={taxTypes} value={taxTypes.find(t => t.value === entryTaxTypeId) || null}
                        onChange={o => { setEntryTaxTypeId(o?.value ?? null); setEntryGstRate(o?.rate ?? 0); }}
                        isClearable placeholder="0%" styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                    </div>
                  )}
                  <div>
                    {entryQty && entryRate && (
                      <div className="text-xs text-emerald-700 font-mono mb-1">
                        ₹{fmt(parseFloat(entryQty || "0") * parseFloat(entryRate || "0"))}
                        {entryGstRate > 0 && <span className="text-gray-400"> +GST</span>}
                      </div>
                    )}
                    <button onClick={handleAddItem}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-all">
                      <PlusCircle className="w-4 h-4" /> Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Staged items table */}
              {stagedItems.length === 0 ? (
                <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No items added yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-gray-50">
                      <tr>
                        {["ITEM", "QTY", "RATE", "AMOUNT", ...(allowGst ? ["CGST", "SGST", "IGST"] : []), "NET AMOUNT", ""].map(h => (
                          <th key={h} className="px-3 py-2 text-left font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {stagedItems.map((r, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium text-gray-800 border-b border-gray-100">{r.itemName}</td>
                          <td className="px-3 py-2 text-right font-mono border-b border-gray-100">{r.qty}</td>
                          <td className="px-3 py-2 text-right font-mono border-b border-gray-100">{fmt(r.rate)}</td>
                          <td className="px-3 py-2 text-right font-mono border-b border-gray-100">{fmt(r.amount)}</td>
                          {allowGst && <>
                            <td className="px-3 py-2 text-right font-mono text-blue-600 border-b border-gray-100">{fmt(r.cgst)}</td>
                            <td className="px-3 py-2 text-right font-mono text-blue-600 border-b border-gray-100">{fmt(r.sgst)}</td>
                            <td className="px-3 py-2 text-right font-mono text-orange-600 border-b border-gray-100">{fmt(r.igst)}</td>
                          </>}
                          <td className="px-3 py-2 text-right font-mono font-bold text-gray-900 border-b border-gray-100">{fmt(r.netAmount)}</td>
                          <td className="px-3 py-2 border-b border-gray-100">
                            <button onClick={() => removeItem(i)} className="text-red-500 hover:text-red-700 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Section 3 — Summary & Save */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-violet-600 to-purple-700 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Section 3 — Summary &amp; Save</h2>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Narration / Remarks</label>
                  <textarea value={narration} onChange={e => setNarration(e.target.value)} rows={3} placeholder="Optional narration…"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-violet-500 outline-none text-sm resize-none" />
                </div>
                <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-xl p-5 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-gray-600">Subtotal</span><span className="font-mono font-semibold">₹{fmt(subtotal)}</span></div>
                  {allowGst && cgstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">CGST</span><span className="font-mono text-blue-600">₹{fmt(cgstTotal)}</span></div>}
                  {allowGst && sgstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">SGST</span><span className="font-mono text-blue-600">₹{fmt(sgstTotal)}</span></div>}
                  {allowGst && igstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">IGST</span><span className="font-mono text-orange-600">₹{fmt(igstTotal)}</span></div>}
                  {allowGst && taxTotal > 0 && <div className="flex justify-between text-sm border-t border-violet-200 pt-2"><span className="text-gray-600">Total Tax</span><span className="font-mono font-semibold text-blue-700">₹{fmt(taxTotal)}</span></div>}
                  <div className="flex justify-between text-lg font-bold border-t-2 border-violet-300 pt-3">
                    <span className="text-violet-700">Grand Total</span>
                    <span className="font-mono text-violet-900">₹{fmt(grandTotal)}</span>
                  </div>
                  <div className="text-xs text-gray-400 text-right">{stagedItems.length} item(s)</div>
                </div>
              </div>
              <div className="flex gap-3 justify-end mt-5 pt-4 border-t border-gray-200">
                <button onClick={handleReset}
                  className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all shadow-sm">
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-lg disabled:opacity-50 shadow-md transition-all">
                  {saving
                    ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</>
                    : <><Save className="w-4 h-4" /> Save Sale Bill</>}
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    } />
  );
};

export default SaleBill;
