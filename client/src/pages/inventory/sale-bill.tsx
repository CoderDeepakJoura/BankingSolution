import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, Receipt, Save, RotateCcw, PlusCircle, Trash2, PlusSquare, FileText } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import superUserSettingsApi from "../../services/superuser/superUserSettingsApi";
import api from "../../services/api";
import LocationSelectModal from "../../components/inventory/LocationSelectModal";
import { buildInvoiceHTML } from "../../utils/saleInvoiceBuilder";

type SaleTo    = "Cash" | "Account";
type SaleType  = "FullCash" | "FullCredit" | "Split";
type AdjType   = "Freight" | "Loading" | "RoundOff" | "Discount";

interface AccOption   { value: number; label: string; accType?: "Member" | "Party"; }
interface GroupOption { value: number; label: string; }
interface ItemOption  { value: number; label: string; stockGroupId?: number; rate?: number; taxTypeId?: number; }
interface TaxOption   { value: number; label: string; rate: number; }
interface LocOption   { value: number; label: string; }

interface StagedItem {
  itemId: number; itemName: string; groupName: string; locationId?: number;
  qty: number; rate: number; taxTypeId?: number; taxPercent: number;
  taxMode: "CGST/SGST" | "IGST";
  cgst: number; sgst: number; igst: number; amount: number; netAmount: number;
}

interface Adjustment {
  adjType: AdjType; accId: number; accName: string;
  amount: number; isAdd: boolean;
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
  singleValue:  (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal:   (b: any) => ({ ...b, zIndex: 9999 }),
};

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "38px", borderWidth: "2px",
    borderColor: s.isFocused ? "#3b82f6" : "#e5e7eb", borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(59,130,246,0.2)" : "none",
    "&:hover": { borderColor: "#3b82f6" }, cursor: "pointer", fontSize: "13px",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue:  (b: any) => ({ ...b, fontSize: "13px" }),
  menuPortal:   (b: any) => ({ ...b, zIndex: 9999 }),
};

const ADJ_LABELS: Record<AdjType, string> = {
  Freight: "Freight Charges (+)", Loading: "Loading/Unloading (+/-)",
  RoundOff: "Round Off (+/-)", Discount: "Discount (−)",
};

const ADJ_SIGN: Record<AdjType, boolean> = {
  Freight: true, Loading: true, RoundOff: true, Discount: false,
};

