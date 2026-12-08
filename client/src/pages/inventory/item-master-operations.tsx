import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { FaArrowLeft, FaBox, FaPlus, FaEdit, FaTrash, FaSearch, FaTimes } from "react-icons/fa";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import * as inventoryApi from "../../services/inventoryApi";
import api from "../../services/api";

interface TaxType { id: number; name: string; alias: string; taxPercentage: number; }
interface OpenStockRow { locationid: number; qty: string; value: string; }

const EMPTY_FORM = {
  code: "", name: "", stockgroupid: 0, unitid: 0, hsncode: "",
  taxtypeid: 0, purchaseprice: 0, saleprice: 0,
  minstock: 0, maxstock: 0, openingstock: 0, openingstockval: 0,
  locationid: 0, description: "", isactive: true,
};

const ItemMasterOperations: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;

  const [items, setItems] = useState<inventoryApi.ItemMaster[]>([]);
  const [groups, setGroups] = useState<inventoryApi.StockGroup[]>([]);
  const [units, setUnits] = useState<inventoryApi.UnitItem[]>([]);
  const [locations, setLocations] = useState<inventoryApi.InventoryLocation[]>([]);
  const [taxTypes, setTaxTypes] = useState<TaxType[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<inventoryApi.ItemMaster | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [openStockRows, setOpenStockRows] = useState<OpenStockRow[]>([{ locationid: 0, qty: "", value: "" }]);

  const fetchData = async () => {
    setLoading(true);
    const [itemsRes, groupsRes, unitsRes, locRes, taxRes] = await Promise.allSettled([
      inventoryApi.getItems(branchId),
      inventoryApi.getStockGroups(branchId),
      inventoryApi.getUnits(branchId),
      inventoryApi.getLocations(branchId),
      api.makeRequest<any>(`/Tax/list/${branchId}`, { method: 'GET' }),
    ]);
    setItems(itemsRes.status === 'fulfilled' ? (itemsRes.value.data ?? []) : []);
    setGroups(groupsRes.status === 'fulfilled' ? (groupsRes.value.data ?? []) : []);
    setUnits(unitsRes.status === 'fulfilled' ? (unitsRes.value.data ?? []) : []);
    setLocations(locRes.status === 'fulfilled' ? (locRes.value.data ?? []) : []);
    if (taxRes.status === 'fulfilled') {
      setTaxTypes((taxRes.value as any)?.items ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [branchId]);

  const openAdd = async () => {
    setEditItem(null);
    setForm({ ...EMPTY_FORM });
    setOpenStockRows([{ locationid: 0, qty: "", value: "" }]);
    setShowForm(true);
    // Auto-fetch next item code
    try {
      const res = await inventoryApi.getNextItemCode(branchId);
      if (res.success && (res as any).code) {
        setForm(f => ({ ...f, code: (res as any).code }));
      }
    } catch {
      // non-critical — user can type manually
    }
  };

  const openEdit = async (item: inventoryApi.ItemMaster) => {
    setEditItem(item);
    setForm({
      code: item.code, name: item.name, stockgroupid: item.stockgroupid, unitid: item.unitid,
      hsncode: item.hsncode, taxtypeid: item.taxtypeid ?? 0,
      purchaseprice: item.purchaseprice, saleprice: item.saleprice,
      minstock: item.minstock, maxstock: item.maxstock,
      openingstock: item.openingstock, openingstockval: item.openingstockval,
      locationid: item.locationid ?? 0, description: item.description ?? "", isactive: item.isactive,
    });
    // Load per-location opening stock
    try {
      const res = await inventoryApi.getItemOpeningStock(branchId, item.id);
      const rows: inventoryApi.ItemOpeningStockRow[] = res.data ?? [];
      if (rows.length > 0) {
        setOpenStockRows(rows.map(r => ({ locationid: r.locationid ?? 0, qty: String(r.qty), value: String(r.value) })));
      } else {
        setOpenStockRows([{ locationid: 0, qty: item.openingstock > 0 ? String(item.openingstock) : "", value: item.openingstockval > 0 ? String(item.openingstockval) : "" }]);
      }
    } catch {
      setOpenStockRows([{ locationid: 0, qty: "", value: "" }]);
    }
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setEditItem(null); };

  const fld = (key: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value;
    setForm(f => ({ ...f, [key]: val }));
  };

  const numericOnly = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const allowed = ["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight", "Home", "End", "."];
    if (allowed.includes(e.key) || (e.ctrlKey && ["a","c","v","x"].includes(e.key.toLowerCase()))) return;
    if (!/^\d$/.test(e.key)) e.preventDefault();
  };

  const totalOpeningStock = openStockRows.reduce((s, r) => s + (parseFloat(r.qty) || 0), 0);
  const totalOpeningStockVal = openStockRows.reduce((s, r) => s + (parseFloat(r.value) || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.stockgroupid) { Swal.fire({ icon: "warning", title: "Required", text: "Please select a stock group." }); return; }
    if (!form.unitid) { Swal.fire({ icon: "warning", title: "Required", text: "Please select a unit." }); return; }
    setSaving(true);
    try {
      const payload = {
        Id: editItem?.id ?? 0, BranchId: branchId,
        Code: form.code, Name: form.name,
        StockGroupId: Number(form.stockgroupid), UnitId: Number(form.unitid),
        HsnCode: form.hsncode || null, TaxTypeId: Number(form.taxtypeid) || null,
        PurchasePrice: Number(form.purchaseprice), SalePrice: Number(form.saleprice),
        MinStock: Number(form.minstock), MaxStock: Number(form.maxstock),
        OpeningStock: totalOpeningStock,
        OpeningStockVal: totalOpeningStockVal,
        LocationId: Number(form.locationid) || null, Description: form.description || null,
        IsActive: form.isactive,
      };
      const res = editItem
        ? await inventoryApi.modifyItem(payload)
        : await inventoryApi.createItem(payload);
      if (!res.success) {
        Swal.fire({ icon: "error", title: "Error!", text: res.message });
        return;
      }
      // Save per-location opening stock (new item returns id in Data.id; edit uses existing id)
      const savedItemId = (res as any).Data?.id ?? editItem?.id;
      if (savedItemId) {
        const stockRows = openStockRows
          .filter(r => parseFloat(r.qty) > 0 || parseFloat(r.value) > 0)
          .map(r => ({ LocationId: r.locationid || undefined, Qty: parseFloat(r.qty) || 0, Value: parseFloat(r.value) || 0 }));
        if (stockRows.length > 0) {
          await inventoryApi.saveItemOpeningStock(branchId, savedItemId, stockRows);
        }
      }
      Swal.fire({ icon: "success", title: "Success!", text: res.message, showConfirmButton: false, timer: 1500 });
      closeForm();
      fetchData();
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: inventoryApi.ItemMaster) => {
    const result = await Swal.fire({ title: "Delete Item?", text: `"${item.name}" will be permanently deleted.`, icon: "warning", showCancelButton: true, confirmButtonColor: "#d33", confirmButtonText: "Delete" });
    if (!result.isConfirmed) return;
    try {
      const res = await inventoryApi.deleteItem(item.id, branchId);
      if (res.success) {
        Swal.fire({ icon: "success", title: "Deleted!", text: res.message, showConfirmButton: false, timer: 1500 });
        fetchData();
      } else {
        Swal.fire({ icon: "error", title: "Error!", text: (res as any).message });
      }
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message });
    }
  };

  const getGroupName = (id: number) => groups.find(g => g.id === id)?.name ?? "-";
  const getUnitName = (id: number) => units.find(u => u.id === id)?.name ?? "-";
  const getTaxLabel = (id?: number) => {
    if (!id) return "-";
    const t = taxTypes.find(t => t.id === id);
    return t ? `${t.taxPercentage}%` : "-";
  };

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout mainContent={
      <div className="bg-gradient-to-br from-gray-100 to-blue-50 p-4 sm:p-6 lg:p-8">
        <div className="w-full space-y-6">
          {/* Header */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-lg flex items-center justify-center">
                  <FaBox className="text-white text-xl" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Item Master</h1>
                  <p className="text-gray-600 mt-1 text-sm">Create and manage inventory items</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-lg transition-all font-medium text-sm">
                  <FaPlus className="text-sm" /> Add Item
                </button>
                <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all font-medium text-sm">
                  <FaArrowLeft className="text-sm" /> Back to Dashboard
                </button>
              </div>
            </div>
          </div>

          {/* Modal Form */}
          {showForm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-gray-200 p-5 flex items-center justify-between sticky top-0">
                  <h2 className="text-lg font-bold text-gray-800">{editItem ? "Edit Item" : "Add New Item"}</h2>
                  <button onClick={closeForm} className="p-2 hover:bg-gray-200 rounded-lg"><FaTimes /></button>
                </div>
                <form className="p-6" onSubmit={handleSave}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Item Code <span className="text-red-500">*</span></label>
                      <input autoFocus type="text" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} required maxLength={30} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none font-mono uppercase" placeholder="ITM001" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Item Name <span className="text-red-500">*</span></label>
                      <input type="text" value={form.name} onChange={fld("name")} required maxLength={200} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder="Enter item name" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Stock Group <span className="text-red-500">*</span></label>
                      <select value={form.stockgroupid} onChange={fld("stockgroupid")} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white">
                        <option value={0}>-- Select Group --</option>
                        {groups.filter(g => g.isactive).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Unit <span className="text-red-500">*</span></label>
                      <select value={form.unitid} onChange={fld("unitid")} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white">
                        <option value={0}>-- Select Unit --</option>
                        {units.filter(u => u.isactive).map(u => <option key={u.id} value={u.id}>{u.name} ({u.code})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">HSN Code</label>
                      <input type="text" value={form.hsncode} onChange={fld("hsncode")} maxLength={20} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder="e.g. 8471" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Tax Type (GST)</label>
                      <select value={form.taxtypeid} onChange={fld("taxtypeid")} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white">
                        <option value={0}>-- None --</option>
                        {taxTypes.map(t => <option key={t.id} value={t.id}>{t.name} ({t.taxPercentage}%)</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Purchase Price</label>
                      <input type="text" inputMode="decimal" value={form.purchaseprice} onChange={fld("purchaseprice")} onKeyDown={numericOnly} maxLength={15} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Sale Price</label>
                      <input type="text" inputMode="decimal" value={form.saleprice} onChange={fld("saleprice")} onKeyDown={numericOnly} maxLength={15} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Min Stock</label>
                      <input type="text" inputMode="decimal" value={form.minstock} onChange={fld("minstock")} onKeyDown={numericOnly} maxLength={15} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Max Stock</label>
                      <input type="text" inputMode="decimal" value={form.maxstock} onChange={fld("maxstock")} onKeyDown={numericOnly} maxLength={15} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Opening Stock by Location
                        <span className="ml-2 text-xs font-normal text-gray-400">Total: {totalOpeningStock.toFixed(3)} qty · ₹{totalOpeningStockVal.toFixed(2)}</span>
                      </label>
                      <div className="border border-gray-200 rounded-lg overflow-hidden">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                            <tr>
                              <th className="text-left px-3 py-2 font-semibold">Location</th>
                              <th className="text-right px-3 py-2 font-semibold w-28">Qty</th>
                              <th className="text-right px-3 py-2 font-semibold w-32">Value (₹)</th>
                              <th className="w-8" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {openStockRows.map((row, idx) => (
                              <tr key={idx}>
                                <td className="px-3 py-1.5">
                                  <select
                                    value={row.locationid}
                                    onChange={e => setOpenStockRows(prev => prev.map((r, i) => i === idx ? { ...r, locationid: Number(e.target.value) } : r))}
                                    className="w-full border border-gray-200 rounded px-2 py-1 text-sm cursor-pointer"
                                  >
                                    <option value={0}>— No Location —</option>
                                    {locations.filter(l => {
                                      const usedIds = openStockRows.filter((_, i) => i !== idx).map(r => r.locationid).filter(id => id > 0);
                                      return !usedIds.includes(l.id);
                                    }).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                  </select>
                                </td>
                                <td className="px-3 py-1.5">
                                  <input
                                    type="text" inputMode="decimal" value={row.qty}
                                    onChange={e => setOpenStockRows(prev => prev.map((r, i) => i === idx ? { ...r, qty: e.target.value } : r))}
                                    onKeyDown={numericOnly}
                                    className="w-full text-right border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                                  />
                                </td>
                                <td className="px-3 py-1.5">
                                  <input
                                    type="text" inputMode="decimal" value={row.value}
                                    onChange={e => setOpenStockRows(prev => prev.map((r, i) => i === idx ? { ...r, value: e.target.value } : r))}
                                    onKeyDown={numericOnly}
                                    className="w-full text-right border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                                  />
                                </td>
                                <td className="px-2 text-center">
                                  <button type="button" onClick={() => setOpenStockRows(prev => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev)} className="text-red-400 hover:text-red-600 p-1">
                                    <FaTimes size={11} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div className="p-2 border-t border-gray-100">
                          <button
                            type="button"
                            onClick={() => setOpenStockRows(prev => [...prev, { locationid: 0, qty: "", value: "" }])}
                            disabled={openStockRows.filter(r => r.locationid > 0).length >= locations.length}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1 rounded hover:bg-blue-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <FaPlus size={9} /> Add Location
                          </button>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Location</label>
                      <select value={form.locationid} onChange={fld("locationid")} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white">
                        <option value={0}>-- None --</option>
                        {locations.filter(l => l.isactive).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                      <textarea value={form.description} onChange={fld("description")} maxLength={500} rows={2} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none resize-none" placeholder="Optional description" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.isactive} onChange={e => setForm(f => ({ ...f, isactive: e.target.checked }))} className="w-4 h-4 accent-blue-600" />
                      <span className="text-sm font-semibold text-gray-700">Active</span>
                    </label>
                    <div className="flex gap-3">
                      <button type="button" onClick={closeForm} className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium">Cancel</button>
                      <button type="submit" disabled={saving} className="px-6 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-cyan-700 disabled:opacity-60 transition-all">
                        {saving ? "Saving..." : editItem ? "Update Item" : "Save Item"}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* List */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center gap-3">
              <FaSearch className="text-gray-400" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or code..." className="flex-1 outline-none text-sm text-gray-700" />
              <span className="text-xs text-gray-500">{filtered.length} records</span>
            </div>
            {loading ? (
              <div className="p-8 text-center text-gray-400">Loading...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-gray-400">No items found. Click "Add Item" to create one.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">#</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Code</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Name</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Group</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Unit</th>
                      <th className="px-4 py-3 text-right font-semibold text-gray-600 border border-gray-200">Purchase ₹</th>
                      <th className="px-4 py-3 text-right font-semibold text-gray-600 border border-gray-200">Sale ₹</th>
                      <th className="px-4 py-3 text-center font-semibold text-gray-600 border border-gray-200">GST %</th>
                      <th className="px-4 py-3 text-right font-semibold text-gray-600 border border-gray-200">Op.Stock</th>
                      <th className="px-4 py-3 text-center font-semibold text-gray-600 border border-gray-200">Status</th>
                      <th className="px-4 py-3 text-center font-semibold text-gray-600 border border-gray-200">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-gray-500 border border-gray-100">{idx + 1}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-gray-700 border border-gray-100">{item.code}</td>
                        <td className="px-4 py-3 font-medium text-gray-800 border border-gray-100">{item.name}</td>
                        <td className="px-4 py-3 text-gray-600 border border-gray-100">{getGroupName(item.stockgroupid)}</td>
                        <td className="px-4 py-3 text-gray-600 border border-gray-100">{getUnitName(item.unitid)}</td>
                        <td className="px-4 py-3 text-right font-mono text-gray-700 border border-gray-100">{item.purchaseprice.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right font-mono text-gray-700 border border-gray-100">{item.saleprice.toFixed(2)}</td>
                        <td className="px-4 py-3 text-center border border-gray-100">
                          {item.taxtypeid
                            ? <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">{getTaxLabel(item.taxtypeid)}</span>
                            : <span className="text-gray-400 text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-gray-700 border border-gray-100">{item.openingstock.toFixed(3)}</td>
                        <td className="px-4 py-3 text-center border border-gray-100">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${item.isactive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                            {item.isactive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3 border border-gray-100">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => openEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><FaEdit /></button>
                            <button onClick={() => handleDelete(item)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"><FaTrash /></button>
                          </div>
                        </td>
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

export default ItemMasterOperations;
