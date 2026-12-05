import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { FaArrowLeft, FaMapMarkerAlt, FaPlus, FaEdit, FaTrash, FaSearch } from "react-icons/fa";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";

interface AccOption { value: number; label: string; }

const SEL_SM = {
  control: (b: any, s: any) => ({
    ...b,
    minHeight: "42px",
    borderWidth: "2px",
    borderColor: s.isFocused ? "#16a34a" : "#e5e7eb",
    borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(22,163,74,0.15)" : "none",
    backgroundColor: "#fff",
    "&:hover": { borderColor: "#16a34a" },
    fontSize: "14px", cursor: "pointer",
  }),
  placeholder: (b: any) => ({ ...b, color: "#9ca3af", fontSize: "14px" }),
  singleValue: (b: any) => ({ ...b, color: "#374151", fontSize: "14px" }),
  menuPortal: (b: any) => ({ ...b, zIndex: 9999 }),
};

const EMPTY_FORM = {
  code: "", name: "", description: "", isactive: true,
  loadingaccid: 0, roundoffaccid: 0, salesmanaccid: 0,
  otherdirectincomeaccid: 0, otherdirectexpenseaccid: 0,
};

const InventoryLocationOperations: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;

  const [items, setItems] = useState<inventoryApi.InventoryLocation[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState<inventoryApi.InventoryLocation | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [accOptions, setAccOptions] = useState<AccOption[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [locRes, accRes] = await Promise.allSettled([
        inventoryApi.getLocations(branchId),
        commonservice.accounts_by_type(branchId, 3),
      ]);
      setItems(locRes.status === 'fulfilled' ? (locRes.value.data ?? []) : []);
      if (accRes.status === 'fulfilled') {
        const list: any[] = (accRes.value as any).data || [];
        setAccOptions(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [branchId]);

  const openAdd = () => {
    setEditItem(null);
    setForm({ ...EMPTY_FORM });
  };

  const openEdit = (item: inventoryApi.InventoryLocation) => {
    setEditItem(item);
    setForm({
      code: item.code, name: item.name, description: item.description ?? "", isactive: item.isactive,
      loadingaccid: item.loadingaccid ?? 0,
      roundoffaccid: item.roundoffaccid ?? 0,
      salesmanaccid: item.salesmanaccid ?? 0,
      otherdirectincomeaccid: item.otherdirectincomeaccid ?? 0,
      otherdirectexpenseaccid: item.otherdirectexpenseaccid ?? 0,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        Id: editItem?.id ?? 0, BranchId: branchId, Code: form.code, Name: form.name,
        Description: form.description || null, IsActive: form.isactive,
        LoadingAccId: form.loadingaccid || null,
        RoundOffAccId: form.roundoffaccid || null,
        SalesmanAccId: form.salesmanaccid || null,
        OtherDirectIncomeAccId: form.otherdirectincomeaccid || null,
        OtherDirectExpenseAccId: form.otherdirectexpenseaccid || null,
      };
      const res = editItem
        ? await inventoryApi.modifyLocation(payload as any)
        : await inventoryApi.createLocation(payload as any);
      if (res.success) {
        Swal.fire({ icon: "success", title: "Success!", text: res.message, showConfirmButton: false, timer: 1500 });
        openAdd();
        fetchData();
      } else {
        Swal.fire({ icon: "error", title: "Error!", text: res.message });
      }
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: inventoryApi.InventoryLocation) => {
    const result = await Swal.fire({ title: "Delete Location?", text: `"${item.name}" will be permanently deleted.`, icon: "warning", showCancelButton: true, confirmButtonColor: "#d33", confirmButtonText: "Delete" });
    if (!result.isConfirmed) return;
    try {
      const res = await inventoryApi.deleteLocation(item.id, branchId);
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

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout mainContent={
      <div className="bg-gradient-to-br from-gray-100 to-green-50 p-4 sm:p-6 lg:p-8">
        <div className="w-full space-y-6">
          {/* Header */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-r from-green-600 to-teal-600 rounded-lg flex items-center justify-center">
                  <FaMapMarkerAlt className="text-white text-xl" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Inventory Locations</h1>
                  <p className="text-gray-600 mt-1 text-sm">Manage storage locations for inventory items</p>
                </div>
              </div>
              <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all font-medium text-sm">
                <FaArrowLeft className="text-sm" /> Back to Dashboard
              </button>
            </div>
          </div>

          {/* Add/Edit Form */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-green-50 to-teal-50 border-b border-gray-200 p-4 flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-teal-500 rounded-full flex items-center justify-center">
                <FaPlus className="text-white text-sm" />
              </div>
              <h2 className="text-lg font-semibold text-gray-800">{editItem ? "Edit Location" : "Add Location"}</h2>
            </div>
            <form className="p-6" onSubmit={handleSave}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Code <span className="text-red-500">*</span></label>
                  <input autoFocus type="text" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} required maxLength={20} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-100 outline-none font-mono uppercase" placeholder="LOC001" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
                  <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required maxLength={150} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-100 outline-none" placeholder="Main Godown" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                  <input type="text" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} maxLength={300} className="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-100 outline-none" placeholder="Optional description" />
                </div>
                <div className="flex items-end gap-3">
                  <label className="flex items-center gap-2 cursor-pointer mb-2">
                    <input type="checkbox" checked={form.isactive} onChange={e => setForm(f => ({ ...f, isactive: e.target.checked }))} className="w-4 h-4 accent-green-600" />
                    <span className="text-sm font-semibold text-gray-700">Active</span>
                  </label>
                  <button type="submit" disabled={saving} className="flex-1 py-2 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-lg font-semibold hover:from-green-700 hover:to-teal-700 disabled:opacity-60 transition-all">
                    {saving ? "Saving..." : editItem ? "Update" : "Save"}
                  </button>
                  {editItem && (
                    <button type="button" onClick={openAdd} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium text-sm">Cancel</button>
                  )}
                </div>
              </div>

              {/* Account Linking */}
              <div className="mt-4 border-t pt-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Account Linking (Optional)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {[
                    { label: "Loading/Unloading", key: "loadingaccid" },
                    { label: "Round Off", key: "roundoffaccid" },
                    { label: "Salesman Salary", key: "salesmanaccid" },
                    { label: "Other Direct Income", key: "otherdirectincomeaccid" },
                    { label: "Other Direct Expense", key: "otherdirectexpenseaccid" },
                  ].map(({ label, key }) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                      <Select
                        options={accOptions}
                        value={accOptions.find(a => a.value === (form as any)[key]) || null}
                        onChange={o => setForm(f => ({ ...f, [key]: o?.value || 0 }))}
                        isClearable
                        placeholder="None"
                        styles={SEL_SM}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </form>
          </div>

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
              <div className="p-8 text-center text-gray-400">No locations found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">#</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Code</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Name</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600 border border-gray-200">Description</th>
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
                        <td className="px-4 py-3 text-gray-600 border border-gray-100">{item.description || "-"}</td>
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

export default InventoryLocationOperations;