const SaleBill: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate    = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  // ── Customer/Bill fields ──────────────────────────────────────────────────
  const [billDate, setBillDate]           = useState(workingDate);
  const [customerType, setCustomerType]   = useState<SaleTo>("Cash");
  const [customerAccType, setCustomerAccType] = useState<"Member" | "Party">("Party"); // actual account type of selected customer
  const [saleType, setSaleType]           = useState<SaleType>("FullCash");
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
  const [partyGstin, setPartyGstin]       = useState("");
  const [saleBillNo, setSaleBillNo]       = useState("");
  const [cashPaid, setCashPaid]           = useState("");
  const [saving, setSaving]               = useState(false);
  const [loading, setLoading]             = useState(true);

  // ── Item entry fields ─────────────────────────────────────────────────────
  const [entryGroupId, setEntryGroupId]       = useState(0);
  const [entryItemId, setEntryItemId]         = useState(0);
  const [entryQty, setEntryQty]               = useState("");
  const [entryRate, setEntryRate]             = useState("");
  const [entryGstRate, setEntryGstRate]       = useState(0);
  const [entryTaxTypeId, setEntryTaxTypeId]   = useState<number | null>(null);
  const [entryQtyInHand, setEntryQtyInHand]   = useState<number | null>(null);
  const [fetchingQty, setFetchingQty]         = useState(false);

  // ── Other account adjustment entry ───────────────────────────────────────
  const [adjType, setAdjType]     = useState<AdjType>("Freight");
  const [adjAccId, setAdjAccId]   = useState(0);
  const [adjAmount, setAdjAmount] = useState("");

  // ── Data ──────────────────────────────────────────────────────────────────
  const [groups, setGroups]           = useState<GroupOption[]>([]);
  const [allItems, setAllItems]       = useState<ItemOption[]>([]);
  const [taxTypes, setTaxTypes]       = useState<TaxOption[]>([]);
  const [locations, setLocations]     = useState<LocOption[]>([]);
  const [accOptions, setAccOptions]   = useState<AccOption[]>([]); // combined members + general accounts
  const [stagedItems, setStagedItems] = useState<StagedItem[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [settings, setSettings]       = useState<inventoryApi.StockAccountSettings | null>(null);
  const [allowGst, setAllowGst]       = useState(false);

  const filteredItems = entryGroupId ? allItems.filter(i => i.stockGroupId === entryGroupId) : allItems;

  // ── Load data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [itemsRes, locRes, grpRes, taxRes, accRes, memberRes, settingsRes, suRes, billNoRes] =
        await Promise.allSettled([
          inventoryApi.getItems(branchId),
          inventoryApi.getLocations(branchId),
          inventoryApi.getStockGroups(branchId),
          api.makeRequest<any>(`/Tax/list/${branchId}`, { method: "GET" }),
          commonservice.accounts_by_type(branchId, 3),   // General accounts (Party)
          commonservice.accounts_by_type(branchId, 2),   // Member accounts
          inventoryApi.getStockSettings(branchId),
          superUserSettingsApi.getSettings(branchId),
          api.makeRequest<any>(`/SaleBill/next-bill-no/${branchId}`, { method: "GET" }),
        ]);

      if (itemsRes.status === "fulfilled") {
        const list: any[] = (itemsRes.value as any).data || [];
        setAllItems(list.map((i: any) => ({
          value: i.id, label: `${i.code} — ${i.name}`,
          stockGroupId: i.stockgroupid, rate: i.saleprice, taxTypeId: i.taxtypeid,
        })));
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
        setTaxTypes(list.map((t: any) => ({
          value: t.id, label: `${t.name} (${t.taxPercentage}%)`, rate: t.taxPercentage ?? 0,
        })));
      }
      // Build combined customer options: Members first, then General accounts
      const partyList: any[]  = accRes.status   === "fulfilled" ? ((accRes.value   as any).data || []) : [];
      const memberList: any[] = memberRes.status === "fulfilled" ? ((memberRes.value as any).data || []) : [];
      const combined: AccOption[] = [
        ...memberList.map((a: any) => ({ value: a.accId, label: a.accountName, accType: "Member" as const })),
        ...partyList.map((a: any)  => ({ value: a.accId, label: a.accountName, accType: "Party"  as const })),
      ];
      setAccOptions(combined);
      if (settingsRes.status === "fulfilled") setSettings((settingsRes.value as any).data || settingsRes.value);
      if (suRes.status === "fulfilled")
        setAllowGst((suRes.value as any).data?.allowGSTDeduction ?? true);
      if (billNoRes.status === "fulfilled") {
        const nextNo = (billNoRes.value as any).nextBillNo || (billNoRes.value as any).data?.nextBillNo;
        if (nextNo) setSaleBillNo(String(nextNo));
      }
      setLoading(false);
    };
    load();
  }, [branchId]);

  // ── Auto-fetch Qty In Hand when item + location change ───────────────────
  useEffect(() => {
    if (!entryItemId) { setEntryQtyInHand(null); return; }
    const loc = confirmedLocId || locationId;
    if (!loc) { setEntryQtyInHand(null); return; }
    setFetchingQty(true);
    inventoryApi.getAvailableQty(branchId, entryItemId, loc)
      .then((res: any) => setEntryQtyInHand((res as any).availableQty ?? (res as any).data?.availableQty ?? null))
      .catch(() => setEntryQtyInHand(null))
      .finally(() => setFetchingQty(false));
  }, [entryItemId, confirmedLocId, locationId]);

  // ── Customer account change — auto-fetch GSTIN + address ────────────────
  const handleCustomerAccountChange = async (opt: AccOption | null) => {
    const accId = opt?.value ?? 0;
    setCustomerAccId(accId);
    if (opt?.accType) setCustomerAccType(opt.accType);
    setPartyGstin(""); setBillingAddr("");
    if (accId <= 0) return;
    try {
      const res = await api.makeRequest<any>(`/SaleBill/account-gst-info/${branchId}/${accId}`, { method: "GET" });
      const d = (res as any).data || res;
      if (d?.gstInNo) setPartyGstin(d.gstInNo);
      const addr = [d?.addressLine1, d?.addressLine2].filter(Boolean).join(", ");
      if (addr) { setBillingAddr(addr); if (sameAsBilling) setShippingAddr(addr); }
    } catch { /* silent — no GST info is fine */ }
  };

  // ── Item entry handlers ───────────────────────────────────────────────────
  const handleItemSelect = (opt: ItemOption | null) => {
    setEntryItemId(opt?.value ?? 0);
    setEntryQtyInHand(null);
    if (opt?.rate) setEntryRate(String(opt.rate));
    if (allowGst && opt?.taxTypeId) {
      const tt = taxTypes.find(t => t.value === opt.taxTypeId);
      if (tt) { setEntryTaxTypeId(tt.value); setEntryGstRate(tt.rate); }
      else { setEntryTaxTypeId(null); setEntryGstRate(0); }
    } else {
      setEntryTaxTypeId(null); setEntryGstRate(0);
    }
  };

  const handleAddItem = () => {
    const qty  = parseFloat(entryQty);
    const rate = parseFloat(entryRate);
    if (!entryItemId) { Swal.fire("Validation", "Select an item.", "warning"); return; }
    if (!qty || qty <= 0) { Swal.fire("Validation", "Enter valid quantity.", "warning"); return; }
    if (!rate || rate < 0) { Swal.fire("Validation", "Enter valid rate.", "warning"); return; }
    if (entryQtyInHand !== null) {
      const alreadyStagedQty = stagedItems.filter(i => i.itemId === entryItemId).reduce((s, i) => s + i.qty, 0);
      if (qty + alreadyStagedQty > entryQtyInHand) {
        const available = entryQtyInHand - alreadyStagedQty;
        Swal.fire("Insufficient Stock", `Available quantity: ${available.toLocaleString("en-IN")}. You are trying to sell ${qty.toLocaleString("en-IN")}.`, "warning");
        return;
      }
    }
    const amount = Math.round(qty * rate * 100) / 100;
    const tax    = allowGst ? calcTax(amount, entryGstRate, taxMode) : { cgst: 0, sgst: 0, igst: 0 };
    const item   = allItems.find(i => i.value === entryItemId)!;
    const grp    = groups.find(g => g.value === item.stockGroupId);
    setStagedItems(prev => [...prev, {
      itemId: entryItemId,
      itemName: item.label.split(" — ").slice(1).join(" — "),
      groupName: grp?.label ?? "",
      locationId: confirmedLocId || locationId || undefined,
      qty, rate,
      taxTypeId: entryTaxTypeId ?? undefined,
      taxPercent: entryGstRate,
      taxMode,
      cgst: tax.cgst, sgst: tax.sgst, igst: tax.igst,
      amount,
      netAmount: Math.round((amount + tax.cgst + tax.sgst + tax.igst) * 100) / 100,
    }]);
    setEntryItemId(0); setEntryQty(""); setEntryRate(""); setEntryGstRate(0);
    setEntryTaxTypeId(null); setEntryGroupId(0); setEntryQtyInHand(null);
  };

  const removeItem = (idx: number) => setStagedItems(prev => prev.filter((_, i) => i !== idx));

  // ── Adjustment handlers ───────────────────────────────────────────────────
  const handleAddAdj = () => {
    const amt = parseFloat(adjAmount);
    if (!adjAccId) { Swal.fire("Validation", "Select an account head for the adjustment.", "warning"); return; }
    if (!amt || amt <= 0) { Swal.fire("Validation", "Enter a valid amount.", "warning"); return; }
    const acc = accOptions.find(a => a.value === adjAccId);
    setAdjustments(prev => [...prev, {
      adjType, accId: adjAccId, accName: acc?.label ?? "", amount: amt, isAdd: ADJ_SIGN[adjType],
    }]);
    setAdjAccId(0); setAdjAmount("");
  };

  const removeAdj = (idx: number) => setAdjustments(prev => prev.filter((_, i) => i !== idx));

  // ── Totals ────────────────────────────────────────────────────────────────
  const subtotal   = stagedItems.reduce((s, r) => s + r.amount, 0);
  const cgstTotal  = stagedItems.reduce((s, r) => s + r.cgst, 0);
  const sgstTotal  = stagedItems.reduce((s, r) => s + r.sgst, 0);
  const igstTotal  = stagedItems.reduce((s, r) => s + r.igst, 0);
  const taxTotal   = cgstTotal + sgstTotal + igstTotal;
  const grandTotal = subtotal + taxTotal;
  const adjTotal   = adjustments.reduce((s, a) => s + (a.isAdd ? a.amount : -a.amount), 0);
  const netBill    = grandTotal + adjTotal;

  // ── Reset ─────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setBillDate(workingDate); setCustomerType("Cash"); setSaleType("FullCash");
    setCustomerAccId(0); setCustomerAccType("Party"); setCustomerName(""); setBillingAddr(""); setShippingAddr("");
    setSameAsBilling(false); setLocationId(0); setTaxMode("CGST/SGST"); setNarration("");
    setStagedItems([]); setAdjustments([]); setPartyGstin(""); setCashPaid("");
    setEntryGroupId(0); setEntryItemId(0); setEntryQty(""); setEntryRate("");
    setEntryGstRate(0); setEntryTaxTypeId(null); setEntryQtyInHand(null);
    setAdjType("Freight"); setAdjAccId(0); setAdjAmount("");
  };

  // ── Invoice print (live form state) ──────────────────────────────────────
  const printInvoice = (billNo: string) => {
    const customerLabel = customerType === "Account"
      ? (accOptions.find(a => a.value === customerAccId)?.label ?? "")
      : (customerName || "Cash Customer");
    const locationLabel = locations.find(l => l.value === (confirmedLocId || locationId))?.label ?? "";
    const cashPaidNum = saleType === "FullCash" ? netBill
                      : saleType === "FullCredit" ? 0
                      : parseFloat(cashPaid || "0");
    const html = buildInvoiceHTML({
      branchName: user.branch_name || user.branchCode || "Branch",
      branchGst: user.branchGstNo || "",
      billNo, billDate, isReprint: false,
      customerLabel, customerType: customerType === "Cash" ? "Cash" : customerAccType,
      gstin: partyGstin || undefined,
      billingAddr: billingAddr || undefined,
      shippingAddr: (shippingAddr || (sameAsBilling ? billingAddr : "")) || undefined,
      locationLabel: locationLabel || undefined,
      saleType, narration: narration || undefined,
      items: stagedItems.map(r => ({ name: r.itemName, qty: r.qty, rate: r.rate, taxable: r.amount, taxPct: r.taxPercent, taxAmt: r.cgst + r.sgst + r.igst, total: r.netAmount })),
      adjRows: adjustments.map(a => ({ label: ADJ_LABELS[a.adjType], isAdd: a.isAdd, amount: a.amount })),
      subtotal, taxTotal, netAmount: netBill,
      cashPaid: cashPaidNum, creditAmt: Math.max(0, netBill - cashPaidNum),
      showGst: allowGst,
    });
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  };

  // ── Reprint saved bill ───────────────────────────────────────────────────
  const printSavedBill = (bill: inventoryApi.SaleBillResult) => {
    const cashPaidNum = bill.cashPaid ?? 0;
    const netBillAmt  = bill.netBillAmount > 0 ? bill.netBillAmount : bill.totalAmount;
    const hasGst      = bill.items.some(r => r.taxPercent > 0);
    const html = buildInvoiceHTML({
      branchName: user.branch_name || user.branchCode || "Branch",
      branchGst: user.branchGstNo || "",
      billNo: bill.billNo, billDate: bill.billDate?.split("T")[0] ?? "", isReprint: true,
      customerLabel: bill.customerName ?? (bill.customerId ? `Account #${bill.customerId}` : "Cash Customer"),
      customerType: bill.customerType,
      locationLabel: bill.locationName || undefined,
      saleType: bill.saleType, narration: bill.narration || undefined,
      items: bill.items.map(r => ({ name: r.itemName, qty: r.qty, rate: r.rate, taxable: r.amount, taxPct: r.taxPercent, taxAmt: r.taxAmount, total: r.netAmount })),
      adjRows: (bill.adjustments ?? []).map(a => ({ label: ADJ_LABELS[a.adjType as AdjType] ?? a.adjType, isAdd: a.isAdd, amount: a.amount })),
      subtotal: bill.subtotal, taxTotal: bill.taxAmount, netAmount: netBillAmt,
      cashPaid: cashPaidNum, creditAmt: Math.max(0, netBillAmt - cashPaidNum),
      showGst: hasGst,
    });
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (billDate < sessionFromDate || billDate > workingDate) {
      Swal.fire("Validation", `Date must be between ${sessionFromDate} and ${workingDate}.`, "warning"); return;
    }
    if (customerType === "Account" && !customerAccId) {
      Swal.fire("Validation", "Select customer account.", "warning"); return;
    }
    if (stagedItems.length === 0) { Swal.fire("Validation", "Add at least one item.", "warning"); return; }
    if (saleType === "Split" && (!cashPaid || parseFloat(cashPaid) < 0)) {
      Swal.fire("Validation", "Enter cash paid amount for split payment.", "warning"); return;
    }

    const dto = {
      BranchId: branchId, BillDate: billDate,
      CustomerType: customerType === "Account" ? customerAccType : "Cash",
      CustomerId: customerType === "Account" ? customerAccId : null,
      CustomerName: customerType === "Account"
        ? (accOptions.find(a => a.value === customerAccId)?.label ?? null)
        : (customerName || "Cash Customer"),
      LocationId: confirmedLocId || locationId || null,
      BillingAddress: billingAddr || null,
      ShippingAddress: sameAsBilling ? billingAddr : (shippingAddr || null),
      Narration: narration || null,
      Gstin: partyGstin || null,
      SaleBillNo: saleBillNo || null,
      TaxMode: taxMode === "IGST" ? "IGST" : "CGST+SGST",
      SaleType: saleType,
      CashPaid: saleType === "FullCash" ? netBill
              : saleType === "FullCredit" ? 0
              : parseFloat(cashPaid || "0"),
      Items: stagedItems.map(r => ({
        ItemId: r.itemId, LocationId: r.locationId ?? locationId ?? null,
        Qty: r.qty, Rate: r.rate, Amount: r.amount,
        TaxTypeId: r.taxTypeId ?? null, TaxPercent: r.taxPercent,
        TaxAmount: r.cgst + r.sgst + r.igst, NetAmount: r.netAmount,
      })),
      Adjustments: adjustments.map(a => ({
        AdjType: a.adjType, AccId: a.accId, AccName: a.accName, Amount: a.amount, IsAdd: a.isAdd,
      })),
    };

    setSaving(true);
    try {
      const res = await inventoryApi.saveSaleBill(dto);
      const msg = (res as any).message || "Sale bill saved.";
      // Extract saved bill number from response message (e.g. "Bill saved with bill no. 5")
      const savedBillNo = (res as any).billNo
        ?? (res as any).data?.billNo
        ?? (msg.match(/(\d+)\s*$/)?.[1] ?? saleBillNo);
      const result = await Swal.fire({
        icon: "success", title: "Sale Bill Saved!", text: msg,
        showDenyButton: true,
        confirmButtonText: "🖨️ Print Invoice",
        denyButtonText: "Skip",
        confirmButtonColor: "#2563eb",
      });
      if (result.isConfirmed) {
        printInvoice(String(savedBillNo));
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
                <p className="text-blue-100 text-sm">Member / Party / Cash — with GST breakdown</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => navigate("/sale-bill-manage")}
                className="flex items-center gap-2 px-3 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-medium transition-all">
                <FileText className="w-3.5 h-3.5" /> Manage Bills
              </button>
              <button onClick={() => navigate("/bill-posting")}
                className="flex items-center gap-2 px-3 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-medium transition-all">
                <Receipt className="w-3.5 h-3.5" /> Bill Posting
              </button>
              <button onClick={() => navigate(-1)}
                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>
          </div>

          {autoPost && (
            <div className="bg-green-50 border border-green-300 rounded-xl px-5 py-3 flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-sm text-green-800 font-medium">Auto-Post is ON — a stock voucher will be generated automatically when this bill is saved.</p>
            </div>
          )}

          {/* ── Section 1: Customer & Billing ── */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">① Sale Bill &amp; Customer Information</h2>
              {allowGst && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-blue-100">Tax Mode:</span>
                  {["CGST/SGST", "IGST"].map(m => (
                    <button key={m} onClick={() => setTaxMode(m as any)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${taxMode === m ? "bg-white text-blue-700" : "bg-blue-800/40 text-blue-100 hover:bg-blue-800/60"}`}>
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5 space-y-4">
              {/* Row 1 — 5 fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* 1. Date */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">1. Sale Bill Date <span className="text-red-500">*</span></label>
                  <input type="date" value={billDate} min={sessionFromDate} max={workingDate}
                    onChange={e => setBillDate(e.target.value)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm" />
                </div>

                {/* 2. Sale Type (payment mode) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">2. Sale Type</label>
                  <select value={saleType} onChange={e => setSaleType(e.target.value as SaleType)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm bg-white cursor-pointer">
                    <option value="FullCash">Full Cash</option>
                    <option value="FullCredit">Full Credit</option>
                    <option value="Split">Part Cash + Credit (Split)</option>
                  </select>
                </div>

                {/* 3. Sale To (Cash / Account) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">3. Sale To</label>
                  <select value={customerType}
                    onChange={e => { setCustomerType(e.target.value as SaleTo); setCustomerAccId(0); setCustomerName(""); setPartyGstin(""); setBillingAddr(""); setShippingAddr(""); }}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm bg-white cursor-pointer">
                    <option value="Cash">Cash</option>
                    <option value="Account">Member / Party Account</option>
                  </select>
                </div>

                {/* 4. Customer Account or Name */}
                {customerType === "Account" ? (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">4. Customer Account <span className="text-red-500">*</span></label>
                    <Select
                      options={[
                        { label: "Members", options: accOptions.filter(a => a.accType === "Member") },
                        { label: "General Accounts (Party)", options: accOptions.filter(a => a.accType === "Party") },
                      ]}
                      value={accOptions.find(a => a.value === customerAccId) || null}
                      onChange={o => handleCustomerAccountChange(o as AccOption | null)}
                      isClearable placeholder="Search member or party…"
                      formatGroupLabel={g => (
                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider py-1">{g.label}</div>
                      )}
                      styles={SEL_BLUE} menuPortalTarget={document.body} menuPosition="fixed" />
                    {customerAccId > 0 && (
                      <div className="mt-1 flex items-center gap-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${customerAccType === "Member" ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700"}`}>
                          {customerAccType}
                        </span>
                        {partyGstin && <span className="text-xs text-gray-500 font-mono">GSTIN: {partyGstin}</span>}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">4. Customer Name</label>
                    <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Cash Customer"
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm" />
                  </div>
                )}

                {/* 5. Location */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">5. Location</label>
                  <div className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-lg bg-blue-50 text-sm text-blue-800 font-medium min-h-[44px] flex items-center">
                    {confirmedLocId ? (locations.find(l => l.value === confirmedLocId)?.label ?? "Selected") : (
                      <button type="button" onClick={() => setShowLocModal(true)} className="text-blue-600 underline text-sm">Select location…</button>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 2 — Bill No + GSTIN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Sale Bill No.</label>
                  <input type="text" inputMode="numeric" value={saleBillNo}
                    onChange={e => { if (/^\d*$/.test(e.target.value)) setSaleBillNo(e.target.value); }}
                    placeholder="Auto"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Party GSTIN</label>
                  <input type="text" value={partyGstin} onChange={e => setPartyGstin(e.target.value.toUpperCase())}
                    maxLength={15} placeholder="e.g. 07AAACM2929J1Z3"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm font-mono" />
                </div>
              </div>

              {/* Row 3 — Billing / Shipping Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Billing Address (Bill To)</label>
                  <textarea value={billingAddr} onChange={e => { setBillingAddr(e.target.value); if (sameAsBilling) setShippingAddr(e.target.value); }}
                    rows={2} placeholder="Billing address (optional)"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none text-sm resize-none" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-gray-600">Shipping Address (Ship To)</label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={sameAsBilling}
                        onChange={e => { setSameAsBilling(e.target.checked); if (e.target.checked) setShippingAddr(billingAddr); }}
                        className="w-3.5 h-3.5 accent-blue-600" />
                      <span className="text-xs text-gray-500">Same as Billing</span>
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

          {/* ── Section 2: Item Entry ── */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">② Item Details &amp; Auto Tax Calculation</h2>
            </div>
            <div className="p-5">
              {/* Entry row */}
              <div className="bg-emerald-50 border-2 border-emerald-100 rounded-xl p-4 mb-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Group</label>
                    <Select options={groups} value={groups.find(g => g.value === entryGroupId) || null}
                      onChange={o => { setEntryGroupId(o?.value ?? 0); setEntryItemId(0); setEntryQtyInHand(null); }}
                      isClearable placeholder="All" styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Item <span className="text-red-500">*</span></label>
                    <Select options={filteredItems} value={allItems.find(i => i.value === entryItemId) || null}
                      onChange={o => handleItemSelect(o as ItemOption | null)}
                      isClearable placeholder="Select item…" styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Qty In Hand
                    </label>
                    <div className="w-full px-3 py-2 border-2 border-gray-100 rounded-lg bg-gray-50 text-sm text-right font-mono text-gray-600 min-h-[38px] flex items-center justify-end">
                      {fetchingQty ? "…" : entryQtyInHand !== null ? fmt(entryQtyInHand) : "—"}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Sale Qty <span className="text-red-500">*</span></label>
                    <input type="text" inputMode="decimal" value={entryQty} placeholder="0"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryQty(e.target.value); }}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 outline-none text-sm text-right" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Rate (₹) <span className="text-red-500">*</span></label>
                    <input type="text" inputMode="decimal" value={entryRate} placeholder="0.00"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setEntryRate(e.target.value); }}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-500 outline-none text-sm text-right" />
                  </div>
                  <div>
                    {allowGst && (
                      <>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">GST %</label>
                        <div className="w-full px-3 py-2 border-2 border-gray-100 rounded-lg bg-gray-50 text-sm text-right font-mono text-gray-600 min-h-[38px] flex items-center justify-end">
                          {entryGstRate > 0 ? `${entryGstRate}%` : "0%"}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div className="text-xs text-emerald-700 font-mono">
                    {entryQty && entryRate && (
                      <>Taxable: ₹{fmt(parseFloat(entryQty || "0") * parseFloat(entryRate || "0"))}
                        {entryGstRate > 0 && <span className="text-gray-400 ml-1">+ {entryGstRate}% GST</span>}</>
                    )}
                  </div>
                  <button onClick={handleAddItem}
                    className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-all">
                    <PlusCircle className="w-4 h-4" /> OK (Add Item)
                  </button>
                </div>
              </div>

              {/* Items table */}
              {stagedItems.length === 0 ? (
                <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No items added yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-emerald-50">
                      <tr>
                        {["GROUP", "ITEM", "QTY", "RATE",
                          ...(allowGst ? ["TAXABLE", "GST %", "CGST", "SGST", "IGST"] : []),
                          "TOTAL AMT", ""].map(h => (
                          <th key={h} className="px-3 py-2 text-left font-semibold text-gray-700 border border-gray-200 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {stagedItems.map((r, i) => (
                        <tr key={i} className="hover:bg-emerald-50/40">
                          <td className="px-3 py-2 text-gray-500 border border-gray-200">{r.groupName}</td>
                          <td className="px-3 py-2 font-medium text-gray-800 border border-gray-200">{r.itemName}</td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-200">{r.qty}</td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-200">{fmt(r.rate)}</td>
                          {allowGst && <>
                            <td className="px-3 py-2 text-right font-mono border border-gray-200">{fmt(r.amount)}</td>
                            <td className="px-3 py-2 text-right font-mono text-gray-500 border border-gray-200">{r.taxPercent}%</td>
                            <td className="px-3 py-2 text-right font-mono text-blue-600 border border-gray-200">{fmt(r.cgst)}</td>
                            <td className="px-3 py-2 text-right font-mono text-blue-600 border border-gray-200">{fmt(r.sgst)}</td>
                            <td className="px-3 py-2 text-right font-mono text-orange-600 border border-gray-200">{fmt(r.igst)}</td>
                          </>}
                          <td className="px-3 py-2 text-right font-mono font-bold text-gray-900 border border-gray-200">{fmt(r.netAmount)}</td>
                          <td className="px-3 py-2 border border-gray-200 text-center">
                            <button onClick={() => removeItem(i)} className="text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* ── Section 3: Other Accounts + Summary + Save ── */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-violet-600 to-purple-700 px-5 py-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">③ Other Accounts, Summary &amp; Save</h2>
            </div>
            <div className="p-5 space-y-5">

              {/* Other account adjustments */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <h3 className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-3">
                  Freight / Loading / Round-Off / Discount
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Type</label>
                    <select value={adjType} onChange={e => setAdjType(e.target.value as AdjType)}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-amber-500 outline-none text-xs bg-white cursor-pointer">
                      {(Object.keys(ADJ_LABELS) as AdjType[]).map(k => (
                        <option key={k} value={k}>{ADJ_LABELS[k]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Account Head</label>
                    <Select options={accOptions} value={accOptions.find(a => a.value === adjAccId) || null}
                      onChange={o => setAdjAccId(o?.value || 0)}
                      isClearable placeholder="Select account…"
                      styles={SEL_SM} menuPortalTarget={document.body} menuPosition="fixed" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Amount (₹)</label>
                    <input type="text" inputMode="decimal" value={adjAmount} placeholder="0.00"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setAdjAmount(e.target.value); }}
                      className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-amber-500 outline-none text-sm text-right" />
                  </div>
                  <div>
                    <button onClick={handleAddAdj}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition-all">
                      <PlusSquare className="w-4 h-4" /> Add Account
                    </button>
                  </div>
                </div>

                {adjustments.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {adjustments.map((a, i) => (
                      <div key={i} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-amber-100 text-xs">
                        <span className="text-gray-600">{ADJ_LABELS[a.adjType]}</span>
                        <span className="text-gray-500">{a.accName}</span>
                        <span className={`font-mono font-semibold ${a.isAdd ? "text-emerald-700" : "text-red-600"}`}>
                          {a.isAdd ? "+" : "−"}₹{fmt(a.amount)}
                        </span>
                        <button onClick={() => removeAdj(i)} className="text-red-400 hover:text-red-600 ml-2"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Narration + Summary side by side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Narration / Remarks</label>
                  <textarea value={narration} onChange={e => setNarration(e.target.value)} rows={3} placeholder="Optional narration…"
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-violet-500 outline-none text-sm resize-none" />
                </div>
                <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-xl p-5 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-gray-600">Items Taxable Value</span><span className="font-mono font-semibold">₹{fmt(subtotal)}</span></div>
                  {allowGst && cgstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">CGST</span><span className="font-mono text-blue-600">₹{fmt(cgstTotal)}</span></div>}
                  {allowGst && sgstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">SGST</span><span className="font-mono text-blue-600">₹{fmt(sgstTotal)}</span></div>}
                  {allowGst && igstTotal > 0 && <div className="flex justify-between text-xs"><span className="text-gray-500">IGST</span><span className="font-mono text-orange-600">₹{fmt(igstTotal)}</span></div>}
                  {allowGst && taxTotal > 0 && <div className="flex justify-between text-sm border-t border-violet-200 pt-2"><span className="text-gray-600">Items Total (Incl. GST)</span><span className="font-mono font-semibold">₹{fmt(grandTotal)}</span></div>}
                  {adjustments.map((a, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-gray-500">{ADJ_LABELS[a.adjType]}</span>
                      <span className={`font-mono ${a.isAdd ? "text-emerald-700" : "text-red-600"}`}>{a.isAdd ? "+" : "−"}₹{fmt(a.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-lg font-bold border-t-2 border-violet-300 pt-3">
                    <span className="text-violet-700">Final Net Bill Amount</span>
                    <span className="font-mono text-violet-900">₹{fmt(netBill)}</span>
                  </div>
                  <div className="text-xs text-gray-400 text-right">{stagedItems.length} item(s)</div>

                  {/* Cash Paid Now */}
                  <div className="border-t border-violet-200 pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-sm font-semibold text-gray-700 whitespace-nowrap">Cash Paid Now (₹)</label>
                      <button type="button" onClick={() => setCashPaid(fmt(netBill).replace(/,/g, ""))}
                        className="text-xs px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded font-semibold transition-all whitespace-nowrap">
                        100% Cash
                      </button>
                    </div>
                    {saleType === "Split" ? (
                      <input type="text" inputMode="decimal" value={cashPaid}
                        onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setCashPaid(e.target.value); }}
                        placeholder="Enter cash amount"
                        className="w-full px-3 py-2 border-2 border-blue-300 rounded-lg focus:border-blue-500 outline-none text-sm text-right font-mono" />
                    ) : (
                      <div className="w-full px-3 py-2 border-2 border-gray-100 rounded-lg bg-gray-50 text-sm text-right font-mono text-gray-700">
                        {saleType === "FullCash" ? `₹${fmt(netBill)}` : "₹0.00 (Full Credit)"}
                      </div>
                    )}
                    {saleType === "Split" && cashPaid && (
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>Credit portion</span>
                        <span className="font-mono text-orange-600">₹{fmt(Math.max(0, netBill - parseFloat(cashPaid || "0")))}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button onClick={handleReset}
                  className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all shadow-sm">
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-lg disabled:opacity-50 shadow-md transition-all">
                  {saving
                    ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</>
                    : <><Save className="w-4 h-4" /> Save &amp; Invoice</>}
                </button>
              </div>
            </div>
          </div>

          {/* ④ Manage Bills link */}
          <div className="bg-white rounded-xl shadow border border-teal-100 overflow-hidden">
            <button onClick={() => navigate("/sale-bill-manage")}
              className="w-full flex items-center justify-between px-6 py-4 hover:bg-teal-50 transition-colors group">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-teal-100 group-hover:bg-teal-200 rounded-lg flex items-center justify-center transition-colors">
                  <FileText className="w-5 h-5 text-teal-700" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold text-teal-800">Manage Sale Bills</p>
                  <p className="text-xs text-gray-500">View, filter, reprint &amp; delete bills — with totals by period</p>
                </div>
              </div>
              <ArrowLeft className="w-4 h-4 text-teal-400 rotate-180 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

        </div>
      </div>
    } />
  );
};

export default SaleBill;
