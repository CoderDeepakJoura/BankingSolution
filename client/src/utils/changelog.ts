export { APP_VERSION } from "../constants/config";

export type ChangeType = "new" | "fix" | "improvement";

export interface ChangeEntry {
  type: ChangeType;
  text: string;
}

export interface VersionEntry {
  version: string;
  date: string;
  changes: ChangeEntry[];
}

export const changelog: VersionEntry[] = [
  {
    version: "1.1.64",
    date: "2026-12-20",
    changes: [
      { type: "improvement", text: "fix: reset member state on branch change + read-only display in edit mode" },
    ],
  },
  {
    version: "1.1.63",
    date: "2026-12-20",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.62",
    date: "2026-12-20",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.61",
    date: "2026-12-20",
    changes: [
      { type: "new", text: "Inter-Branch Saving Deposit & Withdrawal: BranchToHO flow added — non-HO branch can now initiate a 2-step IB deposit or withdrawal directly into an HO member account; HO sees it in incoming queue and approves as destination" },
      { type: "fix", text: "Inter-Branch Saving Deposit & Withdrawal: HO branch now appears in the destination dropdown for non-HO branches (was incorrectly filtered out)" },
      { type: "fix", text: "Loan Interest Posting: re-showing after a reduced-amount posting no longer shows the shortfall (₹100 from a 600→500 edit) as remaining; the posted period is treated as fully closed regardless of the posted amount" },
      { type: "fix", text: "Loan Recovery (IB): non-HO branches now see all other branches (not just HO) in the destination branch dropdown, matching the behaviour of other IB voucher types" },
      { type: "improvement", text: "Dashboard quick links: IB Incoming and IB Pending tiles now hidden when Inter-Branch transactions are disabled; Salary Creation tile hidden when Payroll module is disabled" },
      { type: "improvement", text: "Payroll Settings: CPF Head Code and RD Head Code fields converted to searchable account-head dropdowns instead of plain text inputs" },
      { type: "improvement", text: "Pay Slip: salary month selector now shows posted months by name (e.g. December 2026) instead of voucher IDs; loads all posted months for the branch" },
      { type: "improvement", text: "Sidebar: renamed 'Delete Employee Salary Detail' to 'Delete Salary Voucher'; added 'Print Salary Slip' link under Payroll Reports" },
    ],
  },
  {
    version: "1.1.60",
    date: "2026-12-19",
    changes: [
      { type: "new", text: "Salary Module: Formula engine for components — FIXED, % of Component, % of Gross, LWP Deduction, PF (Employee/Employer), ESIC (Employee/Employer), and Professional Tax slab-based auto-calculation" },
      { type: "new", text: "Salary Module: Employer contributions (PF-ER, ESIC-ER) tracked separately — shown on pay slip but not deducted from employee net pay" },
      { type: "new", text: "Salary Module: Bulk salary processing — preview and save salaries for all employees in one step with auto-calculated formula components" },
      { type: "new", text: "Salary Module: Professional Tax (PT) slab configuration in Payroll Settings — define monthly PT amount by gross salary range" },
      { type: "new", text: "Salary Module: Employee Pay Slip — printable detailed salary slip with earnings, deductions, employer contributions, net pay in words, and signature section" },
      { type: "improvement", text: "Salary Component Master: Formula type configuration with slide-in panel — select formula, base component and percentage for each component" },
      { type: "improvement", text: "Salary Creation: Attendance summary (Working Days, LWP, EL, CL, ML/SL) shown on employee salary screen; auto-calculated components marked as non-editable" },
    ],
  },
  {
    version: "1.1.59",
    date: "2026-12-19",
    changes: [
      { type: "fix", text: "Trading Account: Direct Expenses and Direct Income linked to locations were still not appearing — now fixed and showing correctly" },
    ],
  },
  {
    version: "1.1.58",
    date: "2026-12-17",
    changes: [
      { type: "fix", text: "Trading Account & Stock Group Detail: Purchase, Sale and return values now show amounts before GST — GST amounts are shown separately in their own accounts" },
      { type: "fix", text: "Trading Account: Direct Expense and Direct Income accounts set up in Location Master now appear correctly on the Trading Account" },
      { type: "new", text: "Trading Account: When all locations are selected, Direct Expenses and Direct Income from all locations are now included in the combined view" },
    ],
  },
  {
    version: "1.1.57",
    date: "2026-12-16",
    changes: [
      { type: "fix", text: "Inventory report Excel exports: colours, fonts and borders now appear correctly — a previous library limitation was preventing them from showing" },
    ],
  },
  {
    version: "1.1.56",
    date: "2026-12-16",
    changes: [
      { type: "improvement", text: "Inventory report Excel exports redesigned — coloured header with society name and report title, alternating row shading, amounts right-aligned, grand total row stands out in dark background, and clear separator lines above subtotals" },
    ],
  },
  {
    version: "1.1.55",
    date: "2026-12-16",
    changes: [
      { type: "improvement", text: "Inventory reports: Print button removed from all 9 report pages — use PDF export for a clean printable copy" },
    ],
  },
  {
    version: "1.1.54",
    date: "2026-12-16",
    changes: [
      { type: "fix", text: "Inventory report What's New descriptions corrected" },
    ],
  },
  {
    version: "1.1.53",
    date: "2026-12-16",
    changes: [
      { type: "fix", text: "Inventory report Print: filter dropdowns, date pickers and action buttons are now hidden when printing — only the data table prints" },
      { type: "fix", text: "Inventory report Print: blank first page no longer appears when printing" },
    ],
  },
  {
    version: "1.1.52",
    date: "2026-12-16",
    changes: [
      { type: "fix", text: "Inventory report What's New entry corrected: v1.1.51 now shows proper description of the print fix instead of the placeholder" },
    ],
  },
  {
    version: "1.1.51",
    date: "2026-12-16",
    changes: [
      { type: "fix", text: "Inventory report Print: filter dropdowns, date pickers and action buttons are now hidden when printing — only the data table prints" },
      { type: "fix", text: "Inventory report Print: blank first page no longer appears when printing" },
    ],
  },
  {
    version: "1.1.50",
    date: "2026-12-16",
    changes: [
      { type: "improvement", text: "Trading Account: group-wise breakdown (Fertilizer, PDS, General etc.) now shown for Opening Stock, Purchases, Purchase Return, Sales, Sale Return and Closing Stock" },
      { type: "new", text: "Trading Account: multi-select Location filter — leave empty for All Locations, or pick one or more locations to view separate Trading Accounts stacked side-by-side" },
      { type: "new", text: "Trading Account: Direct Expenses (loading, freight, round-off loss) and Direct Income (other income, round-off gain) from location account links now appear on their respective sides" },
      { type: "improvement", text: "All inventory report PDFs switched to white/light theme — white background, black text, light-grey column headers, thin borders and bold totals" },
    ],
  },
  {
    version: "1.1.49",
    date: "2026-12-15",
    changes: [
      { type: "new", text: "Item Wise Stock Register: Closing Balance row added at the bottom of the table, styled distinctly, and included in PDF/Excel export" },
      { type: "improvement", text: "All 9 inventory reports now show Society Name, Report Title, Period, Location, Group/Item and Valuation Method in the PDF banner and Excel export header" },
      { type: "new", text: "Location Trading Report: new inventory report page added" },
    ],
  },
  {
    version: "1.1.46",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.45",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.44",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.43",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.41",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.40",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.39",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.38",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.37",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.36",
    date: "2026-12-13",
    changes: [
      { type: "new", text: "8 Inventory Reports: Purchase, Sale, Purchase Return, Sale Return, Transfer Report, Stock Group Detail, Item Wise Stock Register, Trading Account" },
      { type: "new", text: "Stock Group Detail — collapsible groups, 3 valuation methods (Last Purchase Rate / Weighted Average / FIFO)" },
      { type: "new", text: "Item Stock Register — running FIFO ledger with opening balance, in/out, and closing balance summary tiles" },
      { type: "new", text: "Trading Account — T-format Dr/Cr layout with Gross Profit/Loss banner and configurable closing stock valuation" },
      { type: "new", text: "All reports support Print, PDF export, and Excel export" },
    ],
  },
  {
    version: "1.1.35",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Sale Return & Purchase Return: location-filtered original bills, stock adjustment in selected return location, CGST/SGST auto-calculation in item tables" },
    ],
  },
  {
    version: "1.1.34",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "﻿Sale Return and Purchase Return: GST split accounting (CGST/SGST/IGST), sidebar entries, TaxMode toggle, back button fix" },
    ],
  },
  {
    version: "1.1.33",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.32",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Manage Sale Bills screen: date/status filter, reprint, delete; fix posted bill delete FK error; remove redundant Reprint Bill screen; Tax Type dropdown show account name only" },
    ],
  },
  {
    version: "1.1.31",
    date: "2026-12-13",
    changes: [
      { type: "fix", text: "Purchase/Sale Voucher modify: GST Input and Round Off entries no longer disappear after modifying a voucher — taxTypeId was lost during edit restore" },
      { type: "fix", text: "CGST/SGST split: GST is now posted 50% to CGST and 50% to SGST for intrastate transactions; full amount to IGST for interstate transactions" },
      { type: "new", text: "Tax Type master: added SGST Input/Output and IGST Input/Output account fields to support proper GST account splitting" },
      { type: "new", text: "Sale Bill: Tax Mode (CGST+SGST / IGST) is now saved with the bill and used when posting accounting entries" },
    ],
  },
  {
    version: "1.1.30",
    date: "2026-12-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.29",
    date: "2026-12-13",
    changes: [
      { type: "fix", text: "Purchase Voucher: taxable amount, GST Input (SGST/CGST), and round-off now posted to separate GL accounts instead of lumping everything under Purchase Account" },
      { type: "fix", text: "Sale Voucher & Sale Bill: taxable amount, GST Output (SGST/CGST), and round-off/freight adjustments now posted to separate GL accounts as per GST compliance" },
      { type: "fix", text: "Sale Bill deletion: deleting a posted bill's accounting voucher now unmarks the bill as posted so it can be corrected and re-posted" },
      { type: "fix", text: "GST % field in Purchase Voucher, Sale Voucher, and Sale Bill is now read-only — auto-fetched from the item's assigned Tax Type, not user-editable" },
      { type: "fix", text: "Inventory location is now locked after the initial selection and cannot be changed mid-voucher" },
    ],
  },
  {
    version: "1.1.28",
    date: "2026-12-09",
    changes: [
      { type: "new", text: "Sale Bill: Sale Bill screen with customer binding (members + general accounts), GST auto-fetch with address, adjustment rows, and professional Tax Invoice print" },
      { type: "new", text: "Bill Posting: post unposted sale bills as Stock Sale vouchers; Reprint button on both unposted and posted bill tables" },
      { type: "new", text: "Reprint Bill: dedicated page under Bill Posting sidebar group to search and reprint any past sale bill with date/text filters" },
      { type: "improvement", text: "Invoice print redesigned — letterhead with branch name and GSTIN, navy bill strip with sale-type badge, two-column party block, bordered item table, summary box with sub-total/GST/net/cash/balance, E&OE footer" },
      { type: "improvement", text: "General Account Master: GST info (GSTIN, address) now captured and shown on accounts" },
      { type: "improvement", text: "Account balance now includes opening balance from accopeningbalance for Saving/General/ShareMoney/RD accounts" },
    ],
  },
  {
    version: "1.1.27",
    date: "2026-12-05",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.26",
    date: "2026-12-05",
    changes: [
      { type: "new", text: "Branch Master: delete button added — branches with existing members, accounts, or vouchers are blocked from deletion with a specific reason" },
      { type: "new", text: "Branch Master: restricted to main (HO) branch only — menu item and routes are hidden for all other branches; delete endpoint also enforces this server-side" },
      { type: "new", text: "Branch Master: creating a new branch now automatically seeds all product masters (Saving, FD, RD, Loan) including posting heads, branch-wise rules, and interest slabs from the HO branch" },
      { type: "fix", text: "Branch Master: add branch now shows a loading indicator during save (which includes product seeding) and awaits the success dialog so the confirmation is not missed" },
      { type: "new", text: "Inventory: Sale Bill, Purchase Return, Sale Return, Stock Transfer screens added" },
    ],
  },
  {
    version: "1.1.25",
    date: "2026-12-03",
    changes: [
      { type: "fix", text: "Security: IDOR protection added globally — all branch-scoped API endpoints now reject requests where the branchId parameter doesn't match the logged-in user's JWT claim (super-users exempt)" },
      { type: "fix", text: "Security: Migration and Backup endpoints now require super-user privilege; previously any authenticated user could invoke data migration actions" },
      { type: "fix", text: "Security: SQL injection and path traversal vulnerabilities fixed in Backup Migration and Image services" },
      { type: "fix", text: "Security: Refresh tokens now stored as SHA-256 hashes in the database instead of plaintext" },
      { type: "fix", text: "Security: Frontend encryption key removed — CryptoJS AES with a hardcoded public key provided no real protection and has been replaced" },
      { type: "fix", text: "Member Master: selecting a village whose location data (Thana, Post Office, Tehsil, Patwar) is not fully configured in Village Master no longer shows '-0' in those fields" },
      { type: "fix", text: "Member Master: address fields no longer crash with a null error when village master has incomplete location linkage" },
      { type: "fix", text: "Member Master: 'Permanent Membership No' field no longer triggers a React warning about invalid FormField children" },
    ],
  },
  {
    version: "1.1.24",
    date: "2026-12-02",
    changes: [
      { type: "new", text: "Stock Voucher: Modify support added — all 7 stock voucher subtypes (Purchase, Sale, Purchase Return, Sale Return, Issue, Adjustment In, Adjustment Out) can now be edited from Voucher Search" },
      { type: "improvement", text: "Stock Account Settings: redesigned with section cards matching the Settings Master layout — cleaner separation of Required and Optional account groups" },
      { type: "improvement", text: "Stock Voucher: redesigned to match Cash Payment / Receipt Voucher style — gradient header strip, item row cards with blue row-number circles, 3-tile summary panel" },
      { type: "fix", text: "General Ledger: fixed cross-branch data contamination — prior and period entries now correctly filtered to the user's branch only" },
      { type: "fix", text: "General Ledger: status filter now covers both migrated CSAS data (EntryStatus V/A) and new data (VoucherStatus V/A) so opening balance and transactions are computed correctly" },
      { type: "fix", text: "Stock Voucher delete: stockvoucherdetail rows are now cleaned up before the parent voucher is removed, preventing orphan records" },
    ],
  },
  {
    version: "1.1.23",
    date: "2026-11-30",
    changes: [
      { type: "new", text: "Inter-Branch Cash Voucher (IB Cash): source branch can now send cash to another branch via a 3-step BranchToBranch flow — Step 1 at source (Dr IB-Ref, Cr Cash), Step 2 at HO (Dr Source-Ref, Cr Dest-Ref), Step 3 at destination (Dr user-selected General account, Cr HO-Ref)" },
      { type: "new", text: "IB Cash Step 3 completion page: destination branch operators see incoming cash vouchers and select the General account to debit, completing the transfer" },
      { type: "improvement", text: "IB Pending Vouchers (HO): now also shows IBCash Step 2 settlements alongside all other inter-branch voucher types" },
      { type: "improvement", text: "Notification bell: routes IBCash incoming items to the dedicated IB Incoming Cash page" },
      { type: "improvement", text: "Cash Voucher: added Destination Branch selector — when a destination branch is chosen the voucher automatically becomes an IB Cash Step 1 voucher; normal (non-IB) cash vouchers are unaffected" },
    ],
  },
  {
    version: "1.1.22",
    date: "2026-11-29",
    changes: [
      { type: "new", text: "Inventory Module: Stock Group, Unit, Inventory Location, and Item Master operations — manage stock groups, units of measure, storage locations, and full item master with pricing, tax group, and stock group linkage" },
      { type: "new", text: "Branch Master: auto-seeds ~240 default account heads (chart of accounts) when a new branch is created, so the new branch is immediately usable without manual account setup" },
      { type: "improvement", text: "Branch Master: GST information (GSTIN and GST Issue Date) is now optional — branches without GST registration can be created and modified without errors" },
      { type: "fix", text: "Branch Master modify: opening the edit dialog no longer crashes when GST Issue Date is not set — previously threw a JavaScript error calling .split() on null" },
      { type: "fix", text: "Branch Master: creating or modifying a branch without selecting Address Type no longer causes a database NOT NULL constraint error — defaults to 0 (none) when not selected" },
      { type: "improvement", text: "Inventory Item Master: stock group, unit, and tax group dropdowns now load independently using Promise.allSettled — a missing API endpoint no longer blanks all dropdowns" },
      { type: "improvement", text: "Inventory Item Master: all numeric input fields converted to text inputs with numeric-only keydown filter and 15-character limit to prevent browser number-input UX issues" },
    ],
  },
  {
    version: "1.1.21",
    date: "2026-11-19",
    changes: [
      { type: "new", text: "Data Migration screen (Super User): upload a SQL Server .bak backup, run a security scan, restore to SQL Server, then migrate selected tables to PostgreSQL — with configurable source and target connection strings" },
      { type: "improvement", text: "Migration connection settings panel sits above both tabs so SQL Server and PostgreSQL connections are always editable regardless of active tab" },
    ],
  },
  {
    version: "1.1.20",
    date: "2026-11-19",
    changes: [
      { type: "fix", text: "Loan Ledger: opening balance for Stand loans now correctly excludes legacy interest postings (LInterest) from the principal balance — previously showed 0 instead of the correct outstanding/credit balance" },
      { type: "fix", text: "Loan Interest Posting: principal balance now correctly accounts for older loan recovery entries with legacy 'Cr' status — previously these were missed, causing the displayed principal to be higher than actual" },
      { type: "fix", text: "Loan Ledger: loan ledger rows now correctly show older recovery entries (legacy 'Cr' status) with proper Loan Recovery description and credit column routing" },
      { type: "fix", text: "Loan Interest Posting: interest rate now correctly displays for legacy loan accounts where kist detail was never saved — rate is now fetched from the loan product slab configuration" },
    ],
  },
  {
    version: "1.1.19",
    date: "2026-11-19",
    changes: [
      { type: "fix", text: "FD Product Master: modify mode no longer falsely reports 'product name already exists' when the name is unchanged" },
      { type: "fix", text: "All ledgers now default From Date to the first (oldest) session start date instead of the current session" },
      { type: "fix", text: "Cash Book session date range now reflects the current login session" },
    ],
  },
  {
    version: "1.1.18",
    date: "2026-11-10",
    changes: [
      { type: "fix", text: "Cash Book: session date range now reflects current login session instead of the first DB session from 2018" },
    ],
  },
  {
    version: "1.1.17",
    date: "2026-11-02",
    changes: [
      { type: "new",         text: "Agent Mobile App: Flutter app for agents — login, RD kist, Saving deposit, and Loan recovery collection with offline-safe secure session storage" },
      { type: "new",         text: "Agent Login Management: Super User can create/reset/toggle agent login credentials from the web portal" },
      { type: "new",         text: "Receipt Posting — Saving/RD/Loan: single combined voucher for all selected collections in a batch (one voucher number for all accounts posted together)" },
      { type: "fix",         text: "Receipt posting results now show the display voucher number instead of the internal DB id" },
      { type: "fix",         text: "Mobile app: fixed OperationError on web (HTTP) by using SharedPreferences instead of FlutterSecureStorage on web builds" },
      { type: "fix",         text: "Mobile app: fixed 0 accounts showing on dashboard due to accountNo field name mismatch between backend and Flutter DTOs" },
    ],
  },
  {
    version: "1.1.16",
    date: "2026-10-13",
    changes: [
      { type: "new",         text: "Agent module: Agent Level Master, Agent Master (with level hierarchy, phone, address, active flag), toggle via Super User Settings" },
      { type: "new",         text: "Update Agent of Accounts: transfer accounts between agents with full from/to date history stored per account" },
      { type: "new",         text: "Agent history viewer: select any agent, view current accounts, drill into full agent history per account showing all past and present assignments" },
      { type: "new",         text: "Auto Debit: per-account mandates for RD Kist and Loan Recovery — a background service fires at a configurable branch time daily and posts vouchers automatically; mandate list with enable/disable toggle, run history, and optional saving account as debit source" },
      { type: "new",         text: "Inter-Branch vouchers extended to 7 transaction types: Loan Advancement, Loan Recovery (with full interest allocation for Stand loans), Pre-Mature FD, Pre-Mature RD, Mature FD, Mature RD, and Loan Expense — all support 2-step HOToBranch and 3-step BranchToBranch flows" },
    ],
  },
  {
    version: "1.1.15",
    date: "2026-10-06",
    changes: [
      { type: "new",         text: "Payroll module: full salary management — employee grades, salary components, creation, attendance, PF/ESIC statements, register, challan, arrear report, bonus report, salary challan, delete salary with hierarchy enforcement" },
      { type: "new",         text: "Day Book report: day-wise L/R format with account-head filtering and session date range" },
      { type: "improvement", text: "Month dropdowns in payroll screens now bounded to the current fiscal session (Apr–Mar); already-posted months hidden from salary creation" },
      { type: "improvement", text: "All numeric inputs in payroll screens converted to text with keyboard-level validation — no browser spinners, proper maxLength enforced" },
      { type: "fix",         text: "Salary delete now enforces hierarchy — must delete newer months before older ones" },
    ],
  },
  {
    version: "1.1.14",
    date: "2026-10-05",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.13",
    date: "2026-10-05",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.12",
    date: "2026-10-05",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.11",
    date: "2026-10-05",
    changes: [
      { type: "new", text: "Member Portal: new Flutter mobile/web app for members to view accounts, balances, and transaction ledgers" },
      { type: "improvement", text: "Receipt printing now generates in landscape (A5) format by default" },
    ],
  },
  {
    version: "1.1.10",
    date: "2026-10-03",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.9",
    date: "2026-10-03",
    changes: [
      { type: "new", text: "Receipt printing for FD account creation, FD renewal, and new member registration (Share Money voucher)" },
      { type: "new", text: "Cash voucher: prints one receipt per non-General Cr entry — e.g. three Saving/RD/Share Money credits produce three separate receipts" },
      { type: "new", text: "Loan recovery Stand type: receipt now shows Principal / Interest / Total breakdown instead of a single amount" },
      { type: "improvement", text: "Loan recovery receipt shows the loan account name (Cr side) instead of the cash account" },
      { type: "improvement", text: "FD Bond maturity amount font reduced for a more compact, professional layout" },
      { type: "improvement", text: "Receipt amount box condensed to a single line" },
    ],
  },
  {
    version: "1.1.8",
    date: "2026-09-28",
    changes: [
      { type: "new", text: "Receipt printing: auto-print a receipt PDF after Saving Deposit, Loan Recovery, and RD Kist when 'Print Receipt' setting is enabled" },
      { type: "new", text: "Receipt PDF shows branch name, member name with account number, amount in words, and transaction type on a single styled receipt" },
      { type: "new", text: "Settings › Printing: 'Print Receipt' toggle and 'Start Receipt No From' to control receipt numbering starting point" },
      { type: "new", text: "Sequential receipt numbering per branch — receipt number always increments from the greater of the last printed number or the configured start value" },
      { type: "improvement", text: "Receipt PDF downloaded with the actual receipt number in the filename (e.g. Receipt-42.pdf)" },
      { type: "fix", text: "Settings page 'Failed to load required data' error caused by EF Core column name mismatch for startreceiptno" },
    ],
  },
  {
    version: "1.1.7",
    date: "2026-09-28",
    changes: [
      { type: "new", text: "Receipt printing: auto-print a receipt PDF after Saving Deposit, Loan Recovery, and RD Kist when 'Print Receipt' setting is enabled" },
      { type: "new", text: "Receipt PDF shows branch name, receipt number (voucher no), member name, amount in words, and transaction type" },
      { type: "new", text: "Settings › Printing: new 'Print Receipt' toggle to enable/disable auto-receipt printing" },
    ],
  },
  {
    version: "1.1.6",
    date: "2026-09-27",
    changes: [
      { type: "fix", text: "FD MIS: voucher amount validation now correctly reads MIS amount (was always showing ₹0.00 and blocking valid entries)" },
    ],
  },
  {
    version: "1.1.5",
    date: "2026-09-27",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.1.4",
    date: "2026-09-26",
    changes: [
      { type: "new", text: "FD Bond printing: auto-download PDF bond after FD account creation and after FD renewal (when 'Print FD Bond' setting is enabled)" },
      { type: "new", text: "FD Bond Re-Print screen: search any FD account, view all FD details with status, and re-print individual bonds at any time" },
      { type: "improvement", text: "Settings page: 'FD Receipt Setting' renamed to 'Print FD Bond' with updated description" },
    ],
  },
  {
    version: "1.1.3",
    date: "2026-09-25",
    changes: [
      { type: "new", text: "Maker-checker voucher verification: vouchers saved in 'Added' status can now be verified by a different user — dedicated 'Verify Vouchers' screen shows today's unverified vouchers with maker name and amount" },
      { type: "new", text: "Verify action propagates status to all detail tables (vouchercreditdebitdetails, vouchersavingdetail, voucherrddetail, voucherfddetail, voucherbfddetail, voucherrecintdetail) atomically" },
      { type: "improvement", text: "Voucher Operations hub: Re-Print card only shown when at least one print type is enabled; Verify Vouchers card only shown when auto-verification is off" },
      { type: "new", text: "Voucher Re-Print screen added to Voucher Operations hub" },
    ],
  },
  {
    version: "1.1.2",
    date: "2026-09-24",
    changes: [
      { type: "fix", text: "Voucher number race condition: concurrent requests from two tabs/users can no longer generate duplicate voucher numbers — per-branch semaphore serialises the read-MAX → save window across all 17 service paths" },
      { type: "new", text: "Input validation: FluentValidation added for Login, Cash Voucher, Journal Voucher, Saving Voucher, and base Voucher DTOs — malformed requests are now rejected before reaching the service layer with descriptive 400 errors" },
      { type: "improvement", text: "Pagination: Saving Ledger and Day Book endpoints now accept ?page=&pageSize= query params — large datasets no longer force a full 50,000-row response; pageSize=0 (default) retains backward-compatible behaviour" },
      { type: "new", text: "Integration tests: 26 automated tests added covering validator correctness, pagination edge cases, and concurrent voucher-number uniqueness" },
    ],
  },
  {
    version: "1.1.1",
    date: "2026-09-23",
    changes: [
      { type: "fix", text: "Single Session Login: login itself was being blocked by stale cookie — auth paths now exempt from stamp check" },
      { type: "fix", text: "Single Session Login: token refresh was skipped for all /auth/ paths, causing spurious session-expired on every login" },
      { type: "improvement", text: "Single Session Login: displaced session now kicked within 15 seconds via heartbeat (was 60 s)" },
      { type: "improvement", text: "Single Session Login: settings cached per-branch (IMemoryCache) — only 1 DB query per request instead of 2" },
      { type: "fix", text: "Opening balance: setting amount to 0 in Saving/RD account modify now deletes the existing record instead of silently ignoring it" },
      { type: "improvement", text: "Voucher deletion: future-transaction hierarchy guard re-enabled — cannot delete a voucher if later vouchers exist for the same account" },
      { type: "improvement", text: "Session Expired page redesigned with clear reasons (timeout, logged in elsewhere, unauthorized access, etc.)" },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-09-23",
    changes: [
      { type: "fix", text: "Single Session Login: fixed logout loop — working date JWT now carries session stamp correctly" },
      { type: "improvement", text: "Single Session Login: now shows confirmation dialog when another session is active, instead of silently displacing it" },
    ],
  },
  {
    version: "1.0.99",
    date: "2026-09-23",
    changes: [
      { type: "fix", text: "Head Ledger (In Detail) and Head Ledger (Consolidate On Accounts) now correctly show opening balance for Bank FD accounts" },
      { type: "new", text: "Bank FD Pre-Mature: Voucher Detail grid added — operator enters all Dr/Cr entries manually, same as Mature/Renew" },
      { type: "new", text: "Single Session Login setting added in Super User Settings — prevents concurrent logins for the same user" },
      { type: "fix", text: "Bank FD status (Open/Mature/Pre-Mature) now correctly reverts when deleting a maturity or pre-maturity voucher" },
      { type: "fix", text: "Loan Interest Posting grid clears after posting instead of reloading with zero values" },
      { type: "improvement", text: "Security hardening: account lockout after 5 failed logins, JWT expiry reduced to 60 minutes, constant-time password comparison" },
    ],
  },
  {
    version: "1.0.98",
    date: "2026-09-23",
    changes: [
      { type: "fix", text: "Loan Overdue Report now renders correctly — fixed blank page caused by layout prop mismatch" },
    ],
  },
  {
    version: "1.0.97",
    date: "2026-09-23",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.96",
    date: "2026-09-23",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.95",
    date: "2026-09-23",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.94",
    date: "2026-09-23",
    changes: [
      { type: "new", text: "Loan Overdue Report: per-account outstanding principal, interest, overdue amount, OD instalments, and guarantor names" },
    ],
  },
  {
    version: "1.0.93",
    date: "2026-09-22",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.92",
    date: "2026-09-22",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.91",
    date: "2026-09-22",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.90",
    date: "2026-09-22",
    changes: [
      { type: "improvement", text: "Premature RD: Int Posting Amt is now editable so users can enter a custom interest amount before submitting" },
    ],
  },
  {
    version: "1.0.89",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Loan interest posting: penal interest now includes pre-session overdue balance (ODB) in the current-period calculation — previously only post-session kists were charged penal, ignoring the large pre-session ODB accruing since calcFromDate" },
      { type: "improvement", text: "Loan interest posting: removed manual-override exceeds-unposted validation so users can post custom interest amounts directly" },
    ],
  },
  {
    version: "1.0.88",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Loan interest posting: DWI standard interest no longer zeroes out on old loans — cumulative historical Cat 1 postings were incorrectly subtracted from current-period DWI (wInt covers only the current period so no subtraction needed)" },
    ],
  },
  {
    version: "1.0.87",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Loan interest posting: Schedule-method loans with stale kist InterestAmt (e.g. ₹10 contracted vs ₹696 actual) now correctly post the balance-based DWI amount — the fallback DWI calculation now always runs and max(schedule, DWI) is used" },
    ],
  },
  {
    version: "1.0.86",
    date: "2026-09-22",
    changes: [
      { type: "new", text: "Bank FD Renew: fully editable renew section — LTD No, Serial No, FD Date, New Principal, Interest Rate, Compounding, Maturity Date, Maturity Amount" },
      { type: "new", text: "Bank FD Mature/Renew: manual Voucher Detail entry grid replaces fixed payout/interest account selectors — any number of general accounts with Dr/Cr and balance validation against maturity amount" },
      { type: "fix", text: "Bank FD Account: interest rate decimal input no longer loses the decimal point while typing" },
      { type: "fix", text: "Bank FD Renew: voucherbfddetail RC row now stores the actual new principal (respects user override) instead of closureAmount minus TDS" },
    ],
  },
  {
    version: "1.0.85",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Balance Sheet: Bank FD opening balances now included — bankfdaccountopeningbalance was missing from the calculation (legacy SP AccTypeId=8 branch was not ported)" },
      { type: "fix", text: "Account Head search no longer crashes with 'unexpected error' — EF Core could not translate headcode.ToString() to SQL; replaced with direct numeric match" },
      { type: "fix", text: "Account Head search pagination total now reflects current branch only (was counting across all branches)" },
      { type: "fix", text: "Account Head modify: clearing the parent field now saves NULL instead of 0" },
      { type: "fix", text: "Account Head create/modify: parent dropdown now submits the 12-digit head code that the backend expects, not the row ID" },
    ],
  },
  {
    version: "1.0.84",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Fix loan interest posting for LimitWise (OD) accounts — backend now reads rates from accountlimitdetail, enabling correct day-weighted interest calculation" },
      { type: "improvement", text: "Saving Deposit & Withdrawal: after saving a voucher, focus returns to the product dropdown automatically" },
    ],
  },
  {
    version: "1.0.83",
    date: "2026-09-22",
    changes: [
      { type: "improvement", text: "Mature/Pre-Mature FD & RD: hide Interest Payable field; auto-fill Int Posting Amt as maturity minus balance; Dr Interest Expense account from product branch-wise rule" },
      { type: "improvement", text: "Temporarily disable future-transaction deletion guard to allow data corrections" },
    ],
  },
  {
    version: "1.0.82",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Balance Sheet: exclude loan opening interest (OpenInt) from headline head calculation — matches legacy SP behaviour; fixes spurious 'Interest Recoverable' balance on balance sheet" },
    ],
  },
  {
    version: "1.0.81",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Loan Ledger Report summary cards: Stand loans now show separate Total Int Dr and Total Int Cr cards; Total Advancement / Interest was showing ₹0 because IntDr was not included" },
      { type: "fix", text: "Kist schedule in Loan Recovery / Advancement now shows correct Principal and Interest breakdown — old accounts where InterestAmt was never stored are recomputed on the fly from the product formula" },
    ],
  },
  {
    version: "1.0.80",
    date: "2026-09-22",
    changes: [
      { type: "fix", text: "Loan Ledger Report now shows Interest Posting rows for Stand mode — fetches Cat3 (STDREC) entries from voucherrecintdetail since new-style Stand IP no longer writes VCDD for the loan account" },
      { type: "fix", text: "Loan Recovery voucher now credits Current Recoverable Interest account (reversing the IP Dr) instead of Interest Income account for Stand mode loans" },
      { type: "fix", text: "Loan Recovery in-screen ledger now shows Stand IP rows from Cat3 entries; balance formula corrected so Stand IP does not affect principal balance" },
      { type: "new", text: "Loan Advancement: Ledger tab implemented — shows full transaction history with Advancement Dr, Int Dr, Int Cr, Recovery Cr columns" },
    ],
  },
  {
    version: "1.0.79",
    date: "2026-09-21",
    changes: [
      { type: "fix", text: "Loan ledger now shows Interest Posting row for Stand mode after v1.0.78 — new-style IP entries (Cat3 voucherrecintdetail) are surfaced in GetInterestDetailAsync and correctly reduce running interest balance" },
    ],
  },
  {
    version: "1.0.78",
    date: "2026-09-21",
    changes: [
      { type: "fix", text: "Loan Interest Posting (Stand mode): Dr entry now goes to Current Recoverable Interest account instead of loan account; Cat 3 entry created to track outstanding recoverable interest per account" },
      { type: "fix", text: "Batch Interest Posting (Stand): single combined Dr+Cr GL entry for all accounts; per-account Cat 1/2/3 entries in interest ledger" },
      { type: "fix", text: "StdRecoverable balance now correctly reflects new Cat 3 scheme while remaining backward-compatible with existing old-style interest postings" },
      { type: "fix", text: "Last interest posting date detection updated to recognise new Stand IP entries (identified via Cat 3 VoucherId link) so calcFromDate advances correctly after posting" },
    ],
  },
  {
    version: "1.0.77",
    date: "2026-09-21",
    changes: [
      {
        type: "fix",
        text: "Mature RD: Interest Expense account now looked up directly from rdproductbranchwiserule in backend — no longer depends on frontend sending IntExpAccId, guarantees the Dr entry is always written correctly",
      },
    ],
  },
  {
    version: "1.0.76",
    date: "2026-09-21",
    changes: [
      {
        type: "fix",
        text: "Mature RD: Interest Expense account not saving — fix swapped arguments and wrong response field (Data vs data) when fetching RD branch-wise rule for IntExpAccId",
      },
    ],
  },
  {
    version: "1.0.75",
    date: "2026-09-21",
    changes: [
      {
        type: "improvement",
        text: "Mature RD: Interest DR auto-fills with maturity amount minus balance when account loads (maturityAmt > balance)",
      },
      {
        type: "improvement",
        text: "Mature RD: When Interest DR > 0, voucher now posts two Dr entries — RD account debited with principal only, Interest Expense account debited with interest amount",
      },
      {
        type: "improvement",
        text: "Mature RD: Interest Payable field removed from UI (was unused)",
      },
    ],
  },
  {
    version: "1.0.74",
    date: "2026-09-21",
    changes: [
      {
        type: "fix",
        text: "Mature FD: postMaturityAmount and intPayableAmount sent as strings to backend — now correctly converted to numbers before submit (decimal? deserialization error fixed)",
      },
      {
        type: "fix",
        text: "Mature RD: generalAmount, postMaturityAmount, and intPayableAmount sent as strings — now parsed to numbers in CreditAccountDetails and MatureRDInfo before submit",
      },
    ],
  },
  {
    version: "1.0.73",
    date: "2026-09-21",
    changes: [
      {
        type: "fix",
        text: "RD account detail not saved for opening-balance-only entries — rdaccountdetail is now always saved on create, same fix as FD (bug #2)",
      },
      {
        type: "fix",
        text: "RD modify mode: firstKistDate now defaults to account opening date when no RD detail exists (accounts affected by above bug)",
      },
      {
        type: "fix",
        text: "FD mature screen: balance now shows per-certificate fdAmount instead of total account balance across all FD details",
      },
      {
        type: "fix",
        text: "Account Head save error: parent head code (12-digit) caused Int32 overflow — backend now resolves parent by head code lookup",
      },
    ],
  },
  {
    version: "1.0.72",
    date: "2026-09-21",
    changes: [
      {
        type: "fix",
        text: "Loan interest batch grid: std interest adjusted so that std + penal = total postable exactly — eliminates 1-rupee rounding split between individually-rounded components",
      },
    ],
  },
  {
    version: "1.0.71",
    date: "2026-09-20",
    changes: [
      {
        type: "fix",
        text: "Loan interest Calculation tab: Schedule-method DWI fallback now counts calcFromDate inclusive and reduces performing balance at each kist date — fixes 1-day undercount and missing kist-reduction, matching Period Detail exactly",
      },
    ],
  },
  {
    version: "1.0.70",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan interest batch: expired-schedule accounts (all kists pre-session) no longer show standard interest — DWI fallback is skipped; only penal posts, matching the Period Detail which shows STD BAL = 0" },
      { type: "fix", text: "Loan interest batch: penal day count now uses inclusive end date (+1) to match Period Detail convention across all ComputePenal paths (per-kist, no-kist, all-pre-session, kist-first-date)" },
    ],
  },
  {
    version: "1.0.69",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan interest: penal now shows for accounts whose full kist schedule expired before session start (charged on outstanding principal from first session date)" },
      { type: "fix", text: "Loan period detail: day count now includes the end date (+1 on final period only), matching bank convention — Apr 1 to Apr 30 = 30 days" },
      { type: "fix", text: "Loan period detail: when all kist due dates precede the first session (schedule expired), STD BAL shows 0 and full principal appears in ODB" },
    ],
  },
  {
    version: "1.0.68",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan interest posting: opening balance interest (openStdInt) no longer included in Schedule method or DWI base — it is recovered via loan recovery, not IP; Calculation tab now shows only the new period interest (e.g. 777.53 for 172 days) instead of the inflated historical total" },
    ],
  },
  {
    version: "1.0.67",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan interest: Schedule method and penal calculation now exclude pre-session kist interest — amounts from before the first session are covered by the opening balance entry and no longer double-counted" },
      { type: "fix", text: "Loan period detail: now starts from the first session date instead of the loan origination date; pre-session kist principals excluded from performing balance calculation" },
      { type: "fix", text: "Loan period detail: STD BAL now reduces on the same row the kist becomes due (not the next row); overdue kist principal now shown in the Cr column as an internal STD→OVD transfer" },
    ],
  },
  {
    version: "1.0.66",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "FD interest posting: cursor now clamped to first session start date — FDs opened before the session no longer generate historical interest periods" },
    ],
  },
  {
    version: "1.0.65",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan principal balance no longer double-counts opening balance when both TotalBalance and detail rows exist" },
      { type: "fix", text: "Loan period detail: STD BAL now shows performing balance (total minus overdue kist principal); standard interest calculated on performing balance only" },
    ],
  },
  {
    version: "1.0.64",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan penal interest: overdue kist days now clamped to first session start date — pre-session kists no longer accumulate thousands of overdue days" },
    ],
  },
  {
    version: "1.0.63",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan Interest Posting: interest calculation now starts from the branch's first session date (not the account opening date) for accounts opened before the session started — opening balance and opening interest already cover the pre-session period" },
    ],
  },
  {
    version: "1.0.62",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan Recovery: Cat 1 (unposted standard) and Cat 2 (unposted penal) interest no longer included in the recoverable Int Max cap, validation, or allocation — only Cat 3 (Std. Recoverable) and Cat 4 (Overdue Recoverable) count toward recoverable interest" },
    ],
  },
  {
    version: "1.0.61",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Balance Sheet: reverted fiscal-year filter on P&L heads — net profit calculation restored to all-time cumulative as originally designed" },
    ],
  },
  {
    version: "1.0.60",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Balance Sheet: Net Profit now matches the P&L report — income/expense heads are restricted to the current fiscal year (April 1 onwards) instead of accumulating from all historical periods" },
    ],
  },
  {
    version: "1.0.59",
    date: "2026-09-20",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.58",
    date: "2026-09-20",
    changes: [
      { type: "improvement", text: "Loan Recovery Voucher: embedded ledger redesigned to match the Loan Account Ledger report style — dark header, yellow opening balance row, separate columns for Advancement (DR), Int DR, Int CR, Recovery (CR), and Balance with Dr/Cr suffix" },
    ],
  },
  {
    version: "1.0.57",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan Interest Posting: LimitWise loans now calculate interest correctly — rate was only being read from accountkistdetail which is empty for LimitWise; now falls back to accountlimitdetail.StandardInterestRate and OverdueInterestRate" },
      { type: "fix", text: "Loan Recovery Voucher ledger: opening balance no longer double-counts accountlimitdetail rows when TotalBalance is already set — same root cause as the recovery outstanding fix in v1.0.56" },
      { type: "fix", text: "Loan Recovery Voucher ledger: opening balance date no longer shows '01-January-1' (DateTime.MinValue) — now uses the account's LoanDate; shows '—' when no date is available" },
    ],
  },
  {
    version: "1.0.56",
    date: "2026-09-20",
    changes: [
      { type: "fix", text: "Loan Ledger: opening interest (OpenInt) for Stand loans now appears in the INT DR column of the opening balance row — was silently missing even when set in migration data" },
      { type: "fix", text: "Loan Ledger: total INT DR now correctly includes the opening interest in all three output paths (screen, Excel export, print)" },
      { type: "fix", text: "Loan Recovery: fixed principal double-count — loanaccountbalancedetail (bifurcation rows) were being added on top of TotalBalance, inflating the outstanding principal" },
      { type: "fix", text: "Loan Recovery: OpenInt (opening recoverable interest) was wrongly added to unposted standard interest (Cat 1) causing it to appear twice — it now correctly appears only in Cat 3 (Standard Recoverable)" },
      { type: "fix", text: "Loan Recovery: unposted interest (Cat 1 Standard Interest, Cat 2 Penal Interest) removed from Total Outstanding and allocation — only formally posted interest (Cat 3 + Cat 4) is now recoverable; run an IP voucher first to make unposted interest recoverable" },
      { type: "improvement", text: "Loan Account Master: Opening Interest, Int Type, Opening Overdue Int, Overdue Int Type, and Overdue Date fields are now hidden when the product's interest posting is set to Add in Balance — these fields are not applicable for AddInBalance loans" },
    ],
  },
  {
    version: "1.0.55",
    date: "2026-09-18",
    changes: [
      { type: "fix", text: "Loan Account Master: legacy accounts (migrated from SQL Server) now correctly show their account number in the A/C No. field — was showing internal DB id instead of the actual account number" },
      { type: "fix", text: "FD Account Master: same legacy account number fix applied — suffix now correctly restored from stored account number instead of internal id" },
      { type: "new", text: "Product deletion protection: Saving, FD, RD, and Loan products can no longer be deleted if accounts, branch-wise rules, or interest slabs reference them — a clear breakdown of where the product is in use is shown" },
      { type: "fix", text: "Login: fixed null crash in LogErrors when JWT claims are absent (e.g. during login failure) — Int32.Parse now safely handles missing claims" },
    ],
  },
  {
    version: "1.0.54",
    date: "2026-09-18",
    changes: [
      { type: "fix", text: "RD Financial Report: P&L closing voucher (Journal VType=7, SubType=39) now correctly excluded from both period Dr/Cr columns and closing balance — was being incorrectly included because the filter used the legacy SQL Server type (VType=2) instead of the new system type" },
      { type: "fix", text: "Loan Product Master: edit mode no longer crashes with 'Cannot read ratioOrPerc of null' — backend data is now merged with safe defaults so no sub-DTO is ever null" },
      { type: "fix", text: "Loan Product list: clicking Edit no longer throws 'Cannot read then of undefined' — CRUDOperations now handles void-returning modifyEntry without calling .then() on it" },
      { type: "fix", text: "Saving Product Master: loading a product in edit mode now correctly restores all fields — date was computed with wrong format and null sub-DTOs were silently spread as empty objects" },
    ],
  },
  {
    version: "1.0.53",
    date: "2026-09-13",
    changes: [
      { type: "fix", text: "Ledger pages (Saving, RD, Loan, FD, Share Money) now default to the current session's date range — previously the API returned the first-ever session's dates (e.g. 2018-2019), overriding the correct initial state" },
      { type: "fix", text: "Loan Interest Posting batch: penal interest now calculates for accounts whose overdue rate is 0 but a slab is configured — the batch was missing the slab fallback that the single-account view already had" },
      { type: "fix", text: "Loan Interest Period Detail: penal interest now accrues even when the kist schedule table is empty — falls back to KistFirstDate to determine when penal begins, matching the single-account calculation path" },
      { type: "fix", text: "Loan Interest Posting: added guard to prevent kist dates stored before the loan date from creating incorrect period checkpoints (protects against corrupted schedule data)" },
    ],
  },
  {
    version: "1.0.52",
    date: "2026-09-08",
    changes: [
      { type: "new",         text: "Loan Interest Posting: new Period Detail tab shows a full period-by-period interest history from loan date — grouped columns for Standard Interest, Overdue/Penal, and Result with color-coded row types" },
      { type: "fix",         text: "Loan Interest Posting: penal interest now correctly accrues from the kist due date — previously a kist due on the period-start checkpoint was excluded, making OVR INT always zero" },
      { type: "fix",         text: "Loan Interest Posting: Calculation tab penal row now shows the actual overdue kist principal instead of the full loan principal" },
      { type: "improvement", text: "Loan Interest Posting: batch items now carry overdue installments, overdue principal, and penal breakdown — these were missing from batch calculation and only available in the single-account view" },
      { type: "new",         text: "Audit logging system introduced — a separate audit database records create/update/delete events across the platform for tamper-proof audit trails" },
    ],
  },
  {
    version: "1.0.51",
    date: "2026-09-06",
    changes: [
      { type: "fix", text: "Loan Ledger: Stand-type loans now correctly show separate Interest Dr and Interest Cr columns — this was broken when the loan product was set up at the head office branch and viewed from a sub-branch" },
      { type: "fix", text: "Penal interest now calculates correctly for overdue loans — the system previously picked an older loan record with no overdue rate instead of the most recent one; also falls back to the product slab's penal rate if no rate was set on the individual account" },
    ],
  },
  {
    version: "1.0.50",
    date: "2026-09-06",
    changes: [
      { type: "new", text: "Super User Settings: new toggles to show or hide the Bank FD module and the Payroll / Salary module for each branch — both are hidden by default and must be explicitly turned on" },
      { type: "improvement", text: "Bank FD and Payroll screens (sidebar menu, header search, account masters, voucher operations hub) are now automatically hidden for branches where the respective module is turned off in Super User Settings" },
      { type: "improvement", text: "Toggling Bank FD or Payroll in Super User Settings now takes effect immediately across the entire app without needing to log out and back in" },
      { type: "improvement", text: "All voucher save and update confirmations now show the actual voucher number in the success message, so the operator always knows which entry was recorded" },
      { type: "improvement", text: "Loan Interest Posting: clicking the detail icon for a Stand-type loan now shows a full per-kist penal breakdown — kist number, due date, principal outstanding, days overdue, penal rate, and penal interest amount — instead of a single combined figure" },
      { type: "fix", text: "Voucher deletion is now blocked when the voucher is part of a multi-step inter-branch transaction and a later step already exists — the user must remove the later step first before deleting an earlier one" },
    ],
  },
  {
    version: "1.0.49",
    date: "2026-09-06",
    changes: [
      { type: "fix", text: "Loan Ledger: Stand-type loans now show separate Int Dr and Int Cr columns — interest is no longer lumped into the principal advancement column, and the principal balance is unaffected by interest postings" },
      { type: "fix", text: "Penal interest not calculated for account opened 02-Apr with first posting on 31-May (no overdue kists shown), and for second posting on 31-May after earlier posting on 30-Apr (kist due 02-May)" },
      { type: "improvement", text: "Loan Interest Posting: interest detail popup for Stand loans now shows a per-kist penal breakdown (kist number, due date, principal, days overdue, rate, penal interest) instead of a single summary row" },
    ],
  },
  {
    version: "1.0.48",
    date: "2026-09-03",
    changes: [
      { type: "fix", text: "Saving Interest (Monthly Minimum Balance method): minimum balance was incorrectly computed only from day 11 of the month — now correctly scans all days from day 1, and no longer skips months where activity falls in the first 10 days" },
    ],
  },
  {
    version: "1.0.47",
    date: "2026-09-03",
    changes: [
      { type: "fix", text: "Loan Ledger: interest credit (recovery) entries were missing for standard loans — only principal portion was shown; now shows full principal + interest credit" },
    ],
  },
  {
    version: "1.0.46",
    date: "2026-09-02",
    changes: [
      { type: "fix", text: "Security: super-user settings now require isSu claim — non-SU users can no longer call these endpoints directly via the API" },
      { type: "fix", text: "Security: member and account images now require authentication — previously publicly accessible without login" },
      { type: "fix", text: "Security: verbose request logging removed from production — all requests were being logged to console" },
      { type: "fix", text: "Security: JWT secret and DB credentials removed from source code; appsettings.json secrets are now empty in the repo" },
      { type: "fix", text: "Security: password strength indicator in user creation form no longer uses innerHTML — prevents potential XSS" },
      { type: "improvement", text: "AllowedHosts restricted to known domains — was previously set to wildcard (*)" },
      { type: "new", text: "Bank FD Interest Income Account auto-populates when selecting a head code in Mature, Pre-Mature, and Interest Posting screens" },
      { type: "new", text: "Bank FD Interest Income Setting screen — configure per-head-code income account mapping" },
    ],
  },
  {
    version: "1.0.45",
    date: "2026-08-31",
    changes: [
      { type: "fix", text: "Loan Ledger — loan interest posting entries now correctly show in Dr column with proper amount (were missing/showing as zero)" },
    ],
  },
  {
    version: "1.0.44",
    date: "2026-08-31",
    changes: [
      { type: "new", text: "Bank FD Interest Posting screen — calculate and post periodic interest with editable interest/TDS amounts" },
      { type: "improvement", text: "Bank FD Interest Posting added to Voucher Operations page under Bank FD section" },
      { type: "fix", text: "Settings Master — Bank FD Maturity Reminder Days field description fixed (was causing React warning)" },
    ],
  },
  {
    version: "1.0.43",
    date: "2026-08-31",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.42",
    date: "2026-08-31",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.41",
    date: "2026-08-31",
    changes: [
      { type: "fix", text: "Bank FD voucher section: live balance indicator now includes in-progress form values (pending FD amount and pending voucher amount), so the indicator stays accurate regardless of the order entries are filled in." },
      { type: "fix", text: "Bank FD Mature/Renew/Pre-Mature vouchers now correctly use VoucherType 10 (Bank FD) instead of VoucherType 3 (regular FD) — they now appear correctly in Voucher Search and Bank FD Ledger." },
      { type: "improvement", text: "Bank FD Account: multiple credit entries supported in the voucher section (table interface matching legacy system) — each credit row can target a different GL account with its own narration and amount." },
      { type: "improvement", text: "Bank FD Account: opening balance head code now correctly stores the BIGINT headcode (not the integer head ID) — fixes incorrect values written to bankfdaccountopeningbalance and bankfdaccountopeningtds tables." },
      { type: "improvement", text: "Dashboard search bar now includes 'New Bank FD Account' as a searchable screen, consistent with all other account masters." },
    ],
  },
  {
    version: "1.0.40",
    date: "2026-08-26",
    changes: [
      { type: "new", text: "Bank FD Account creation: mandatory voucher section added for non-opening entries. Select the credit account (cash/GL), amount auto-fills from FD total, with a live Dr/Cr preview. Opening balance entries skip the voucher (same rule as all other account masters)." },
      { type: "new", text: "New VoucherType 10 (Bank FD) and SubType 30 (Bank FD Deposit) introduced. Creation vouchers appear in Voucher Search and Day Book under Bank FD head — no modification allowed, only delete." },
    ],
  },
  {
    version: "1.0.39",
    date: "2026-08-26",
    changes: [
      { type: "improvement", text: "FD partial period interest posting; Saving interest from/to date with smart gap detection; RD compounding interval now drives maturity formula" },
    ],
  },
  {
    version: "1.0.38",
    date: "2026-08-26",
    changes: [
      { type: "fix", text: "Bank FD Maturity / Premature / Renewal: Interest Earned is now editable — operators can override the calculated interest before confirming. TDS and net payout recalculate automatically." },
      { type: "fix", text: "Bank FD Maturity / Premature / Renewal: deleting the voucher now reverts the FD detail back to Open status so it reappears in the Maturity, Premature, and Renewal screens." },
      { type: "fix", text: "Head Wise Day Book: Bank FD accounts now show the correct account head name (e.g. 'FDR - HP Cooperative Bank') instead of 'Unknown'. Root cause was HeadCode being stored as the integer HeadId instead of the actual BIGINT headcode." },
      { type: "new", text: "Salary / Payroll module introduced: Employee Designation master, Employee Master, Salary Component master, Employee Attendance tracking, and Monthly Salary Creation with component-wise breakdown." },
    ],
  },
  {
    version: "1.0.37",
    date: "2026-08-21",
    changes: [
      { type: "new", text: "FD Interest Posting: partial period support — posting before a full compounding interval (e.g. month 2 of a quarterly FD) now calculates interest on actual days elapsed. MIS is unchanged." },
      { type: "new", text: "Saving Interest Posting: added Voucher Date, Interest From Date (optional), and Interest To Date fields. When From Date is set, the system skips periods already posted and calculates only the remaining unpaid interest." },
      { type: "fix", text: "Saving Interest Posting: total interest now equals the sum of displayed per-month values (previously the total was the raw unrounded sum, causing a visible mismatch)." },
      { type: "fix", text: "RD Account Master: changing the compounding interval now recalculates the maturity amount using the correct formula (Monthly→F2, Half-Yearly→F4, Yearly→F5, Quarterly keeps product formula)." },
    ],
  },
  {
    version: "1.0.36",
    date: "2026-08-20",
    changes: [
      { type: "fix", text: "FD Mature, FD Renew, FD Pre-Mature, RD Mature, RD Pre-Mature: replaced dummy loan data with real Loan Product → Loan Account selection. Balance card shows Outstanding and Principal; Stand loans show an Interest Amount field; Add-in-Balance loans show only the total Amount." },
      { type: "improvement", text: "Loan recovery from FD/RD maturity now writes voucherrecintdetail entries for Stand loan interest, and sets IntCr on the voucher credit entry — consistent with regular loan recovery." },
      { type: "fix", text: "Removed stray debug alert(JSON.stringify(...)) from RD Mature screen." },
    ],
  },
  {
    version: "1.0.35",
    date: "2026-08-20",
    changes: [
      { type: "new", text: "Bank FD Ledger: complete overhaul — native account and certificate dropdowns, date range placed first, accounts filtered by FD date range and re-fetched when dates change." },
      { type: "fix", text: "Bank FD Account Form: FD Date and Opening Date pickers now correctly enforce the working date as the maximum (format bug prevented the max constraint from applying)." },
      { type: "fix", text: "Bank FD Ledger: fixed account list not binding — was filtering by wrong AccTypeId (7 instead of 8) and unsafe nullable bool check." },
    ],
  },
  {
    version: "1.0.34",
    date: "2026-08-19",
    changes: [
      { type: "fix", text: "FD Ledger: fixed opening balance calculation for accounts with multiple FD details — now correctly isolates each detail's historical movements instead of summing all details combined." },
      { type: "fix", text: "FD Interest Posting: interest amounts in the main grid (display, editable default, and tfoot total) now round to whole numbers, consistent with the popup breakdown." },
      { type: "fix", text: "FD Mature/Pre-Mature: Interest Payable field now pre-fills as a whole number (no paisa)." },
      { type: "fix", text: "RD Mature/Pre-Mature: maturity amount and pre-maturity settlement displayed as whole numbers." },
      { type: "fix", text: "Close Saving Account: accrued interest pre-fills as a whole number." },
      { type: "fix", text: "Loan Recovery: kist interest and FD/RD pledge interest columns now display as whole numbers." },
    ],
  },
  {
    version: "1.0.33",
    date: "2026-08-19",
    changes: [
      { type: "new", text: "Bank FD Ledger: new report screen showing a complete statement for a Bank Fixed Deposit account. Search accounts by name or number, filter by FD certificate and date range, and view opening balance, all transactions with operation type, running balance, and closing balance. Supports Print, PDF, and Excel export." },
    ],
  },
  {
    version: "1.0.32",
    date: "2026-08-19",
    changes: [
      { type: "fix", text: "Saving, FD, and RD Interest Posting: fixed a critical bug where each account in a batch posting received its own separate voucher. All accounts in a single posting run now share one voucher — one combined debit to the interest expense account and one credit per member account." },
    ],
  },
  {
    version: "1.0.31",
    date: "2026-08-19",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.30",
    date: "2026-08-19",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.29",
    date: "2026-08-19",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.28",
    date: "2026-08-18",
    changes: [
      { type: "new", text: "Bank FD Mature/Renew: new screen to close a matured Bank Fixed Deposit. Shows only genuinely matured certificates. Supports TDS deduction (only when a TDS account is linked to the FD's account head). Includes a Renew toggle to roll over into a new FD." },
      { type: "new", text: "Bank FD Pre-Mature: new screen to close a Bank FD before its maturity date. Applies a configurable penalty rate to derive the effective interest rate. Calculates pre-mature payout and optionally deducts TDS." },
    ],
  },
  {
    version: "1.0.27",
    date: "2026-08-18",
    changes: [
      { type: "fix", text: "Vouchers: accounts opened after the voucher date no longer appear in account dropdowns — e.g. an account opened April 5 will not show up in a voucher dated April 2." },
      { type: "fix", text: "Vouchers: products whose effective date is after the voucher date are now filtered out. When you change the voucher date, the product list refreshes automatically." },
    ],
  },
  {
    version: "1.0.26",
    date: "2026-08-18",
    changes: [
      { type: "fix", text: "Saving Interest Posting: fixed a bug where all accounts always showed 1% interest rate regardless of the configured slab. Slab wise products now correctly look up the rate from the interest slab table." },
      { type: "new", text: "Saving Interest Posting: Fixed Rate products now prompt the user to enter the rate before calculating — the entered rate is applied uniformly to all accounts." },
      { type: "improvement", text: "Saving Product Master: rate method options simplified to 'Fixed Rate' and 'Slab wise/Change Rate' — the redundant 'Changed Rate' option has been removed." },
    ],
  },
  {
    version: "1.0.25",
    date: "2026-08-18",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.24",
    date: "2026-08-18",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.23",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "Loan Interest Posting now rounds posted interest amounts to whole numbers (no paisa); display values in the batch screen also show whole numbers" },
    ],
  },
  {
    version: "1.0.22",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "FD, RD, and Saving interest posting now rounds the posted interest amount to the nearest whole number (no paisa)" },
    ],
  },
  {
    version: "1.0.21",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "Loan Recovery (Stand): Interest (Intt) field is now editable so the operator can specify the exact interest portion" },
      { type: "fix", text: "Loan Recovery (Stand): Interest Recovered now appears as a separate Cr entry in the Day Book under the Interest Income account" },
      { type: "fix", text: "Loan Recovery: Interest amounts now display as whole numbers (no decimals)" },
    ],
  },
  {
    version: "1.0.20",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "MIS Interest Posting now posts the fixed monthly amount (e.g. ₹525 every month) instead of a day-count-based variable amount" },
    ],
  },
  {
    version: "1.0.19",
    date: "2026-08-13",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.18",
    date: "2026-08-13",
    changes: [
      { type: "new", text: "FD Ledger: added 'Interest Posted' column — interest posting entries now appear in a separate highlighted column instead of the Deposits (Cr) column, with a dedicated total and summary card." },
      { type: "new", text: "RD Ledger: added 'Interest Posted' column — same treatment as FD Ledger. Both ledgers now show 8 columns: S.No, Date, Voucher No., Particulars, Withdrawals (Dr), Deposits (Cr), Interest Posted, Balance." },
    ],
  },
  {
    version: "1.0.17",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "FD Mature / Renew / Pre-Mature: the Interest Paid debit entry (maturity amount minus principal) is now correctly generated in the voucher and Day Book. Previously only the principal was debited while the full maturity amount was credited, leaving the voucher unbalanced." },
    ],
  },
  {
    version: "1.0.16",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "Saving Interest Posting: when an account has no prior interest posting and its opening date is before the branch's first session start date, interest is now calculated from the first session start date rather than the account opening date." },
      { type: "fix", text: "FD Mature / Renew / Pre-Mature: the Interest Paid debit entry is now correctly included in the voucher, making it balance. Previously only the principal was debited from the FD account while the full maturity amount (principal + interest) was credited to the payout account." },
    ],
  },
  {
    version: "1.0.15",
    date: "2026-08-13",
    changes: [
      { type: "fix", text: "Saving Interest Posting: when an account has no prior interest posting and its opening date is before the branch's first session start date, interest is now calculated from the first session start date rather than the account opening date." },
      { type: "fix", text: "FD Mature / Renew / Pre-Mature: the Interest Paid debit entry (₹maturity - ₹principal) is now correctly included in the voucher. Previously the voucher was unbalanced — only the principal was debited from the FD account while the full maturity amount was credited to the payout account." },
    ],
  },
  {
    version: "1.0.14",
    date: "2026-08-12",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.13",
    date: "2026-08-12",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.12",
    date: "2026-08-12",
    changes: [
      { type: "improvement", text: "Close Saving Account ledger view, RD Financial Report format selector (standard vs with-opening-closing), session fromDate fix in all 23 reports, FD Renew delete fix, CloseAccount voucher sub-type" },
    ],
  },
  {
    version: "1.0.11",
    date: "2026-08-12",
    changes: [
      { type: "new",         text: "Close Saving Account: account ledger is now displayed immediately after selecting an account so you can verify all transactions before closure." },
      { type: "new",         text: "RD Financial Report: new 'With Opening & Closing Balance' format — shows derived opening balance and running closing balance per row alongside period Dr/Cr. Format selector dropdown added to filter bar; print/PDF use landscape for the wider layout." },
      { type: "fix",         text: "All reports now correctly pre-fill the From Date to the session start (April 1 of the fiscal year) instead of showing blank." },
      { type: "fix",         text: "RD Financial Report: rows now appear in account-head code order, matching the legacy stored-procedure output." },
      { type: "fix",         text: "FD Renew voucher deletion: now correctly removes the new detail row and reverts the original to Open status, instead of the previous approach that could resurrect wrong entries." },
      { type: "improvement", text: "Close Saving Account: combined closing voucher now uses a dedicated CloseAccount sub-type (29); interest expense account is validated before the transaction begins." },
    ],
  },
  {
    version: "1.0.10",
    date: "2026-08-10",
    changes: [
      { type: "fix",         text: "FD Maturity/Renewal/Pre-Maturity: interest amount now debits the Interest Paid account separately instead of being rolled into the FD account debit. Entries now correctly reflect Dr FD Account (principal) + Dr Interest Paid Account (interest) = Cr payout account (total)." },
      { type: "new",         text: "RD Financial Report added under Financial Reports — shows period Dr/Cr movements and closing balances per account head, with print, PDF, and Excel export." },
      { type: "improvement", text: "RD Branch-Wise Rule: formula captions now include a brief description of the interest method (e.g. 'CI Quarterly, Annuity-Due') for easier selection." },
    ],
  },
  {
    version: "1.0.9",
    date: "2026-08-09",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.8",
    date: "2026-08-09",
    changes: [
      { type: "improvement", text: "Account Masters (Saving, FD, RD, Loan): tabs now unlock step-by-step — each tab must pass validation before the next one becomes available. Edit mode still unlocks all tabs freely." },
      { type: "fix",         text: "Nominee validation now correctly checks name and relation for every nominee row, not just whether at least one row exists." },
      { type: "improvement", text: "Account Head Master: selecting a parent head auto-suggests the next available child head code based on the 4-segment (3 digits each) structure. The suggestion is editable." },
      { type: "fix",         text: "FD Interest Posting: the Credit entry now correctly posts to the customer's FD account instead of the Interest Payable GL account." },
      { type: "fix",         text: "Loan Interest Posting: Add-In-Balance loans now display the correct interest amount using the proper Balance / Min-Balance / Schedule method." },
    ],
  },
  {
    version: "1.0.7",
    date: "2026-08-05",
    changes: [
      { type: "new",         text: "Loan Recovery vouchers can now be edited — open any recovery voucher from Voucher Search and modify it directly." },
      { type: "improvement", text: "All voucher save and update messages now consistently show the voucher number, so you always know which entry was created." },
      { type: "improvement", text: "RD Account Master: the opening date field is now correctly labelled 'Account Opening Date', and the First Kist Date automatically adjusts whenever you change the opening date." },
      { type: "improvement", text: "RD Account Master: the Payment Date picker now prevents selecting a date before the Maturity Date, avoiding data errors." },
      { type: "improvement", text: "Cash Book: when viewing multiple days at once, each day now shows a clear 'Total for [date]' summary row so daily receipts and payments are easy to spot." },
    ],
  },
  {
    version: "1.0.6",
    date: "2026-08-05",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.5",
    date: "2026-08-04",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.4",
    date: "2026-08-04",
    changes: [
      { type: "improvement", text: "Minor updates and bug fixes" },
    ],
  },
  {
    version: "1.0.3",
    date: "2026-08-04",
    changes: [
      { type: "new",         text: "Loan Recovery: new Ledger tab shows the full transaction history of the loan account" },
      { type: "new",         text: "Loan Advancement: account information panel now shows the current principal balance" },
      { type: "new",         text: "Loan Interest Posting: all accounts are now shown with a reason when no interest is postable — making it easier to spot missing disbursements or wrong product setup" },
      { type: "new",         text: "RD Account Master: interest rate field is now editable — changing it recalculates the maturity amount instantly" },
      { type: "improvement", text: "RD Account Master: first kist date now defaults to the account opening date" },
      { type: "improvement", text: "FD Interest Slab: slab name uniqueness is now enforced per-product, so different products can share slab names" },
      { type: "fix",         text: "Transfer voucher was showing insufficient balance even when the account had enough funds — fixed by including opening balance in the check" },
      { type: "fix",         text: "Bank FD: Account Head field added to the account form" },
      { type: "fix",         text: "RD Slab: Daily kist option now available in the compounding interval dropdown" },
      { type: "fix",         text: "Loan Master: guarantors and witnesses can no longer be added as their own guarantor/witness" },
    ],
  },
  {
    version: "1.0.2",
    date: "2026-08-03",
    changes: [
      { type: "improvement", text: "Nominee age now recalculated from DOB when loading in edit mode" },
    ],
  },
  {
    version: "1.0.1",
    date: "2026-08-01",
    changes: [
      { type: "new",         text: "Members with existing account entries or transactions are now protected from accidental deletion" },
      { type: "new",         text: "Membership type (Nominal / Permanent) is locked in edit mode once the member has any transactions — prevents accidental changes" },
      { type: "new",         text: "Masters like Caste, Zone, Village, etc. are now protected from deletion when referenced in member or account records — the app shows which screens are using the record" },
      { type: "improvement", text: "Search in all master screens now filters results live as you type — no need to press Enter" },
      { type: "improvement", text: "Voucher Operations is now a direct link in the sidebar menu" },
      { type: "improvement", text: "Dashboard now loads significantly faster" },
      { type: "fix",         text: "Account Head Type screen was not loading correctly for some users — resolved" },
    ],
  },
];
