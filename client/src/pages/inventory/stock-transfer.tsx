import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, ArrowRightLeft, Save, RotateCcw } from "lucide-react";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";
import { getSessionFromDate } from "../../utils/sessionUtils";
import api from "../../services/api";

interface GroupOption { value: number; label: string; }
interface ItemOption  { value: number; label: string; stockGroupId?: number; }
interface LocOption   { value: number; label: string; }

interface RecentTransfer {
  date: string; transferNo: string;
  fromLocation: string; toLocation: string;
  group: string; item: string;
  qty: string; estValue: string; remarks: string;
}

const SEL = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "44px", borderWidth: "2px",
    borderColor: s.isFocused ? "#8b5cf6" : "#e5e7eb",
    borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(139,92,246,0.2)" : "none",
    "&:hover": { borderColor: "#8b5cf6" }, cursor: "pointer", backgroundColor: "#fff",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "13px" }),
  singleValue: (b: any) => ({ ...b, color: "#374151", fontSize: "13px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const StockTransfer: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;
  const workingDate = commonservice.parseWorkingDate(user.workingdate ?? "");
  const sessionFromDate = getSessionFromDate(user.sessionInfo, workingDate);

  const [voucherDate, setVoucherDate]       = useState(workingDate);
  const [fromLocationId, setFromLocationId] = useState(0);
  const [toLocationId, setToLocationId]     = useState(0);
  const [selectedGroupId, setSelectedGroupId] = useState(0);
  const [selectedItemId, setSelectedItemId]   = useState(0);
  const [availableQty, setAvailableQty]       = useState("");
  const [transferQty, setTransferQty]         = useState("");
  const [remarks, setRemarks]                 = useState("");
  const [saving, setSaving]                   = useState(false);
  const [loading, setLoading]                 = useState(true);

  const [groups, setGroups]       = useState<GroupOption[]>([]);
  const [allItems, setAllItems]   = useState<ItemOption[]>([]);
  const [locations, setLocations] = useState<LocOption[]>([]);
  const [recentTransfers, setRecentTransfers] = useState<RecentTransfer[]>([]);

  const filteredItems = selectedGroupId ? allItems.filter(i => i.stockGroupId === selectedGroupId) : allItems;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [itemsRes, locRes, grpRes] = await Promise.allSettled([
        inventoryApi.getItems(branchId),
        inventoryApi.getLocations(branchId),
        inventoryApi.getStockGroups(branchId),
      ]);
      if (itemsRes.status === "fulfilled") {
        const list: any[] = (itemsRes.value as any).data || [];
        setAllItems(list.map((i: any) => ({ value: i.id, label: `${i.code} — ${i.name}`, stockGroupId: i.stockgroupid })));
      }
      if (locRes.status === "fulfilled") {
        const list: any[] = (locRes.value as any).data || [];
        setLocations(list.map((l: any) => ({ value: l.id, label: l.name })));
      }
      if (grpRes.status === "fulfilled") {
        const list: any[] = (grpRes.value as any).data || [];
        setGroups(list.map((g: any) => ({ value: g.id, label: g.name })));
      }
      // Try to fetch recent transfers
      try {
        const res = await api.makeRequest<any[]>(`/StockVoucher/recent_transfers/${branchId}`, { method: "GET" });
        const list: any[] = (res as any).data ?? (res as any) ?? [];
        if (Array.isArray(list)) {
          setRecentTransfers(list.map((t: any) => ({
            date: t.voucherDate ? t.voucherDate.split("T")[0] : "",
            transferNo: t.voucherNo ? `TR-${String(t.voucherNo).padStart(3, "0")}` : "—",
            fromLocation: t.fromLocation ?? "—", toLocation: t.toLocation ?? "—",
            group: t.groupName ?? "—", item: t.itemName ?? "—",
            qty: t.qty != null ? String(t.qty) : "—",
            estValue: t.estValue != null ? `₹${t.estValue.toLocaleString("en-IN")}` : "—",
            remarks: t.narration ?? t.remarks ?? "—",
          })));
        }
      } catch { /* endpoint may not exist yet */ }
      setLoading(false);
    };
    load();
  }, [branchId]);

  const fetchAvailableQty = async (itemId: number, locId: number) => {
    if (!itemId || !locId) { setAvailableQty(""); return; }
    try {
      const res = await inventoryApi.getAvailableQty(branchId, itemId, locId);
      const qty = (res as any).data?.availableQty ?? (res as any).availableQty ?? 0;
      setAvailableQty(String(qty));
    } catch { setAvailableQty("0"); }
  };

  const handleFromLocationChange = (locId: number) => {
    setFromLocationId(locId);
    if (selectedItemId) fetchAvailableQty(selectedItemId, locId);
    else setAvailableQty("");
  };

  const handleItemChange = (opt: ItemOption | null) => {
    setSelectedItemId(opt?.value ?? 0);
    if (opt?.value && fromLocationId) fetchAvailableQty(opt.value, fromLocationId);
    else setAvailableQty("");
  };

  const handleReset = () => {
    setFromLocationId(0); setToLocationId(0); setSelectedGroupId(0);
    setSelectedItemId(0); setAvailableQty(""); setTransferQty(""); setRemarks("");
  };

  const handleSubmit = async () => {
    if (voucherDate < sessionFromDate || voucherDate > workingDate) {
      Swal.fire("Validation", `Date must be between ${sessionFromDate} and ${workingDate}.`, "warning"); return;
    }
    if (!fromLocationId) { Swal.fire("Validation", "Select From Location.", "warning"); return; }
    if (!toLocationId)   { Swal.fire("Validation", "Select To Location.", "warning"); return; }
    if (fromLocationId === toLocationId) { Swal.fire("Validation", "From and To locations must be different.", "warning"); return; }
    if (!selectedItemId) { Swal.fire("Validation", "Select an item to transfer.", "warning"); return; }
    const qty = parseFloat(transferQty);
    if (!qty || qty <= 0) { Swal.fire("Validation", "Enter a valid transfer quantity.", "warning"); return; }
    const avail = parseFloat(availableQty);
    if (!isNaN(avail) && qty > avail) {
      Swal.fire("Insufficient Stock", `Available at source: ${avail}. You tried to transfer ${qty}.`, "warning"); return;
    }

    const dto = {
      BranchId: branchId, VoucherDate: voucherDate, VoucherSubType: 71,
      PartyAccId: null, Narration: remarks || "Stock Transfer",
      Items: [{
        ItemId: selectedItemId, LocationId: fromLocationId,
        FromLocationId: fromLocationId, ToLocationId: toLocationId,
        Qty: qty, Rate: 0, TaxTypeId: null, TaxPercent: 0,
      }],
    };

    setSaving(true);
    try {
      const res = await inventoryApi.saveStockVoucher(dto);
      const msg = (res as any).message || "Stock transfer saved.";
      await Swal.fire({ icon: "success", title: "Transfer Saved!", text: msg, confirmButtonColor: "#8b5cf6" });

      // Add to local recent list
      const itemOpt = allItems.find(i => i.value === selectedItemId);
      const grp = groups.find(g => g.value === selectedGroupId);
      const fromLoc = locations.find(l => l.value === fromLocationId)?.label ?? "—";
      const toLoc = locations.find(l => l.value === toLocationId)?.label ?? "—";
      setRecentTransfers(prev => [{
        date: voucherDate, transferNo: "Auto",
        fromLocation: fromLoc, toLocation: toLoc,
        group: grp?.label ?? "—",
        item: itemOpt ? itemOpt.label.split(" — ").slice(1).join(" — ") : "—",
        qty: String(qty), estValue: "—", remarks: remarks || "—",
      }, ...prev.slice(0, 19)]);

      handleReset();
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save.", confirmButtonColor: "#EF4444" });
    } finally { setSaving(false); }
  };

  if (loading) return (
    <DashboardLayout mainContent={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" /></div>} />
  );

  return (
    <DashboardLayout enableScroll={true} mainContent={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-purple-50 p-4 sm:p-6">
        <div className="w-full space-y-5">

          {/* Header */}
          <div className="bg-gradient-to-r from-violet-700 to-purple-700 rounded-xl shadow-lg px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <ArrowRightLeft className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Stock Transfer</h1>
                <p className="text-purple-100 text-sm">Move stock between inventory locations</p>
              </div>
            </div>
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-medium transition-all">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          </div>

          {/* Transfer form */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-violet-50 to-purple-50 border-b border-gray-200 px-5 py-3">
              <h2 className="text-sm font-bold text-violet-700 uppercase tracking-wider">New Stock Transfer</h2>
            </div>
            <div className="p-6 space-y-5">

              {/* Row 1: Date, Transfer No, From, To */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Transfer Date <span className="text-red-500">*</span></label>
                  <input type="date" value={voucherDate} min={sessionFromDate} max={workingDate}
                    onChange={e => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-violet-500 focus:ring-2 focus:ring-violet-100 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Transfer Voucher No.</label>
                  <input type="text" readOnly value="Auto" className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg bg-gray-50 text-gray-400 text-sm outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">From Location <span className="text-red-500">*</span></label>
                  <Select
                    options={locations}
                    value={locations.find(l => l.value === fromLocationId) || null}
                    onChange={o => handleFromLocationChange(o?.value || 0)}
                    isClearable placeholder="Select source…"
                    styles={SEL} menuPortalTarget={document.body} menuPosition="fixed"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">To Location <span className="text-red-500">*</span></label>
                  <Select
                    options={locations.filter(l => l.value !== fromLocationId)}
                    value={locations.find(l => l.value === toLocationId) || null}
                    onChange={o => setToLocationId(o?.value || 0)}
                    isClearable placeholder="Select destination…"
                    styles={SEL} menuPortalTarget={document.body} menuPosition="fixed"
                  />
                </div>
              </div>

              {/* Row 2: Group, Item, Available, Qty */}
              <div className="bg-violet-50 border-2 border-violet-100 rounded-xl p-4">
                <p className="text-xs font-bold text-violet-700 uppercase tracking-wider mb-3">Item & Quantity</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Stock Group</label>
                    <Select
                      options={groups}
                      value={groups.find(g => g.value === selectedGroupId) || null}
                      onChange={o => { setSelectedGroupId(o?.value ?? 0); setSelectedItemId(0); setAvailableQty(""); }}
                      isClearable placeholder="All Groups"
                      styles={SEL} menuPortalTarget={document.body} menuPosition="fixed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Select Item <span className="text-red-500">*</span></label>
                    <Select
                      options={filteredItems}
                      value={allItems.find(i => i.value === selectedItemId) || null}
                      onChange={o => handleItemChange(o as ItemOption | null)}
                      isClearable placeholder="Select item…"
                      styles={SEL} menuPortalTarget={document.body} menuPosition="fixed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Available at Source</label>
                    <input type="text" readOnly value={availableQty} placeholder="Select item + location"
                      className={`w-full px-3 py-2.5 border-2 rounded-lg bg-gray-50 text-sm text-right outline-none font-mono ${parseFloat(availableQty) <= 0 && availableQty !== "" ? "border-red-200 text-red-600" : "border-gray-200 text-gray-700"}`} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Transfer Quantity <span className="text-red-500">*</span></label>
                    <input type="text" inputMode="decimal" value={transferQty} placeholder="0"
                      onChange={e => { if (/^\d*\.?\d*$/.test(e.target.value)) setTransferQty(e.target.value); }}
                      className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-lg focus:border-violet-500 focus:ring-2 focus:ring-violet-100 outline-none text-sm text-right" />
                    {availableQty && transferQty && parseFloat(transferQty) > parseFloat(availableQty) && (
                      <p className="text-xs text-red-500 mt-1">Exceeds available qty ({availableQty})</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Vehicle / Challan / Remarks</label>
                <input type="text" value={remarks} onChange={e => setRemarks(e.target.value)}
                  placeholder="Optional remarks, challan number, vehicle…" maxLength={200}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-violet-500 focus:ring-2 focus:ring-violet-100 outline-none text-sm" />
              </div>

              {/* Buttons */}
              <div className="flex gap-3 justify-end pt-2 border-t border-gray-200">
                <button onClick={handleReset}
                  className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition-all shadow-sm">
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
                <button onClick={handleSubmit} disabled={saving}
                  className="flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all">
                  {saving
                    ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</>
                    : <><Save className="w-4 h-4" /> Save Stock Transfer</>}
                </button>
              </div>
            </div>
          </div>

          {/* Recent Stock Transfers */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-gray-50 to-violet-50 border-b border-gray-200 px-5 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-700">Recent Stock Transfers</h2>
              <span className="text-xs text-gray-400">{recentTransfers.length} records</span>
            </div>
            {recentTransfers.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <ArrowRightLeft className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No recent transfers available.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      {["DATE", "TRANSFER NO.", "FROM LOCATION", "TO LOCATION", "GROUP", "ITEM", "QTY", "EST. VALUE", "REMARKS"].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recentTransfers.map((t, idx) => (
                      <tr key={idx} className="hover:bg-gray-50 transition-colors">
                        <td className="px-3 py-2.5 text-gray-700 border-b border-gray-100 whitespace-nowrap">{t.date}</td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-violet-700 border-b border-gray-100">{t.transferNo}</td>
                        <td className="px-3 py-2.5 text-gray-700 border-b border-gray-100">{t.fromLocation}</td>
                        <td className="px-3 py-2.5 text-gray-700 border-b border-gray-100">{t.toLocation}</td>
                        <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100">{t.group}</td>
                        <td className="px-3 py-2.5 font-medium text-gray-800 border-b border-gray-100">{t.item}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-gray-700 border-b border-gray-100">{t.qty}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-gray-700 border-b border-gray-100">{t.estValue}</td>
                        <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100 max-w-32 truncate">{t.remarks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>
    } />
  );
};

export default StockTransfer;
