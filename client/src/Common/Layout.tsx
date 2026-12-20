import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setUser } from "../redux/userSlice";
import type { RootState } from "../redux/index";
import {
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Calculator,
  LayoutDashboard,
  BarChart2,
  ShieldCheck,
  Receipt,
  Wallet,
  Package,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import Header from "../components/HeaderLandingPage";
import Footer from "../components/Footer";
import ApiService from "../services/api";
import { API_CONFIG } from "../constants/config";
import superUserSettingsApi from "../services/superuser/superUserSettingsApi";
import { useEffect } from "react";
import WhatsNewModal from "../components/WhatsNewModal";

interface Transaction {
  id: number;
  description: string;
  amount: number;
  date: string;
}

interface SubMenuItem {
  label: string;
  path: string;
  subItems?: SubMenuItem[];
}

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  isExpanded?: boolean;
  hasSubItems?: boolean;
  isActive?: boolean;
  subItems?: SubMenuItem[];
  isCollapsed?: boolean;
  path?: string;
  level?: number;
}

interface DashboardLayoutProps {
  mainContent: React.ReactNode;
  user?: { name: string; balance: number };
  transactions?: Transaction[];
  enableScroll?: boolean;
}

export const useBrowserNavigationControl = (shouldDisable: boolean = true) => {
  const location = useLocation();

  useEffect(() => {
    if (!shouldDisable) return;

    // Add a dummy entry to history to prevent going back
    const handlePopState = (event: PopStateEvent) => {
      event.preventDefault();
      // Push the current location back to prevent navigation
      window.history.pushState(null, "", location.pathname + location.search);
    };

    // Push current state to prevent back
    window.history.pushState(null, "", location.pathname + location.search);

    // Listen for browser navigation attempts
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [location, shouldDisable]);
};

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  mainContent,
  enableScroll = true,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<{
    [key: string]: boolean;
  }>({});
  const [activePath, setActivePath] = useState<string>("");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const isSu = useSelector((state: RootState) => state.user.isSu);
  const isMainBranch = useSelector((state: RootState) => state.user.isMainBranch);
  const branchGstNo = useSelector((state: RootState) => state.user.branchGstNo);
  const ibEnabled       = useSelector((state: RootState) => state.user.enableIBTransactions);
  const showBankFD      = useSelector((state: RootState) => state.user.showBankFDModule);
  const showPayroll     = useSelector((state: RootState) => state.user.showPayrollModule);
  const showAgent       = useSelector((state: RootState) => state.user.showAgentModule);
  const showInventory   = useSelector((state: RootState) => state.user.showInventoryModule);
  useBrowserNavigationControl(true);

  // Heartbeat: validates session every 15 s — displaced sessions are caught promptly
  useEffect(() => {
    const id = setInterval(() => { ApiService.heartbeat(); }, 15_000);
    return () => clearInterval(id);
  }, []);

  // Best-effort logout signal when the browser tab / window is closed
  useEffect(() => {
    const handleUnload = () => {
      navigator.sendBeacon(`${API_CONFIG.BASE_URL}/auth/logout-beacon`);
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        // const tokenResult = await ApiService.validate_token();

        // if (!tokenResult.success) {
        //   navigate("/session-expired");
        //   return;
        // }

        // only run this if token is valid
        const data = await ApiService.get_login_info() as any;
        if (data.success) {
          const suRes = await superUserSettingsApi.getSettings(data.branchId).catch(() => null);
          dispatch(
            setUser({
              name: data.userName,
              email: data.email,
              branch_name: data.branchName,
              branchCode: data.branchCode ?? "",
              address: data.address,
              contact: data.contact,
              workingdate: data.workingDate,
              branchid: data.branchId,
              sessionInfo: data.sessionInfo,
              sessionId: data.sessionId,
              isFirstSession: data.isFirstSession,
              firstSessionFromDate: data.firstSessionFromDate,
              firstSessionToDate: data.firstSessionToDate,
              sessionFromDate: data.sessionFromDate,
              sessionToDate: data.sessionToDate,
              isSu: data.isSu ?? false,
              isMainBranch: data.isMainBranch ?? false,
              branchGstNo: data.branchGstNo ?? "",
              branchStateId: data.branchStateId ?? 0,
              lastSeenVersion: data.lastSeenVersion ?? "0.0.0",
              userId: data.userId ?? 0,
              enableIBTransactions: suRes?.data?.enableIBTransactions ?? true,
              allowGSTDeduction: suRes?.data?.allowGSTDeduction ?? true,
              showBankFDModule: suRes?.data?.showBankFDModule ?? false,
              showPayrollModule: suRes?.data?.showPayrollModule ?? false,
              showAgentModule: suRes?.data?.showAgentModule ?? false,
              showInventoryModule: suRes?.data?.enableInventoryModule ?? false,
            }),
          );
        } else {
          navigate("/session-expired");
        }
      } catch (error) {
        console.error("Error in session init:", error);
        navigate("/session-expired");
      }
    };

    init();
    setActivePath(location.pathname);
  }, [location.pathname, navigate, dispatch]);

  React.useEffect(() => {
    const currentPath = location.pathname;
    setActivePath(currentPath);
    menuItems.forEach((item) => {
      if (item.path === currentPath) {
        setExpandedItems((prev) => ({ ...prev, [item.label]: false }));
      } else if (item.hasSubItems && item.subItems) {
        item.subItems.forEach((subItem: SubMenuItem) => {
          if (
            subItem.path === currentPath ||
            subItem.subItems?.some(
              (thirdItem: SubMenuItem) => thirdItem.path === currentPath,
            )
          ) {
            setExpandedItems((prev) => ({ ...prev, [item.label]: true }));
          }
          if (subItem.subItems) {
            subItem.subItems.forEach((thirdItem: SubMenuItem) => {
              if (thirdItem.path === currentPath) {
                setExpandedItems((prev) => ({
                  ...prev,
                  [item.label]: true,
                  [subItem.label]: true,
                }));
              }
            });
          }
        });
      }
    });
  }, [location.pathname]);

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  const toggleExpand = (label: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [label]: !prev[label],
    }));
  };

  const handleItemClick = (
    label: string,
    hasSubItems: boolean,
    path?: string,
  ) => {
    if (hasSubItems) {
      toggleExpand(label);
    } else if (path) {
      setActivePath(path);
      navigate(path);
    }
  };

  const allMenuItems = [
    {
      icon: <LayoutDashboard size={18} />,
      label: "Dashboard",
      hasSubItems: false,
      path: "/dashboard",
    },
    {
      icon: <Calculator size={18} />,
      label: "Modules",
      hasSubItems: true,
      subItems: [
        {
          label: "Miscellaneous Masters",
          path: "",
          subItems: [
            { label: "Account Head Type Master", path: "/accountheadtype-operations", suOnly: true },
            { label: "Account Head Master", path: "/accounthead-operations" },
            { label: "Branch Master", path: "/branchmaster-operations", suOnly: true, mainBranchOnly: true },
            { label: "Caste Master", path: "/caste-operations" },
            { label: "Category Master", path: "/category-operations" },
            { label: "Occupation Master", path: "/occupation-operations" },
            { label: "Relation Master", path: "/relation-operations" },
            { label: "State Master", path: "/state-operations" },
            { label: "User Master", path: "/user-info", suOnly: true },
            { label: "Change Session / Working Date", path: "/change-session" },
          ],
        },
        {
          label: "Location Masters",
          path: "",
          subItems: [
            { label: "Patwar Master", path: "/patwar-operations" },
            { label: "Post Office Master", path: "/postOffice-operations" },
            { label: "Tehsil Master", path: "/tehsil-operations" },
            { label: "Thana Master", path: "/thana-operations" },
            { label: "Village Master", path: "/village-operations" },
            { label: "Zone Master", path: "/zone-operations" },
          ],
        },
        {
          label: "Masters",
          path: "",
          subItems: [
            { label: "Account Masters", path: "/account-operations" },
            { label: "Member Master", path: "/member-operations" },
            { label: "Product Masters", path: "/product-operations", suOnly: true },
            { label: "Product Interest Slabs", path: "/slab-operations" },
            { label: "Product Slabs", path: "/fd-slab-operations" },
            { label: "Settings Master", path: "/settings" },
            // { label: "Data Automation", path: "/automate-data", suOnly: true },
            {
              label: "NPA",
              path: "",
              subItems: [
                { label: "NPA Plan Master", path: "/npaplanmaster-operations" },
                { label: "NPA Plan Category", path: "/npaplancategory-operations" },
              ],
            },
            {
              label: "Loan Masters",
              path: "",
              subItems: [
                { label: "Loan Expense Category", path: "/expense-category-operations" },
                { label: "Unpledge / Unlock FD", path: "/unpledge-fd" },
                { label: "Unpledge / Unlock RD", path: "/unpledge-rd" },
              ],
            },
            {
              label: "Bank FD",
              path: "",
              bankFdOnly: true,
              subItems: [
                { label: "Bank FD Account",                path: "/bank-fd-account" },
                { label: "Bank FD Interest Posting",       path: "/bank-fd-interest-posting" },
                { label: "Bank FD Mature/Renew",           path: "/bank-fd-mature" },
                { label: "Bank FD Pre-Mature",             path: "/bank-fd-premature" },
                { label: "Bank FD TDS Setting",            path: "/bank-fd-tds-setting" },
                { label: "Bank FD Interest Income Setting",path: "/bank-fd-settings" },
                { label: "FD TDS Slab",                    path: "/fd-tds-slab" },
              ],
            },
          ],
        },
        {
          label: "GST Masters",
          path: "",
          gstOnly: true,
          subItems: [
            { label: "Tax Type", path: "/taxtype-operations" },
            { label: "Tax Group", path: "/taxgroup-operations" },
            { label: "Tax", path: "/tax-operations" },
            { label: "Bill Book", path: "/billbook-operations" },
            { label: "GST Settings", path: "/gst-settings" },
          ],
        },
        {
          label: "Service Masters",
          path: "",
          gstOnly: true,
          subItems: [
            { label: "Service", path: "/service-operations" },
            { label: "Update Account Service", path: "/acc-service" },
          ],
        },
        {
          label: "Branch Wise Rules",
          path: "",
          subItems: [
            { label: "Saving Product BranchWise Rule", path: "/saving-productbranchwise-rule" },
            { label: "FD Product BranchWise Rule", path: "/fd-productbranchwise-rule" },
            { label: "RD Product BranchWise Rule", path: "/rd-productbranchwise-rule" },
            { label: "Loan Product BranchWise Rule", path: "/loan-productbranchwise-rule" },
          ],
        },
        {
          label: "Inter Branch",
          path: "",
          ibOnly: true,
          subItems: [
            { label: "Other Branch Accounts", path: "/other-branch-accounts" },
            { label: "IB Pending Vouchers", path: "/ib-pending-vouchers", mainBranchOnly: true },
            { label: "IB Incoming Vouchers", path: "/ib-incoming-vouchers" },
            { label: "IB Loan Expense", path: "/ib-loan-expense" },
            { label: "IB Incoming Loan Recovery", path: "/ib-incoming-loan-recovery" },
          ],
        },
      ],
    },
    {
      icon: <Receipt size={18} />,
      label: "Voucher Operations",
      hasSubItems: false,
      path: "/voucher-operations",
    },
    {
      icon: <Wallet size={18} />,
      label: "Payroll",
      hasSubItems: true,
      payrollOnly: true,
      subItems: [
        {
          label: "Master",
          path: "",
          subItems: [
            { label: "Employee Designation",        path: "/employee-designation-data" },
            { label: "Employee Master",             path: "/employee-master" },
            { label: "Employee Grade",              path: "/employee-grade-data" },
            { label: "Employee Attendance",         path: "/employee-attendance" },
            { label: "Employee Wise Salary Component", path: "/salary-component-data" },
            { label: "Employee Transfer",           path: "/employee-transfer" },
          ],
        },
        {
          label: "Transaction",
          path: "",
          subItems: [
            { label: "Employee Salary Creation",    path: "/salary-creation" },
            { label: "Salary Voucher",              path: "/salary-voucher" },
            { label: "Delete Salary Voucher",         path: "/delete-employee-salary" },
          ],
        },
        {
          label: "Reports",
          path: "",
          subItems: [
            { label: "Bonus Report",                path: "/salary-bonus-report" },
            { label: "Arrear Report",               path: "/salary-arrear-report" },
            { label: "Salary Challan Report",       path: "/salary-challan-report" },
            { label: "PF Statement Report",         path: "/salary-pf-report" },
            { label: "ESIC Statement Report",       path: "/salary-esic-report" },
            { label: "Salary Report",               path: "/salary-report" },
            { label: "Employee Salary Statement",   path: "/salary-statement-report" },
            { label: "Loan Recovery Detail Report", path: "/salary-loan-recovery-report" },
            { label: "Print Salary Slip",           path: "/pay-slip" },
          ],
        },
        {
          label: "Settings",
          path: "",
          subItems: [
            { label: "Payroll Settings",            path: "/payroll-settings" },
            { label: "Other Branch Account",        path: "/payroll-other-branch-account" },
            { label: "Salary Component Account",    path: "/salary-component-account" },
            { label: "Employee Salary Other Setting", path: "/payroll-other-settings" },
          ],
        },
      ],
    },
    {
      icon: <Wallet size={18} />,
      label: "Agent",
      hasSubItems: true,
      agentOnly: true,
      subItems: [
        {
          label: "Master",
          path: "",
          subItems: [
            { label: "Agent Level Master", path: "/agent-level" },
            { label: "Agent Master",       path: "/agent-master" },
          ],
        },
        {
          label: "Operations",
          path: "",
          subItems: [
            { label: "Update Agent of Accounts", path: "/update-agent-accounts" },
            { label: "Agent Login Management",   path: "/agent-login-management" },
          ],
        },
        {
          label: "Receipt Posting",
          path: "",
          subItems: [
            { label: "RD Kist",          path: "/receipt-posting-rd" },
            { label: "Saving Deposit",   path: "/receipt-posting-saving" },
            { label: "Loan Recovery",    path: "/receipt-posting-loan" },
          ],
        },
      ],
    },
    {
      icon: <Package size={18} />,
      label: "Inventory",
      hasSubItems: true,
      inventoryOnly: true,
      subItems: [
        {
          label: "Masters",
          path: "",
          subItems: [
            { label: "Locations",        path: "/inventory-locations" },
            { label: "Stock Groups",     path: "/stock-groups" },
            { label: "Units of Measure", path: "/units" },
            { label: "Item Master",      path: "/item-master" },
          ],
        },
        {
          label: "Transactions",
          path: "",
          subItems: [
            { label: "Sale Bill",              path: "/sale-bill" },
            { label: "Manage Sale Bills",      path: "/sale-bill-manage" },
            { label: "Sale Return",            path: "/sale-return" },
            { label: "Purchase Return",        path: "/purchase-return" },
            { label: "Stock Voucher",          path: "/stock-voucher" },
            { label: "Stock Account Settings", path: "/stock-account-settings" },
          ],
        },
        {
          label: "Bill Posting",
          path: "",
          subItems: [
            { label: "Bill Posting",  path: "/bill-posting"       },
          ],
        },
        {
          label: "Reports",
          path: "",
          subItems: [
            { label: "Purchase Report",        path: "/inv-report-purchase" },
            { label: "Sale Report",            path: "/inv-report-sale" },
            { label: "Purchase Return Report", path: "/inv-report-purchase-return" },
            { label: "Sale Return Report",     path: "/inv-report-sale-return" },
            { label: "Transfer Report",        path: "/inv-report-transfer" },
            { label: "Stock Group Detail",     path: "/inv-report-stock-group" },
            { label: "Item Stock Register",    path: "/inv-report-item-register" },
            { label: "Trading Account",        path: "/inv-report-trading-account" },
          ],
        },
      ],
    },
    {
      icon: <BarChart2 size={18} />,
      label: "Reports",
      hasSubItems: true,
      subItems: [
        {
          label: "Daily Reports",
          path: "",
          subItems: [
            { label: "Day Book",  path: "/day-book"  },
            { label: "Cash Book", path: "/cash-book" },
          ],
        },
        {
          label: "Financial Reports",
          path: "",
          subItems: [
            { label: "Profit & Loss", path: "/profit-loss"   },
            { label: "Balance Sheet", path: "/balance-sheet" },
            { label: "Trial Balance", path: "/trial-balance" },
            { label: "Journal Book",         path: "/journal-book"         },
            { label: "RD Financial Report",  path: "/rd-financial-report"  },
          ],
        },
        {
          label: "Ledgers",
          path: "",
          subItems: [
            { label: "Saving Ledger",      path: "/saving-ledger"      },
            { label: "RD Ledger",          path: "/rd-ledger"          },
            { label: "Loan Ledger",        path: "/loan-ledger"        },
            { label: "FD Ledger",          path: "/fd-ledger"          },
            { label: "Share Money Ledger", path: "/share-money-ledger" },
            { label: "General Ledger",     path: "/general-ledger"     },
          ],
        },
        {
          label: "Loan Reports",
          path: "",
          subItems: [
            { label: "Loan NPA Report",         path: "/loan-npa-report"         },
            { label: "Loan Overdue Report",     path: "/loan-overdue-report"     },
            { label: "NPA Ledger",              path: "/npa-ledger"              },
            { label: "Loan Advancement Report",  path: "/loan-advancement-report" },
            { label: "Loan Recovery Report",     path: "/loan-recovery-report"    },
            { label: "Loan Demand (Kist)",       path: "/loan-demand-report"      },
            { label: "OD Reserve",               path: "/od-reserve"              },
          ],
        },
        {
          label: "Loan Certificates",
          path: "",
          subItems: [
            { label: "Loan Interest Certificate", path: "/loan-int-cert" },
          ],
        },
        {
          label: "RD Reports",
          path: "",
          subItems: [
            { label: "RD Kist Receive",   path: "/rd-kist-receive-report" },
            { label: "RD Maturity Report", path: "/rd-maturity-report" },
          ],
        },
        {
          label: "FD Reports",
          path: "",
          subItems: [
            { label: "FD Maturity Report", path: "/fd-maturity-report" },
            { label: "FD Opening Report",  path: "/fd-opening-report" },
            { label: "FD Bond Re-Print",   path: "/fd-bond-reprint" },
          ],
        },
        {
          label: "Bank FD Reports",
          path: "",
          bankFdOnly: true,
          subItems: [
            { label: "Bank FD Ledger", path: "/bank-fd-ledger" },
          ],
        },
        {
          label: "Member Reports",
          path: "",
          subItems: [
            { label: "Member Report", path: "/member-report" },
            { label: "Accounts Detail", path: "/member-accounts" },
            { label: "Interest Certificate", path: "/member-int-cert" },
          ],
        },
      ],
    },
    {
      icon: <ShieldCheck size={18} />,
      label: "Super User",
      hasSubItems: true,
      suOnly: true,
      subItems: [
        {
          label: "Super User Settings",
          path: "/su-settings",
          suOnly: true,
        },
        {
          label: "Auto-Debit Mandates",
          path: "/auto-debit-mandates",
          suOnly: true,
        },
        {
          label: "Auto-Debit History",
          path: "/auto-debit-history",
          suOnly: true,
        },
        {
          label: "Data Migration",
          path: "/migration",
          suOnly: true,
        },
      ],
    },
  ];

  const hasGst = !!branchGstNo;

  const filterByRole = (items: any[]): any[] =>
    items
      .filter((item) =>
        (!item.suOnly       || isSu)        &&
        (!item.gstOnly      || hasGst)       &&
        (!item.mainBranchOnly || isMainBranch) &&
        (!item.ibOnly       || ibEnabled)    &&
        (!item.bankFdOnly   || showBankFD)   &&
        (!item.payrollOnly  || showPayroll)  &&
        (!item.agentOnly    || showAgent)    &&
        (!item.inventoryOnly || showInventory)
      )
      .map((item) => ({
        ...item,
        subItems: item.subItems ? filterByRole(item.subItems) : undefined,
      }));

  const menuItems = filterByRole(allMenuItems);

  const MenuItem: React.FC<MenuItemProps> = ({
    icon,
    label,
    isExpanded,
    hasSubItems,
    isActive,
    subItems,
    isCollapsed,
    path,
    level = 1,
  }) => {
    const handleClick = () => {
      handleItemClick(label, hasSubItems || false, path);
    };

    const getIndentation = () => {
      if (level === 1) return "px-4";
      if (level === 2) return "px-8";
      return "px-12";
    };

    const getHighlightStyle = () => {
      if (level === 1)
        return isActive
          ? "bg-blue-600 text-white shadow-md"
          : "text-gray-800 hover:bg-blue-100";
      if (level === 2)
        return isActive
          ? "bg-blue-200 text-blue-800 font-medium"
          : "text-gray-700 hover:bg-blue-100";
      return isActive
        ? "bg-blue-100 text-blue-900 font-medium"
        : "text-gray-600 hover:bg-blue-50";
    };

    return (
      <div>
        <div
          onClick={handleClick}
          className={`flex items-center justify-between ${getIndentation()} py-3 text-base cursor-pointer transition-all duration-200 group ${getHighlightStyle()}`}
        >
          <div className="flex items-center gap-4">
            {level === 1 && (
              <span
                className={`text-lg ${
                  isActive ? "text-white" : "text-gray-600"
                }`}
              >
                {icon}
              </span>
            )}
            <span
              className={`font-medium block lg:${
                isCollapsed ? "hidden" : "inline"
              } ${level > 1 ? "text-sm" : ""}`}
            >
              {label}
            </span>
          </div>
          {hasSubItems && !isCollapsed && (
            <span className={`${isActive ? "text-white" : "text-gray-500"}`}>
              {isExpanded ? (
                <ChevronDown size={18} />
              ) : (
                <ChevronRight size={18} />
              )}
            </span>
          )}
        </div>

        {hasSubItems && isExpanded && subItems && !isCollapsed && (
          <div
            className={`bg-blue-50 border-l-4 ${
              level === 1 ? "border-blue-200" : "border-blue-100"
            }`}
          >
            {subItems.map((subItem, idx) => (
              <MenuItem
                key={idx}
                icon={null}
                label={subItem.label}
                hasSubItems={!!subItem.subItems}
                isExpanded={expandedItems[subItem.label]}
                isActive={activePath === subItem.path}
                subItems={subItem.subItems}
                isCollapsed={isCollapsed}
                path={subItem.path}
                level={level + 1}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  const handleWhatsNewClose = () => setShowWhatsNew(false);

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 relative print:h-auto print:block print:bg-white">
      {showWhatsNew && <WhatsNewModal onClose={handleWhatsNewClose} />}
      {/* Bubbles */}
      <div className="absolute inset-0 overflow-hidden z-0 print:hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-400 rounded-full filter blur-3xl opacity-20 animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-indigo-400 rounded-full filter blur-3xl opacity-20 animate-pulse delay-2000" />
        <div className="absolute top-40 left-40 w-80 h-80 bg-purple-400 rounded-full filter blur-3xl opacity-20 animate-pulse delay-4000" />
      </div>

      <div className="relative z-10 print:hidden">
        <Header />
      </div>

      <div className="flex flex-1 relative z-10 overflow-hidden print:block print:overflow-visible">
        {/* Sidebar */}
        <div className="print:hidden">
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
              onClick={toggleSidebar}
            />
          )}

          <div
            className={`fixed top-0 left-0 h-screen bg-white z-50 border-r transition-all duration-300
              ${isCollapsed ? "w-20" : "w-80"}
              ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
              lg:translate-x-0 lg:relative lg:shadow-md`}
          >
            <div className="lg:hidden flex items-center justify-end p-4 bg-blue-700 text-white">
              <button onClick={toggleSidebar}>
                <X size={22} />
              </button>
            </div>

            <div className="hidden lg:flex justify-end p-3 border-b border-gray-200">
              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="flex items-center gap-2 text-sm px-3 py-1 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition"
              >
                {isCollapsed ? <Menu size={18} /> : <X size={18} />}
              </button>
            </div>

            <nav
              className="flex-1 overflow-y-auto overflow-x-hidden"
              style={{
                maxHeight: "calc(100vh - 140px)",
                paddingBottom: "13px",
              }}
            >
              <div className="min-h-full pb-4">
                {menuItems.map((item) => {
                  const isParentActive =
                    activePath === item.path ||
                    (item.hasSubItems &&
                      item.subItems?.some(
                        (subItem: SubMenuItem) =>
                          activePath === subItem.path ||
                          subItem.subItems?.some(
                            (thirdItem: SubMenuItem) => activePath === thirdItem.path,
                          ),
                      ));
                  return (
                    <MenuItem
                      key={item.label}
                      icon={item.icon}
                      label={item.label}
                      hasSubItems={item.hasSubItems}
                      isExpanded={expandedItems[item.label]}
                      isActive={isParentActive}
                      subItems={item.subItems}
                      isCollapsed={isCollapsed}
                      path={item.path}
                      level={1}
                    />
                  );
                })}
              </div>
            </nav>
          </div>
        </div>{/* end print:hidden sidebar wrapper */}

        <div className="flex-1 flex flex-col overflow-hidden print:block print:overflow-visible">
          <div className="lg:hidden p-4 bg-white shadow-sm flex-shrink-0 print:hidden">
            <button
              onClick={toggleSidebar}
              className="p-2 bg-blue-600 text-white rounded-md shadow hover:bg-blue-700"
            >
              <Menu size={22} />
            </button>
          </div>

          <main
            id="mainlayoutdiv"
            className={`flex-1 p-6 sm:p-8 lg:p-10 print:p-0 print:overflow-visible ${
              enableScroll ? "overflow-y-auto" : "overflow-hidden"
            }`}
          >
            {mainContent}
          </main>
        </div>
      </div>

      <div className="print:hidden">
        <Footer onWhatsNewClick={() => setShowWhatsNew(true)} />
      </div>
    </div>
  );
};

export default DashboardLayout;
