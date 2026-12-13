import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, Undo2, Save, RotateCcw, CheckSquare, Square, MapPin } from "lucide-react";
import LocationSelectModal from "../../components/inventory/LocationSelectModal";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import superUserSettingsApi from "../../services/superuser/superUserSettingsApi";

interface AccOption  { value: number; label: string; }
interface BillOption { value: number; label: string; voucherDate: string; partyName: string; total: number; }

interface ReturnRow {
  itemId: number; itemName: string; locationId?: number; locationName: string;
  rate: number; taxTypeId?: number; taxPercent: number;
  originalQty: number; alreadyReturnedQty: number; returnableQty: number;
  returnQty: string; selected: boolean;
}

const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SEL = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "44px", borderWidth: "2px",
    borderColor: s.isFocused ? "#ef4444" : "#e5e7eb", borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(239,68,68,0.2)" : "none",
    "&:hover": { borderColor: "#ef4444" }, cursor: "pointer",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const PurchaseReturn: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [voucherDate, setVoucherDate]     = useState(workingDate);
  const [supplierAccId, setSupplierAccId] = useState(0);
  const [confirmedLocId, setConfirmedLocId] = useState(0);
  const [showLocModal, setShowLocModal]     = useState(false);
  const [narration, setNarration]         = useState("");
  const [saving, setSaving]               = useState(false);
  const [loading, setLoading]             = useState(true);
  const [billsLoading, setBillsLoading]   = useState(false);
  const [itemsLoading, setItemsLoading]   = useState(false);

  const [accOptions, setAccOptions]         = useState<AccOption[]>([]);
  const [locationOptions, setLocationOptions] = useState<AccOption[]>([]);
  const [bills, setBills]                   = useState<BillOption[]>([]);
  const [selectedBillId, setSelectedBillId] = useState(0);
  const [returnRows, setReturnRows]         = useState<ReturnRow[]>([]);
  const [stagedItems, setStagedItems]       = useState<ReturnRow[]>([]);
  const [allowGst, setAllowGst]             = useState(true);
  const [taxMode, setTaxMode]               = useState<"CGST+SGST" | "IGST">("CGST+SGST");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [accRes, locRes, suRes] = await Promise.allSettled([
        commonservice.accounts_by_type(branchId, 3),
        inventoryApi.getLocations(branchId),
        superUserSettingsApi.getSettings(branchId),
      ]);
      if (accRes.status === "fulfilled") {
        const list: any[] = (accRes.value as any).data || [];
        setAccOptions(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        setLocationOptions(list.map((l: any) => ({ value: l.id, label: l.name })));
      }
      if (suRes.status === "fulfilled") setAllowGst((suRes.value as any).data?.allowGSTDeduction ?? true);
      setLoading(false);
      setShowLocModal(true);
    };
    load();
  }, [branchId]);

  const fetchBills = async (supplierId: number) => {
    if (!supplierId) { setBills([]); return; }
    setBillsLoading(true);
    try {
      const res = await inventoryApi.getPurchaseBills(branchId, confirmedLocId);
      const all: inventoryApi.StockBillSummary[] = (res as any).data || res as any;
      setBills(all.map(b => ({
        value: b.voucherId,
        label: `PV-${String(b.voucherNo).padStart(3, "0")} · ${b.voucherDate.split("T")[0]} · ₹${fmt(b.total)}`,
        voucherDate: b.voucherDate, partyName: b.partyName, total: b.total,
      })));
    } catch { setBills([]); } finally { setBillsLoading(false); }
  };

  const fetchBillDetails = async (voucherId: number) => {
    if (!voucherId) { setReturnRows([]); return; }
    setItemsLoading(true);
    try {
      const res = await inventoryApi.getPurchaseBillDetails(voucherId, branchId, confirmedLocId);
      const details: inventoryApi.StockBillDetail[] = (res as any).data || res as any;
      setReturnRows(details.map(d => ({
        itemId: d.itemId, itemName: d.itemName,
        locationId: d.locationId, locationName: d.locationName,
        rate: d.rate, taxTypeId: d.taxTypeId, taxPercent: d.taxPercent,
        originalQty: d.originalQty, alreadyReturnedQty: d.alreadyReturnedQty,
        returnableQty: d.returnableQty, returnQty: "", selected: false,
      })));
    } catch { setReturnRows([]); } finally { setItemsLoading(false); }
  };

  const toggleSelect = (idx: number) => setReturnRows(prev => prev.map((r, i) => i === idx ? { ...r, selected: !r.selected } : r));
  const selectAll = () => setReturnRows(prev => prev.map(r => r.returnableQty > 0 ? { ...r, selected: true, returnQty: String(r.returnableQty) } : r));
  const updateQty = (idx: number, val: string) => {
    if (!/^\d*\.?\d*$/.test(val)) return;
    setReturnRows(prev => prev.map((r, i) => {
      if (i !== idx) return r;
      const q = parseFloat(val) || 0;
      const clampedQty = q > r.returnableQty ? String(r.returnableQty) : val;
      return { ...r, returnQty: clampedQty, selected: q > 0 };
    }));
  };

  const handleAddSelected = () => {
    const toAdd = returnRows.filter(r => r.selected && parseFloat(r.returnQty) > 0);
    if (toAdd.length === 0) { Swal.fire("Validation", "Select items with valid return quantities.", "warning"); return; }
    setStagedItems(prev => {
      const updated = [...prev];
      for (const r of toAdd) {
        const existing = updated.findIndex(s => s.itemId === r.itemId && s.locationId === r.locationId);
        if (existing >= 0) updated[existing] = { ...r };
        else updated.push({ ...r });
      }
      return updated;
    });
    setReturnRows(prev => prev.map(r => r.selected ? { ...r, selected: false } : r));
  };

  const removeStaged = (idx: number) => setStagedItems(prev => prev.filter((_, i) => i !== idx));

  const handleReset = () => {
    setSupplierAccId(0); setConfirmedLocId(0); setNarration(""); setSelectedBillId(0);
    setReturnRows([]); setStagedItems([]); setBills([]);
    setShowLocModal(true);
  };

  const handleSave = async () => {
    if (voucherDate < sessionFromDate || voucherDate > workingDate) {
      Swal.fire("Validation", `Date must be between ${sessionFromDate} and ${workingDate}.`, "warning"); return;
    }
    if (!selectedBillId) { Swal.fire("Validation", "Select original purchase voucher.", "warning"); return; }
    if (stagedItems.length === 0) { Swal.fire("Validation", "Add at least one return item.", "warning"); return; }

    const dto = {
      BranchId: branchId, VoucherDate: voucherDate, VoucherSubType: 67,
      TaxMode: taxMode,
      PartyAccId: supplierAccId || null, Narration: narration || "Purchase Return",
      OriginalVoucherId: selectedBillId,
      LocationId: confirmedLocId || null,
      Items: stagedItems.map(r => ({
        ItemId: r.itemId, LocationId: confirmedLocId || null,
        Qty: parseFloat(r.returnQty), Rate: r.rate,
        TaxTypeId: r.taxTypeId ?? null, TaxPercent: r.taxPercent,
      })),
    };
    setSaving(true);
    try {
      const res = await inventoryApi.saveStockVoucher(dto);
      const msg = (res as any).message || "Purchase return saved.";
      await Swal.fire({ icon: "success", title: "Return Saved!", text: msg, confirmButtonColor: "#ef4444" });
      handleReset();
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save.", confirmButtonColor: "#ef4444" });
    } finally { setSaving(false); }
  };

  if (loading) return (
    <DashboardLayout mainContent={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500" /></div>} />
  );

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-red-50 p-4 sm:p-6">
        <LocationSelectModal
          isOpen={showLocModal}
          locations={locationOptions}
          title="Select Return Location"
          onConfirm={(locId) => { setConfirmedLocId(locId); setShowLocModal(false); }}
          onCancel={() => confirmedLocId ? setShowLocModal(false) : navigate("/dashboard")}
        />
        <div className="w-full space-y-5">

          {/* Header */}
          <div className="bg-gradient-to-r from-red-600 to-rose-700 rounded-xl shadow-lg px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Undo2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Purchase Return</h1>
                <p className="text-red-100 text-sm">Return items from an original purchase voucher</p>
              </div>
            </div>
            <button onClick={() => navigate("/dashboard")} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </div>

          {/* Section 1 — Supplier Info */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-red-600 to-rose-600 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Section 1 — Return Details</h2>
            </div>
            <div className="p-5">
              {allowGst && (
                <div className="mb-4 flex items-center gap-2">
                  <span className="text-sm font-semibold text-gray-700">Tax Mode:</span>
                  {(["CGST+SGST", "IGST"] as const).map(m => (
                    <button key={m} type="button" onClick={() => setTaxMode(m)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all ${taxMode === m ? "bg-red-600 text-white border-red-600" : "bg-white text-gray-600 border-gray-300 hover:border-red-400"}`}>
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Return Date <span className="text-red-500">*</span></label>
                  <input type="date" value={voucherDate} min={sessionFromDate} max={workingDate}
                    onChange={e => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Return Voucher No.</label>
                  <input type="text" readOnly value="Auto"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg bg-gray-50 text-gray-400 text-sm outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Supplier / Party</label>
                  <Select options={accOptions} value={accOptions.find(a => a.value === supplierAccId) || null}
                    onChange={o => { setSupplierAccId(o?.value || 0); fetchBills(o?.value || 0); }}
                    isClearable placeholder="Select supplier…"
                    styles={SEL} menuPortalTarget={document.body} menuPosition="fixed" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Location <span className="text-red-500">*</span></label>
                  <div className="flex items-center gap-2 px-3 py-2.5 border-2 border-gray-200 rounded-lg bg-gray-50">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span className="text-sm text-gray-700 flex-1 truncate">
                      {locationOptions.find(l => l.value === confirmedLocId)?.label || "Not selected"}
                    </span>
                    <button type="button" onClick={() => setShowLocModal(true)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold shrink-0">Change</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2 — Original Bill & Items */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-orange-500 to-amber-600 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Section 2 — Original Purchase Voucher &amp; Return Items</h2>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Original Purchase Voucher <span className="text-red-500">*</span></label>
                <Select
                  options={bills}
                  value={bills.find(b => b.value === selectedBillId) || null}
                  onChange={o => { setSelectedBillId(o?.value || 0); fetchBillDetails(o?.value || 0); setReturnRows([]); setStagedItems([]); }}
                  isLoading={billsLoading} isClearable placeholder={supplierAccId ? "Select voucher…" : "Select supplier first…"}
                  isDisabled={!supplierAccId}
                  styles={{ ...SEL, control: (b, s) => ({ ...SEL.control(b, s), borderColor: s.isFocused ? "#f59e0b" : "#e5e7eb" }) }}
                  menuPortalTarget={document.body} menuPosition="fixed"
                />
              </div>

              {itemsLoading && <div className="flex justify-center py-6"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" /></div>}

              {returnRows.length > 0 && (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-700">Available Items for Return</p>
                    <button onClick={selectAll}
                      className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg transition-all">
                      <CheckSquare className="w-3.5 h-3.5" /> Select All Available
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-gray-50">
                        <tr>
                          {["SELECT", "ITEM", "LOCATION", "ORIG QTY", "RETURNED", "AVAILABLE", "RETURN QTY", "RATE",
                            ...(allowGst ? (taxMode === "IGST" ? ["GST%", "IGST AMT"] : ["GST%", "CGST AMT", "SGST AMT"]) : []),
                            "TAXABLE AMT", "NET AMT"].map(h => (
                            <th key={h} className="px-3 py-2.5 text-left font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {returnRows.map((r, i) => {
                          const disabled = r.returnableQty <= 0;
                          const qty = parseFloat(r.returnQty) || 0;
                          const taxable = qty * r.rate;
                          const totalTax = Math.round(taxable * r.taxPercent / 100 * 100) / 100;
                          const cgst = Math.round(totalTax / 2 * 100) / 100;
                          const sgst = Math.round((totalTax - cgst) * 100) / 100;
                          return (
                            <tr key={i} className={`transition-colors ${r.selected ? "bg-orange-50" : "hover:bg-gray-50"} ${disabled ? "opacity-40" : ""}`}>
                              <td className="px-3 py-2.5 border-b border-gray-100">
                                <button onClick={() => !disabled && toggleSelect(i)} disabled={disabled} className="text-orange-500 hover:text-orange-700 disabled:cursor-not-allowed">
                                  {r.selected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 font-medium text-gray-800 border-b border-gray-100">{r.itemName}</td>
                              <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100">{r.locationName || "—"}</td>
                              <td className="px-3 py-2.5 text-right font-mono border-b border-gray-100">{r.originalQty}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-red-600 border-b border-gray-100">{r.alreadyReturnedQty}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-semibold text-green-600 border-b border-gray-100">{r.returnableQty}</td>
                              <td className="px-3 py-2.5 border-b border-gray-100">
                                <input type="text" inputMode="decimal" value={r.returnQty} disabled={disabled}
                                  onChange={e => updateQty(i, e.target.value)}
                                  placeholder="0" className="w-20 px-2 py-1 border-2 border-gray-200 rounded focus:border-orange-400 outline-none text-right font-mono disabled:bg-gray-100" />
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono border-b border-gray-100">₹{fmt(r.rate)}</td>
                              {allowGst && <td className="px-3 py-2.5 text-right border-b border-gray-100">{r.taxPercent}%</td>}
                              {allowGst && taxMode === "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">{qty > 0 ? `₹${fmt(totalTax)}` : "—"}</td>}
                              {allowGst && taxMode !== "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">{qty > 0 ? `₹${fmt(cgst)}` : "—"}</td>}
                              {allowGst && taxMode !== "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">{qty > 0 ? `₹${fmt(sgst)}` : "—"}</td>}
                              <td className="px-3 py-2.5 text-right font-mono border-b border-gray-100">{qty > 0 ? `₹${fmt(taxable)}` : "—"}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-semibold text-gray-800 border-b border-gray-100">{qty > 0 ? `₹${fmt(taxable + (allowGst ? totalTax : 0))}` : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex justify-end">
                    <button onClick={handleAddSelected}
                      className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-all shadow-sm">
                      <CheckSquare className="w-4 h-4" /> Add Selected Items
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Staged return items */}
          {stagedItems.length > 0 && (
            <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-gray-600 to-gray-700 px-5 py-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">Return Summary ({stagedItems.length} items)</h2>
                <span className="text-sm font-mono text-white/80">
                  Net Total: ₹{fmt(stagedItems.reduce((s, r) => {
                    const qty = parseFloat(r.returnQty) || 0;
                    const taxable = qty * r.rate;
                    const tax = allowGst ? Math.round(taxable * r.taxPercent / 100 * 100) / 100 : 0;
                    return s + taxable + tax;
                  }, 0))}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      {["ITEM", "LOCATION", "QTY", "RATE",
                        ...(allowGst ? (taxMode === "IGST" ? ["GST%", "IGST AMT"] : ["GST%", "CGST AMT", "SGST AMT"]) : []),
                        "TAXABLE", "NET AMT", ""].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left font-semibold text-gray-600 border-b border-gray-200">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stagedItems.map((r, i) => {
                      const qty = parseFloat(r.returnQty) || 0;
                      const taxable = qty * r.rate;
                      const totalTax = Math.round(taxable * r.taxPercent / 100 * 100) / 100;
                      const cgst = Math.round(totalTax / 2 * 100) / 100;
                      const sgst = Math.round((totalTax - cgst) * 100) / 100;
                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-3 py-2.5 font-medium text-gray-800 border-b border-gray-100">{r.itemName}</td>
                          <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100">{r.locationName || "—"}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-orange-700 border-b border-gray-100">{r.returnQty}</td>
                          <td className="px-3 py-2.5 text-right font-mono border-b border-gray-100">₹{fmt(r.rate)}</td>
                          {allowGst && <td className="px-3 py-2.5 text-right border-b border-gray-100">{r.taxPercent}%</td>}
                          {allowGst && taxMode === "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">₹{fmt(totalTax)}</td>}
                          {allowGst && taxMode !== "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">₹{fmt(cgst)}</td>}
                          {allowGst && taxMode !== "IGST" && <td className="px-3 py-2.5 text-right font-mono text-blue-600 border-b border-gray-100">₹{fmt(sgst)}</td>}
                          <td className="px-3 py-2.5 text-right font-mono border-b border-gray-100">₹{fmt(taxable)}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold border-b border-gray-100">₹{fmt(taxable + (allowGst ? totalTax : 0))}</td>
                          <td className="px-3 py-2.5 border-b border-gray-100">
                            <button onClick={() => removeStaged(i)} className="text-red-400 hover:text-red-600"><Undo2 className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="p-5 space-y-3 border-t border-gray-200">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Narration</label>
                  <input type="text" value={narration} onChange={e => setNarration(e.target.value)} placeholder="Purchase return narration…" maxLength={200}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-red-500 outline-none text-sm" />
                </div>
                <div className="flex gap-3 justify-end">
                  <button onClick={handleReset}
                    className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all shadow-sm">
                    <RotateCcw className="w-4 h-4" /> Reset
                  </button>
                  <button onClick={handleSave} disabled={saving}
                    className="flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 rounded-lg disabled:opacity-50 shadow-md transition-all">
                    {saving
                      ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</>
                      : <><Save className="w-4 h-4" /> Save Purchase Return</>}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    } />
  );
};

export default PurchaseReturn;
