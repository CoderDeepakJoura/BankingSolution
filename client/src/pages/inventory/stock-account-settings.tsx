import React, { useEffect, useState } from "react";
import DashboardLayout from "../../Common/Layout";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { useSelector } from "react-redux";
import { RootState } from "../../redux";
import Select from "react-select";
import { ArrowLeft, Settings, ShoppingCart, TrendingUp, Package, Shuffle, Save, Receipt } from "lucide-react";
import * as inventoryApi from "../../services/inventoryApi";
import commonservice from "../../services/common/commonservice";

interface AccOption { value: number; label: string; }

const SEL_STYLES = {
  menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
  control: (base: any) => ({ ...base, cursor: "pointer", minHeight: "42px" }),
};

const StockAccountSettings: React.FC = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.user);
  const branchId = user.branchid;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState<AccOption[]>([]);
  const [form, setForm] = useState({
    purchaseAccId: 0,
    salesAccId: 0,
    issueAccId: 0,
    adjustmentAccId: 0,
    createVoucherWithBill: false,
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [settingsRes, accRes] = await Promise.allSettled([
        inventoryApi.getStockSettings(branchId),
        commonservice.accounts_by_type(branchId, 3),
      ]);
      if (accRes.status === "fulfilled") {
        const list: any[] = (accRes.value as any).data || [];
        setAccounts(list.map((a: any) => ({ value: a.accId, label: a.accountName })));
      }
      if (settingsRes.status === "fulfilled") {
        const s = (settingsRes.value as any).Data || settingsRes.value.data;
        if (s) {
          setForm({
            purchaseAccId: s.purchaseAccId || 0,
            salesAccId: s.salesAccId || 0,
            issueAccId: s.issueAccId || 0,
            adjustmentAccId: s.adjustmentAccId || 0,
            createVoucherWithBill: s.createVoucherWithBill ?? false,
          });
        }
      }
      setLoading(false);
    };
    load();
  }, [branchId]);

  const handleSave = async () => {
    if (!form.purchaseAccId || !form.salesAccId) {
      Swal.fire("Validation", "Purchase Account and Sales Account are required.", "warning");
      return;
    }
    setSaving(true);
    try {
      await inventoryApi.saveStockSettings({
        BranchId: branchId,
        PurchaseAccId: form.purchaseAccId,
        SalesAccId: form.salesAccId,
        IssueAccId: form.issueAccId,
        AdjustmentAccId: form.adjustmentAccId,
        CreateVoucherWithBill: form.createVoucherWithBill,
      });
      Swal.fire({ icon: "success", title: "Saved!", text: "Stock account settings saved successfully.", confirmButtonColor: "#3B82F6" });
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Error!", text: err.message || "Failed to save.", confirmButtonColor: "#EF4444" });
    } finally {
      setSaving(false);
    }
  };

  const accSelect = (field: keyof typeof form, placeholder: string) => (
    <Select
      options={accounts}
      value={accounts.find((a) => a.value === form[field]) || null}
      onChange={(o) => setForm((f) => ({ ...f, [field]: o?.value || 0 }))}
      isClearable
      placeholder={placeholder}
      menuPortalTarget={document.body}
      styles={SEL_STYLES}
      className="text-sm"
    />
  );

  const fields = [
    {
      key: "purchaseAccId" as const,
      label: "Purchase Account",
      required: true,
      icon: ShoppingCart,
      iconColor: "text-blue-500",
      desc: "Dr this account when purchasing stock (inventory asset or purchase expense)",
    },
    {
      key: "salesAccId" as const,
      label: "Sales Account",
      required: true,
      icon: TrendingUp,
      iconColor: "text-green-500",
      desc: "Cr this account when selling stock (revenue account)",
    },
    {
      key: "issueAccId" as const,
      label: "Issue / Expense Account",
      required: false,
      icon: Package,
      iconColor: "text-orange-500",
      desc: "Dr this for internal stock issues and consumption (no GST)",
    },
    {
      key: "adjustmentAccId" as const,
      label: "Adjustment Account",
      required: false,
      icon: Shuffle,
      iconColor: "text-purple-500",
      desc: "Used for stock write-offs, damages, and quantity adjustments",
    },
  ];

  return (
    <DashboardLayout
      mainContent={
        <div className="-mt-3 bg-gradient-to-br from-gray-100 to-blue-50 p-4 sm:p-6 lg:p-8">
          <div className="w-full space-y-6">

            {/* Header card */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-indigo-600 to-blue-600 rounded-lg flex items-center justify-center">
                    <Settings className="text-white w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                      Stock Account Settings
                    </h1>
                    <p className="text-gray-600 text-sm">
                      Configure default GL accounts for inventory transactions
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all duration-200 font-medium"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              </div>
            </div>

            {/* Content card */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">

              {loading ? (
                <div className="flex justify-center py-16 text-gray-500">Loading…</div>
              ) : (
                <>
                  <div className="p-6 sm:p-8 space-y-6">

                    {/* Info banner */}
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                      <p className="text-sm text-blue-800">
                        These accounts are posted automatically when saving stock vouchers.
                        Set them once per branch — they apply to all stock transaction types.
                      </p>
                    </div>

                    {/* Required accounts section */}
                    <div className="bg-indigo-50 p-6 rounded-lg border border-indigo-200">
                      <h3 className="text-base font-semibold text-indigo-800 mb-5 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5" />
                        Required Accounts
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {fields.slice(0, 2).map((f) => {
                          const Icon = f.icon;
                          return (
                            <div key={f.key}>
                              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1">
                                <Icon className={`w-4 h-4 ${f.iconColor}`} />
                                {f.label}
                                {f.required && <span className="text-red-500">*</span>}
                              </label>
                              <p className="text-xs text-gray-500 mb-2">{f.desc}</p>
                              {accSelect(f.key, `Select ${f.label}…`)}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Optional accounts section */}
                    <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
                      <h3 className="text-base font-semibold text-purple-800 mb-5 flex items-center gap-2">
                        <Package className="w-5 h-5" />
                        Optional Accounts
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {fields.slice(2).map((f) => {
                          const Icon = f.icon;
                          return (
                            <div key={f.key}>
                              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1">
                                <Icon className={`w-4 h-4 ${f.iconColor}`} />
                                {f.label}
                              </label>
                              <p className="text-xs text-gray-500 mb-2">{f.desc}</p>
                              {accSelect(f.key, `Select ${f.label}…`)}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sale Bill Behaviour */}
                    <div className="bg-amber-50 p-6 rounded-lg border border-amber-200">
                      <h3 className="text-base font-semibold text-amber-800 mb-4 flex items-center gap-2">
                        <Receipt className="w-5 h-5" />
                        Sale Bill Behaviour
                      </h3>
                      <div className="flex items-start gap-4">
                        <button
                          type="button"
                          onClick={() => setForm(f => ({ ...f, createVoucherWithBill: !f.createVoucherWithBill }))}
                          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${form.createVoucherWithBill ? "bg-amber-500" : "bg-gray-300"}`}
                          role="switch"
                          aria-checked={form.createVoucherWithBill}
                        >
                          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${form.createVoucherWithBill ? "translate-x-5" : "translate-x-0"}`} />
                        </button>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">Create Voucher Along with Sale Bill</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {form.createVoucherWithBill
                              ? "Yes — the accounting voucher is generated automatically when a Sale Bill is saved."
                              : "No — only the Sale Bill is saved. Post the voucher later from the Bill Posting screen."}
                          </p>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Footer save bar */}
                  <div className="border-t border-gray-200 p-6 bg-gray-50">
                    <div className="flex justify-end">
                      <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-lg font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105 shadow-md"
                      >
                        {saving ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            Saving…
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            Save Settings
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

            </div>
          </div>
        </div>
      }
    />
  );
};

export default StockAccountSettings;
