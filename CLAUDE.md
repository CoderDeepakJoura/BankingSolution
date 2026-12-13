# BankingPlatform — CLAUDE.md

Codebase documentation for AI-assisted development. Keep this file updated as the project evolves.

---

## Project Structure

```
BankingPlatform/
├── client/                          # React + TypeScript frontend (Vite)
├── backend/
│   ├── BankingPlatform.API/         # ASP.NET Core 8 Web API
│   ├── BankingPlatform.Infrastructure/  # EF Core, DbContext, Models, Migrations
│   └── BankingPlatform.Common/      # Shared enums and classes
└── scripts/
    └── Scripts.sql                  # Authoritative PostgreSQL schema (idempotent, safe to re-run)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Redux Toolkit, react-select, SweetAlert2 |
| Backend | ASP.NET Core 8, EF Core (PostgreSQL / Npgsql) |
| Database | PostgreSQL |
| Auth | JWT Bearer tokens + refresh tokens |

---

## Key Conventions

### Backend
- All controllers use `[Authorize]` unless explicitly public
- All controllers use `[Route("api/[controller]")]` — never bare `[Route("[controller]")]`
- All controllers inject `ILogger<T>` and `CommonFunctions` for error logging; every catch block calls `_logger.LogError` + `await _commonFunctions.LogErrors`
- Services are registered in `Program.cs`; no service locator pattern
- DateTime stored as `DateTimeKind.Unspecified` in DB (no UTC offset)
- Composite PKs are the norm: `(id, branchid)` on almost every table
- `async` methods must not use `ref` parameters — return updated values instead
- Balance formula for member accounts: `SUM(Cr) - SUM(Dr)` from `vouchercreditdebitdetails` where status `"V"` or `"A"`, plus opening balance where applicable

### Frontend
- All screens use `w-full` — never `max-w-*` centered containers
- Every screen needs an outer gradient background wrapper + styled gradient header bar with back button + icon; never just a bare `<h2>`
- DatePicker component accepts `min`/`max` props in `YYYY-MM-DD` format
- Redux `user` slice holds: `branchid`, `branchCode`, `workingdate`, `sessionFromDate`, `sessionToDate`, `sessionId`, `isSu`, `branchGstNo`, `branchStateId`, `lastSeenVersion`
- `canEnterOpeningBalance(user, date)` — utility to check if opening balance entry is allowed (first session logic)
- `isOpeningEntry` flag controls opening balance UI visibility throughout the app
- react-select `control` style must always include `cursor: "pointer"` — react-select renders divs, not native selects, so the pointer cursor must be set explicitly
- `user.workingdate` is stored as a long-form string like `"29-September-2025"` — use `commonservice.parseWorkingDate(user.workingdate)` to get `YYYY-MM-DD`; do NOT use `.slice(0, 10)` or `splitDate()` on it
- `user.sessionInfo` is `"2025-2026"` — use `getSessionFromDate(user.sessionInfo, fallback)` from `client/src/utils/sessionUtils.ts` to derive `"2025-04-01"` (April 1 = Indian fiscal year start); do NOT use `user.sessionFromDate` which can be DateTime.MinValue or empty

### Route Registry — CRITICAL
- **`client/src/routes/routeRegistry.tsx`** is the single source of truth for ALL app routes and the header search
- Adding a new screen = add ONE entry to `ROUTES` array in `routeRegistry.tsx` with `path`, `element`, `label`, and `category`
- `App.tsx` maps over `ROUTES` automatically — do NOT add `<Route>` manually in `App.tsx`
- `SEARCHABLE_SCREENS` is derived automatically from entries that have both `label` and `category`
- Header search (`HeaderLandingPage.tsx`) imports `SEARCHABLE_SCREENS` — no manual `ALL_SCREENS` array exists anymore
- Routes without `label`/`category` (param routes, detail/info pages) are registered in router but hidden from search

### Voucher Success Messages
- All backend controllers return the same format: `"Voucher saved successfully with voucher no. {N}"` / `"Voucher updated successfully with voucher no. {N}"`
- All frontend screens use `res.message` (primary) with a generic fallback — never hardcode voucher-type-specific text
- Do NOT use `res.data?.voucherNo` patterns; embed the number in the backend `Message` field instead

### Scripts.sql
- Every new column must appear in BOTH the `CREATE TABLE` block AND the incremental `ALTER TABLE ADD COLUMN IF NOT EXISTS` section at the bottom
- New FK constraints go in the incremental section using `DO $$ BEGIN IF NOT EXISTS ... END $$` pattern (idempotent)

---

## Account Types (Enums.AccountTypes)

| Value | Type |
|---|---|
| 2 | Saving |
| 3 | General |
| 4 | ShareMoney |
| 5 | RD |
| 6 | FD |

---

## Voucher Types / Sub-Types

Defined in `Enums.VoucherType` and `Enums.VoucherSubType`.

| VoucherType | Name |
|---|---|
| 1 | Member |
| 2 | Saving |
| 3 | Fixed Deposit |
| 4 | Recurring Deposit |
| 5 | Loan |
| 6 | Cash |
| 7 | Journal |
| 9 | Inter Branch |

| SubType | Name |
|---|---|
| 1 | Share Money |
| 2 | Deposit |
| 3 | Withdrawal |
| 4 | Interest Posting |
| 5 | Mature |
| 6 | Renew |
| 7 | Pre-Mature |
| 8 | Kist |
| 9 | Loan Advancement |
| 10 | Loan Recovery |
| 11 | Payment/Receipt |
| 12 | Transfer |
| 13 | OD Reserve Posting |
| 14 | Loan Expense |
| 15 | MIS Interest Posting |
| 16 | RD Multiple Kist |
| 19 | IB Saving Dep — HO Step 1 (HOToBranch source) |
| 20 | IB Saving Dep — Branch Credit (HO→Br, dest branch final) |
| 21 | IB Saving Dep — Source Branch Step 1 (BranchToBranch source) |
| 22 | IB Saving Dep — HO Settlement (BranchToBranch HO step) |
| 23 | IB Saving Dep — Dest Branch Credit (BranchToBranch final) |
| 24 | IB Saving Wdl — HO Step 1 (HOToBranch source, Dr IB-Ref Cr Cash) |
| 25 | IB Saving Wdl — Dest Branch Debit (HO→Br, dest branch final, Dr Customer Cr HO-Ref) |
| 26 | IB Saving Wdl — Source Branch Step 1 (BranchToBranch, Dr HO-Ref Cr Cash) |
| 27 | IB Saving Wdl — HO Settlement (BranchToBranch, Dr Dest-Ref Cr Source-Ref) |
| 28 | IB Saving Wdl — Dest Branch Debit (BranchToBranch final, Dr Customer Cr HO-Ref) |
| 29 | Close Account — single combined closure voucher (Saving, RD, FD etc.) |
| 30 | Bank FD Deposit — account creation deposit voucher |
| 31 | IB Loan Adv — HO Step 1 (HOToBranch, Dr=IB-Ref, Cr=Cash) |
| 32 | IB Loan Adv — Dest Branch Step 3 (HOToBranch, Dr=LoanAcc, Cr=HO-Ref) |
| 33 | IB Loan Adv — Source Branch Step 1 (BranchToBranch, Dr=IB-Ref, Cr=Cash) |
| 34 | IB Loan Adv — HO Settlement Step 2 (BranchToBranch, Dr=Dest-Ref, Cr=Source-Ref) |
| 35 | IB Loan Adv — Dest Branch Step 3 (BranchToBranch, Dr=LoanAcc, Cr=HO-Ref) |
| 36 | IB Loan Exp — HO Step 1 (HOToBranch, Dr=IB-Ref, Cr=CrAcc) |
| 37 | IB Loan Exp — Dest Branch Step 3 (HOToBranch, Dr=LoanAcc, Cr=HO-Ref) |
| 38 | IB Loan Exp — Source Branch Step 1 (BranchToBranch, Dr=IB-Ref, Cr=CrAcc) |
| 39 | IB Loan Exp — HO Settlement Step 2 |
| 40 | IB Loan Exp — Dest Branch Step 3 (BranchToBranch) |
| 41 | IB Pre-Mature — HO Step 1 (HOToBranch, Dr=FD/RD Acc, Cr=IB-Ref) |
| 42 | IB Pre-Mature — Dest Branch Step 3 (HOToBranch, Dr=HO-Ref, Cr=Customer Saving) |
| 43 | IB Pre-Mature — Source Branch Step 1 (BranchToBranch) |
| 44 | IB Pre-Mature — HO Settlement Step 2 |
| 45 | IB Pre-Mature — Dest Branch Step 3 (BranchToBranch) |
| 46 | IB Mature — HO Step 1 (HOToBranch, Dr=FD/RD Acc, Cr=IB-Ref) |
| 47 | IB Mature — Dest Branch Step 3 (HOToBranch, Dr=HO-Ref, Cr=Customer Saving) |
| 48 | IB Mature — Source Branch Step 1 (BranchToBranch) |
| 49 | IB Mature — HO Settlement Step 2 |
| 50 | IB Mature — Dest Branch Step 3 (BranchToBranch) |
| 51 | IB RD Kist — HO Step 1 (HOToBranch, Dr=Cash, Cr=IB-Ref) |
| 52 | IB RD Kist — Dest Branch Step 3 (HOToBranch, Dr=HO-Ref, Cr=RD Acc + voucherrddetail) |
| 53 | IB RD Kist — Source Branch Step 1 (BranchToBranch) |
| 54 | IB RD Kist — HO Settlement Step 2 |
| 55 | IB RD Kist — Dest Branch Step 3 (BranchToBranch) |
| 56 | IB Loan Rec — HO Step 1 (HOToBranch, Dr=Cash/Saving multi, Cr=IB-Ref) |
| 57 | IB Loan Rec — Dest Branch Step 3 (HOToBranch, Dr=HO-Ref, Cr=LoanAcc + interest) |
| 58 | IB Loan Rec — Source Branch Step 1 (BranchToBranch) |
| 59 | IB Loan Rec — HO Settlement Step 2 |
| 60 | IB Loan Rec — Dest Branch Step 3 (BranchToBranch) |

---

## Inter-Branch (IB) Voucher System

### Overview
Enables transactions across branches for 7 voucher types: Saving Deposit, Saving Withdrawal, Loan Advancement, Loan Recovery, Loan Expense, Pre-Mature FD/RD, Mature FD/RD, RD Kist. Two flow types:

| FlowType | Steps | Description |
|---|---|---|
| `HOToBranch` | 2 steps | HO initiates (Step 1) → Dest branch approves (Step 3) |
| `BranchToBranch` | 3 steps | Source branch initiates (Step 1) → HO settles (Step 2) → Dest branch approves (Step 3) |

### Database Table: `interbranchvoucher`
Key columns:
- `flowtype` — `"HOToBranch"` or `"BranchToBranch"`
- `status` — `"Pending"` → `"HOConfirmed"` / `"BranchCompleted"` → `"Completed"`
- `frombrid`, `destbrid` — source and destination branch IDs
- `step1voucherid`, `step2voucherid`, `step3voucherid` — voucher IDs for each step
- `step2brid`, `step3brid` — branch IDs that performed each step
- `step2draccid/craccid`, `step3draccid/craccid` — account IDs used in each step
- `step2draccname/craccname`, `step3draccname/craccname` — pre-resolved account names

### Reference Accounts: `otherbranchaccounts`
Table `{brid, otherbrid, accid}` — defines which account a branch uses to represent another branch.
- Used by HO branch to look up which GL account maps to the source/dest branch pair
- Query: `WHERE brid = <hoBranchId> AND otherbrid = <targetBranchId>`

### Status State Machine
```
"Pending"
   ├─→ (Step 2 done)  "HOConfirmed"
   └─→ (Step 3 done first, BranchToBranch) "BranchCompleted"

"HOConfirmed"
   └─→ (Step 3 done) "Completed"

"BranchCompleted"
   └─→ (Step 2 done) "Completed"
```
**Rule**: `"Completed"` only when BOTH Step 2 AND Step 3 are done.

### VoucherSubTypes by Step

**Deposit (VoucherType = "IBSavingDeposit")**

| FlowType | Step | SubType | Who acts | Dr → Cr |
|---|---|---|---|---|
| HOToBranch | Step 1 | 19 | HO branch | Cash → Dest-Ref |
| HOToBranch | Step 3 | 20 | Dest branch | HO-Ref → Customer |
| BranchToBranch | Step 1 | 21 | Source branch | Cash → HO-Ref |
| BranchToBranch | Step 2 | 22 | HO branch | Source-Ref → Dest-Ref |
| BranchToBranch | Step 3 | 23 | Dest branch | HO-Ref → Customer |

**Withdrawal (VoucherType = "IBSavingWithdrawal") — all Dr/Cr reversed vs deposit**

| FlowType | Step | SubType | Who acts | Dr → Cr |
|---|---|---|---|---|
| HOToBranch | Step 1 | 24 | HO branch | Dest-Ref → Cash |
| HOToBranch | Step 3 | 25 | Dest branch | Customer → HO-Ref |
| BranchToBranch | Step 1 | 26 | Source branch | HO-Ref → Cash |
| BranchToBranch | Step 2 | 27 | HO branch | Dest-Ref → Source-Ref |
| BranchToBranch | Step 3 | 28 | Dest branch | Customer → HO-Ref |

### IB VoucherType strings (stored in `interbranchvoucher.vouchertype`)

| VoucherType string | Transaction | Service file |
|---|---|---|
| `"IBSavingDeposit"` | Saving Deposit | `IBSavingDepositService.cs` |
| `"IBSavingWithdrawal"` | Saving Withdrawal | `IBSavingDepositService.cs` |
| `"IBLoanAdvancement"` | Loan Advancement | `IBLoanAdvancementService.cs` |
| `"IBLoanExpense"` | Loan Expense | `IBLoanExpenseService.cs` |
| `"IBPreMature"` | Pre-Mature FD/RD | `IBPreMatureService.cs` |
| `"IBMature"` | Mature FD/RD | `IBMatureService.cs` |
| `"IBRDKist"` | RD Kist | `IBRDKistService.cs` |
| `"IBLoanRecovery"` | Loan Recovery | `IBLoanRecoveryService.cs` |

### Service: `IBSavingDepositService.cs`
Key methods:
- `GetIncomingForBranchAsync(brId)` — returns vouchers for dest branch to approve (Step 3). Does NOT wait for Step 2; shows vouchers from the moment Step 1 exists. Falls back to `otherbranchaccounts` lookup for HO branch ref account when Step 2 hasn't happened yet.
- `GetPendingForHOAsync(brId)` — returns vouchers where this branch is the HO intermediary. Filters using `otherbranchaccounts`: only shows vouchers where BOTH `FromBrId` AND `DestBrId` are in the branch's mapped `otherbrid` set. Pre-resolves Step2 Dr/Cr names adjusted for withdrawal vs deposit orientation.
- `WriteFinalVoucherAsync(dto)` — creates deposit Step 3 voucher (Dr=HO-Ref, Cr=Customer). Sets status to `"BranchCompleted"` if BranchToBranch and Step 2 not yet done; else `"Completed"`. Writes `vouchersavingdetail` with operation `"SD"`.
- `WriteWithdrawalFinalVoucherAsync(dto)` — creates withdrawal final-step voucher (Dr=Customer, Cr=HO-Ref). Same status logic. Writes `vouchersavingdetail` with operation `"SW"`.
- `CreateWithdrawalStep1Async(dto)` — creates withdrawal Step 1 (Dr=IB-Ref, Cr=Cash). Validates DrAccId is in `otherbranchaccounts`. VoucherType = `"IBSavingWithdrawal"`.
- `CreateBranchToHOSettlementAsync(dto)` — deposit Step 2. Sets status to `"Completed"` if Step 3 already done; else `"HOConfirmed"`.
- `CreateWithdrawalHOSettlementAsync(dto)` — withdrawal Step 2 (Dr=Dest-Ref, Cr=Source-Ref — reversed from deposit).
- `GetNotificationsAsync(brId)` — returns `IBNotificationDTO` with:
  - `incoming`: vouchers where `DestBrId = brId`, `Step3VoucherId = null`, `Status != "Completed"`
  - `pendingHO`: vouchers where BOTH `FromBrId` AND `DestBrId` are in `hoMappedBrIds` (otherbranchaccounts for this branch), and `Step2VoucherId = null`, `Status != "Completed"`

### Narration (Step 2)
Auto-filled default: `"HO settlement for IB deposit of ₹{amount} from {fromBrCode}-{fromBrName} to {destBrCode}-{destBrName} for A/C {destAccNo} ({destAccName})"`
User can edit before confirming. Passed as `dto.Narration` override.

### Frontend Pages
- `IBPendingVouchers.tsx` — HO branch approves Step 2 for ALL IB voucher types. Shows pre-resolved Dr/Cr account names. Has editable narration textarea with auto-fill. Dispatches to the correct `confirmXxxStep2` API method based on `voucherType`.
- `IBIncomingVouchers.tsx` — Dest branch approves Step 3 for Saving Deposit/Withdrawal, Loan Advancement, Loan Expense, Pre-Mature, Mature, RD Kist. Handles type-specific labels, button text, Dr/Cr annotations based on `voucherType`.
- `IBIncomingLoanRecovery.tsx` — Dedicated dest branch page for IB Loan Recovery Step 3. Shows loan outstanding balance, interest breakdown (Cat 3/Cat 4 for Stand loans) with editable `intAmount`, and interest posting ledger. Calls `completeLoanRecoveryStep3`.
- `IBLoanAdvancement.tsx` — Dedicated dest branch page for IB Loan Advancement Step 3.
- `IBLoanExpense.tsx` — Dedicated dest branch page for IB Loan Expense Step 3.
- `savingwithdrawal.tsx` — IB mode: "Destination Branch" selector routes submit to `createSavingWithdrawalStep1`.
- `loanadvancement.tsx` — IB mode: "Destination Branch" selector routes submit to `createLoanAdvancementStep1`.
- `loanrecovery.tsx` — IB mode: "Destination Branch" selector, multiple Dr entries allowed, routes submit to `createLoanRecoveryStep1`. `destBrId > 0` gates IB path.
- `loanexpense.tsx` — IB mode: "Destination Branch" selector routes submit to `createLoanExpenseStep1`.
- `rdkist.tsx` — IB mode: "Destination Branch" selector routes submit to `createRDKistStep1`.
- `mature-fd.tsx`, `mature-rd.tsx` — IB mode: "Destination Branch" selector, payout goes to destination branch saving account.
- `pre-mature.tsx`, `premature-rd.tsx` — IB mode: same pattern as mature.
- Status badge colors: `"Pending"` → yellow, `"HOConfirmed"` → blue, `"BranchCompleted"` → violet, `"Completed"` → green
- Notification bell routes `IBLoanRecovery` incoming items to `/ib-incoming-loan-recovery`; all other types to `/ib-incoming-vouchers`

### IB Voucher Deletion Protection (`VoucherOperationsService.DeleteVoucherAsync`)
- **Delete Step 1**: blocked if Step 2 OR Step 3 exists. User must delete later steps first.
- **Delete Step 2**: allowed. After deletion, nulls all Step2 fields on IB record. Status reverts:
  - If Step 3 exists → `"BranchCompleted"`
  - If Step 3 doesn't exist → `"Pending"`
- **Delete Step 3**: allowed. After deletion, nulls all Step3 fields on IB record. Status reverts:
  - If Step 2 exists → `"HOConfirmed"`
  - If Step 2 doesn't exist → `"Pending"`

### Notification Bell (`HeaderLandingPage.tsx`)
- `NotificationBell` component fetches `/IBVoucher/notifications/{brId}` on mount and every 60s
- Uses `createPortal` for the dropdown to avoid overflow clipping
- Two refs: `bellRef` (button) + `dropdownRef` (portal div) — both checked in mousedown outside-click handler to prevent race condition
- Navigates to `/ib-incoming-loan-recovery` for `IBLoanRecovery` incoming items, `/ib-incoming-vouchers` for all others, `/ib-pending-vouchers` for pendingHO
- Red badge shows total count

---

## Voucher Search / Voucher Operations

### `VoucherSearch.tsx`
- Date field is disabled — always shows current working date
- Vouchers can only be searched/deleted for the current working date
- **Error surfacing**: catch block uses `err instanceof Error ? err.message : "An unexpected error occurred."` — backend's 400 message (e.g. IB deletion protection) is shown directly in SweetAlert

### Modify Blocked Reasons (`voucherOperationsApi.ts`)
`MODIFY_BLOCKED_REASON` map keyed by `"{voucherType}-{voucherSubType}"` provides specific explanations when a voucher can't be modified. Falls back to generic message using `voucherTypeName — voucherSubTypeName` if key not in map.

`EDIT_ROUTE_MAP` keyed by `"{voucherType}-{voucherSubType}"` maps modifiable vouchers to their edit screen. Currently modifiable: Saving Deposit (`2-2`), Saving Withdrawal (`2-3`), RD Kist (`4-8`), RD Multiple Kist (`4-16`), Loan Advancement (`5-9`), **Loan Recovery (`5-10`)**, Loan Expense (`5-14`), Cash Voucher (`6-11`), Journal Voucher (`7-12`).

### Loan Recovery Modify (`LoanRecoveryVoucherService.UpdateLoanRecoveryVoucherAsync`)
Delete-and-recreate pattern: cleans up `voucherrecintdetail`, removes old voucher, then calls `AddLoanRecoveryVoucherAsync`. Edit mode in `loanrecovery.tsx` reads `location.state?.editVoucher` from Voucher Search navigate state.

### VoucherType / SubType Names (`VoucherOperationsService.cs`)
`GetVoucherTypeName` and `GetVoucherSubTypeName` — used for display in Voucher Search. IB subtypes 19–60 are registered here.

---

## FD Account Master

### Opening Balance (per-detail, not combined)
- Opening balance is stored **per FD detail** in `fdaccountdetail.openingbalance` + `fdaccountdetail.openingbalancetype` (`"Cr"` / `"Dr"`)
- The old combined `accopeningbalance` row for FD is no longer written on create/update
- Visibility controlled by `isOpeningEntry` — same rule as all other opening balance fields
- In `CreateNewFDAccAsync`: FD details are **always saved** (opening entry or real voucher). Previously they were only saved inside the real-voucher block — this was a bug that has been fixed.

### Maturity Amount Calculation
- Formula: `A = P × (1 + r/n)^(n × t)` where `t = actualCalendarDays / daysInAYear`
- `daysInAYear` is configured per product in `fdproductbranchwiserule.daysinayear` (default 360 if not set)
- Backend endpoint `fetch-fd-related-info` now returns `daysInAYear` in its response
- Frontend stores `daysInAYear` in `fdDaysInAYear` state (updated each time the backend responds) and passes it to `calculateMaturityLocally` — previously hardcoded 360 which caused wrong maturity amounts when product was set to 365

### FD Date Validation
- FD Date cannot be before Account Opening Date — enforced at both DatePicker (`min` prop) and `handleAddFdDetail` validation

### `slabid` in `fdaccountdetail`
- Made nullable (`int?`) — FK to `fdinterestslab` uses `NULL` when no slab found (slabId = 0), preventing FK violation

---

## Balance Calculations for FD Accounts

Three places updated to include per-detail opening balance:

1. **`FDLedgerService.CalculateOpeningBalanceAsync`** — reads `fdaccountdetail.openingbalance` instead of `accopeningbalance`
2. **`FetchDataController.GetAccountBalance`** — detects FD account type and adds per-detail opening balance sum
3. **`JournalVoucherService.CheckPersonalAccountBalances`** — when debiting an FD account, adds per-detail opening balance to available balance before comparing

---

## Journal Voucher (GST)

- GST stock entries are linked to journal vouchers via `StockMain.VmId = voucherId`
- `StockMain` has NO cascade from `voucher` — must be manually deleted before voucher deletion
- `VoucherCreditDebitDetails` has ON DELETE CASCADE from `voucher`
- In modify mode: auto-generated GST tax Cr entries are filtered out of the entry list using tax account IDs fetched via `GET /JournalVoucher/{voucherId}/gst`
- Balance check for personal accounts (Saving, RD, FD, ShareMoney) runs before saving

---

## General Account Master

- `accountNumber` validation has NO `minLength` — single-digit account numbers like "1" are valid
- Validation: `required`, `maxLength: 20`, `pattern: /^\d+$/`

---

## Close Saving Account

- After selecting an account the ledger for the current session period is fetched and displayed so the operator can verify all transactions before closure
- Ledger fetch uses `savingLedgerApi.getSavingLedger(branchId, accountId, fromDate, toDate)` where `fromDate = getSessionFromDate(user.sessionInfo, workingDate)` and `toDate = commonservice.parseWorkingDate(user.workingdate)`
- Closing voucher uses `VoucherSubType.CloseAccount (29)` — a single combined voucher; interest component is posted to the Interest Expense account (looked up from saving product branch-wise rule) before the main payout debit

---

## Report Utilities

### `client/src/utils/sessionUtils.ts`
- `getSessionFromDate(sessionInfo, fallback)` — derives `"YYYY-04-01"` from `sessionInfo` like `"2025-2026"`. Used as the default `fromDate` in all 23 report pages.
- **Do NOT use `user.sessionFromDate`** for reports — it can be `DateTime.MinValue` or empty from the JWT claim.

### RD Financial Report (`client/src/pages/reports/RDFinancialReport.tsx`)
- Format selector dropdown: `"standard"` (Sr.No, Account Name, Debit, Credit) or `"with-balance"` (Sr.No, Account Name, Opening Balance, Debit, Credit, Closing Balance)
- Opening balance per row derived as: `openingBal = row.closingBalance - row.periodCr + row.periodDr`
- `closingBalance` from API: positive = Cr, negative = Dr — `fmtBal(n)` displays with Cr/Dr suffix
- Format change updates the table instantly — no re-fetch; same data, different column layout
- Print/PDF use **landscape** for "with-balance" format, portrait for "standard"
- Rows sorted by account-head code in `RDFinancialReportService.cs`

---

## Dashboard

- Redesigned with gradient hero card (blue→indigo→violet) showing branch name + code badge inline
- Branch code displayed both in hero badge and info chip row
- Quick access grid with 6 colored navigation tiles
- `branchCode` is in Redux `user` slice (set from `/auth/me` response via `Layout.tsx`)

---

## Database — Foreign Key Status

All FK constraints are defined in `scripts/Scripts.sql`. Key notes:

| Table | Constraint | Type | Notes |
|---|---|---|---|
| `fdaccountdetail` | → `accountmaster` | CASCADE | ✅ |
| `fdaccountdetail` | → `fdinterestslab` | RESTRICT | slabid is nullable |
| `fdinterestslabdetail` | → `fdinterestslab` | RESTRICT | Added |
| `fdinterestslabdetail` | → `fdinterestslabinfo` | CASCADE | Added |
| `vouchersavingdetail` | → `voucher` | RESTRICT | Added — app explicitly deletes before voucher |
| `voucherrecintdetail` | → `voucher` | **None** | Intentionally unconstrained — `DeleteVoucherAsync` does NOT clean this up first; adding RESTRICT would break loan interest posting / recovery voucher deletions |
| `accopeningbalance` | → `accountmaster` | CASCADE | Added — owned data |
| `rdaccountdetail` | → `accountmaster` | CASCADE | Added — `DeleteRDAccountAsync` removes accountmaster directly (comment says "CASCADE handles rdaccountdetail") |
| `accountkistdetail` | → `accountmaster` | RESTRICT | Added — explicitly removed first in `DeleteLoanAccountAsync` |
| `accountlimitdetail` | → `accountmaster` | RESTRICT | Added — explicitly removed first in `DeleteLoanAccountAsync` |
| `loanslabdetail` | → `loanslab` | RESTRICT | Added |

### Orphan Data Handling
All FK additions in the `REFERENTIAL INTEGRITY` section of Scripts.sql now include a `DELETE ... WHERE NOT EXISTS` cleanup immediately before the `DO $$ BEGIN ADD CONSTRAINT` block. This makes the script safe to run on existing databases with stale data. No manual one-time cleanup queries are needed.

---

## What's New / Changelog Feature

- **Version source of truth**: `client/src/constants/config.ts` — `APP_VERSION` and `APP_VERSION_DATE`. Update both here on every deploy.
- **Changelog content**: `client/src/utils/changelog.ts` — hardcoded array of `{ version, date, changes[] }`. Add a new entry at the top of the array on every deploy. `APP_VERSION` is re-exported from `constants/config.ts`.
- **DB storage**: `user.lastseenversion VARCHAR(20) DEFAULT '0.0.0'` — tracks the last version each user acknowledged.
- **Backend**: `GET /auth/me` returns `LastSeenVersion`; `PATCH /auth/acknowledge-version` updates it in DB.
- **Frontend flow**: `Layout.tsx` compares `data.lastSeenVersion` from `/auth/me` with `APP_VERSION`; shows `WhatsNewModal` if they differ. On "Got it!", calls `acknowledge_version()` and closes.
- **Footer button**: `Footer.tsx` accepts `onWhatsNewClick` prop — clicking "🎉 What's New" reopens the modal manually anytime. Layout passes `() => setShowWhatsNew(true)`.
- **Change types**: `"new"` (green), `"fix"` (red), `"improvement"` (blue) — rendered as colored badges in the modal.

### Deploy checklist for a new version
1. Bump `APP_VERSION` in `constants/config.ts`
2. Update `APP_VERSION_DATE` in `constants/config.ts`
3. Add new entry at top of `changelog` array in `utils/changelog.ts`

### Auto-versioning Git Hook
- **Hook location**: `.githooks/pre-commit` (tracked in git, not in `.git/`)
- **Activation**: `git config core.hooksPath .githooks` (run once per clone; also wired to `npm run prepare` at repo root)
- **Behavior**: On every `git commit`, if `client/src/constants/config.ts` is NOT already staged, the hook auto-bumps the patch version, updates the date, and prepends a changelog entry.
- **Override**: If I (Claude) manually update `config.ts` before a commit (which I do when the changes warrant a proper changelog entry), the hook detects it is already staged and skips auto-bump.
- **Custom note**: Write a one-liner to `.version-note` in the repo root before committing to use it as the auto-generated changelog text instead of the default "Minor updates and bug fixes".
- **Helper script**: `scripts/prepend-changelog.js` — called by the hook to insert the new entry at the top of `changelog.ts`.

---

## RD Account Master — Known Casing Rules

- Backend `RDAccountDetailDTO` property `RdSlabId` → serialized as `rdSlabId` (capital S preserved). Frontend must use `rd.rdSlabId`, NOT `rd.rdslabId`.
- `compoundingInterval` in state stores numeric string values `"3"` / `"4"` / `"5"` / `"6"` matching native `<select>` option values — do NOT apply a reverse label map when loading in modify mode.
- Default cash account (By Cash debit side) is fetched via `commonservice.default_cash_in_hand_account(branchId)` in `Promise.all` during `fetchData`, stored in `defaultCashAccountId` state, and restored on reset.
- The account-level date field is labelled **"Account Opening Date"** (not "RD Date"). When this field changes, `handleFieldChange` in `rd-master.tsx` updates `rdDetailForm.rdDate` and `rdDetailForm.firstKistDate` to the new date automatically.
- Payment Date DatePicker has `min={rdDetailForm.matDate}` — user cannot pick a date before the maturity date. Submit validation also enforces this with an error message.

### Daily Kist Interval
- `kistinterval = 0` in DB represents Daily. All other intervals use standard month codes.
- `noofdays` column on `rdaccountdetail` stores the period for daily-kist RDs; `noofmonths = 0` for daily.
- `NoOfMonths` DTO validation: `[Range(0, 9999)]` — 0 is valid (daily kist).
- Frontend (`rd-master.tsx`): when `kistInterval === "Daily"`, shows "Period (Days)" input instead of "Period (Months)". State has `periodDays` alongside `periodMonths`.
- `calculateFirstKistDate`: Daily branch adds 1 day; monthly branch adds N months.
- `fetchRdCalculatedDetails` / `commonservice.fetch_rd_related_info`: passes `periodInDays` query param when daily.
- `reverseKistMap` includes `0: "Daily"` for edit-mode restore. Loads `rd.noOfDays` → `periodDays`.
- Submit DTO: `noofmonths = 0` and `noofdays = periodDays` when daily; reversed for monthly.
- Backend `SlabInfo`: guard changed from `periodInMonths <= 0` to `(periodInMonths <= 0 && periodInDays <= 0)`. Daily uses `approxMonths = ceil(days/30)` for slab lookup.

### RD Maturity Amount Calculation
- `RDAccountService.CalculateRDMaturityAmount(kistInstallment, nInstallments, annualRate, intFormula)` — the authoritative method.
- `intFormula` is read from `rdproductbranchwiserule.IntFormula` at query time (defaults to 6 if 0).
- Six formulas:

| Formula | Description | Formula |
|---|---|---|
| 1 | Simple Interest on cumulative balance | `M = P×n + P×r×n(n+1)/2400` |
| 2 | CI Monthly, Ordinary Annuity | `r_m = r/1200` |
| 3 | CI Quarterly, Ordinary Annuity | `r_m = (1+r/400)^(1/3)−1` |
| 4 | CI Half-Yearly, Ordinary Annuity | `r_m = (1+r/200)^(1/6)−1` |
| 5 | CI Yearly, Ordinary Annuity | `r_m = (1+r/100)^(1/12)−1` |
| 6 | CI Quarterly, Annuity-Due **(default)** | Same `r_m` as F3, multiply result by `(1+r_m)` |

- Annuity-Due formula: `M = P × [(1+r_m)^n − 1] / r_m × (1+r_m)`
- Formula 6 verification: P=1000, n=12, r=7% → **M = 12,462** ✓
- Branch-wise rule labels in frontend (`branchwiserule.tsx`): `"Formula 6 — CI Quarterly, Annuity-Due (Standard)"` etc.
- **DO NOT** use the old `CalculateMaturityAmount` (kept for backward compat only — it applied the FD lump-sum compound formula to the total RD amount, giving a wrong result).

---

## Miscellaneous Masters — Deletion Protection

14 masters are protected from deletion when referenced as a FK elsewhere:
**Account Head Type, Account Head, Branch Master, Caste, Category, Occupation, Relation, State, Patwar, Post Office, Tehsil, Thana, Village, Zone**

### Backend: `MasterUsageCheckerService`
- File: `backend/BankingPlatform.API/Service/Masters/MasterUsageCheckerService.cs`
- `MasterType` enum covers all 13 non-branch masters
- `CheckAsync(type, id, branchId)` → returns `List<UsageInfo>` (screen name + count); empty list means safe to delete
- All 13 controllers inject this service; delete method calls `CheckAsync` first and returns `Conflict(new { Success = false, InUse = true, Usages = usages })` (HTTP 409) if in use
- Registered in `Program.cs` as `AddScoped<MasterUsageCheckerService>()`

### Frontend
- `client/src/services/api.ts` — `makeRequest` detects HTTP 409 + `inUse: true`, attaches `.inUse = true` and `.usages = [{ screen, count }]` to the thrown `Error`
- `client/src/utils/masterDeleteUtils.ts` — exports:
  - `isMasterInUseError(err)` — type guard
  - `showMasterInUseError(usages, itemName?)` — shows SweetAlert2 table with "Used In" and "Records" columns
- All 13 master data pages import from `masterDeleteUtils` and use the pattern:
  ```typescript
  if (isMasterInUseError(err)) { await showMasterInUseError(err.usages); }
  else { Swal.fire("Error!", err.message || "Failed to delete.", "error"); }
  ```

---

## CI/CD — Deploy Pipeline

File: `.github/workflows/deploy.yml`

- **Frontend job**: builds Vite → rsyncs `client/dist/` to `/var/www/banking-frontend/` on push to `main` when `client/**` changes
- **Backend job**: publishes .NET → rsyncs to `/var/www/banking-api/` (excludes `appsettings.json`, `web.config`, `logs/`, `uploads/`) → restarts services
- **Services restarted on every backend deploy** (stop → rsync → start + verify):
  - `banking-api.service`
  - `hindu-society-api.service`
  - `krishna-society-api.service`
- All three services share the same compiled binary at `/var/www/banking-api/`, running on different ports
- Start step has `if: always()` — services restart even if rsync failed

---

## Agent Module

### Purpose
Tracks which field agent is responsible for collecting instalments from accounts (RD/Loan). Agents have a level hierarchy and can be transferred between accounts over time.

### Models
- `AgentLevel` — `{id, branchid, code, name, isactive}` — agent grades/tiers
- `AgentMaster` — `{id, branchid, code, name, agentlevelid, phone, address, isactive}`
- `AccountAgent` — `{id, branchid, accountid, acctype, agentid, fromdate, todate}` — history table; `todate = null` means current assignment

### Frontend Pages
- `/agent-level-operations` → CRUD via `AgentLevelService`
- `/agent-master-operations` → CRUD via `AgentMasterService`
- `/update-agent-accounts` — two-tab page: **Transfer** (select From-Agent, To-Agent, tick accounts, apply) and **History** (select agent, view accounts, drill per-account to see all past assignments)

### Backend
- `AccountAgentService.cs` — `GetByAgent`, `Transfer(fromAgentId, toAgentId, accountIds, effectiveDate)`: closes `todate` on old records, inserts new ones
- Toggle visibility via `SuperUserSettings.enableAgentModule` — sidebar group only shows when enabled

---

## Auto Debit

### Purpose
Automatically posts RD Kist and Loan Recovery vouchers daily for enrolled accounts, without operator action.

### Models
- `AutoDebitAccount` — `{id, branchid, accountid, accounttype, isactive, savingaccountid, notes, createdAt}` — per-account mandate. `accounttype` = `"RDKist"` or `"LoanRecovery"`. `savingaccountid` = optional saving account to debit (for loan recovery).
- `AutoDebitRun` — `{id, branchid, rundate, startedAt, completedAt, totalAccounts, successCount, failCount, logJson}` — one row per daily run per branch.

### Background Service (`AutoDebitBackgroundService.cs`)
- Runs as `IHostedService` via `AddHostedService<AutoDebitBackgroundService>()`
- Waits until start of the next minute, then fires a `PeriodicTimer` every 60 seconds
- Calls `AutoDebitService.RunDueBranchesAsync(DateTime.Now)` each tick
- Finds branches where `superusersettings.enableAutoDebit = true` AND `autoDebitRunHour + autoDebitRunMinute` matches current server time
- Skips if a run already completed today for that branch (checks `autodebitrun` table)
- After processing, sends a Telegram notification via `ITelegramService` with success/fail counts

### Frontend Pages
- `/auto-debit-mandates` — list of enrolled accounts with enable/disable toggle and manual "Run Now" button; account type badge (blue=RD Kist, orange=Loan Recovery)
- `/auto-debit-history` — list of `AutoDebitRun` records with success/fail counts and expandable log

### Super User Settings
- `enableAutoDebit` (bool) — master switch; sidebar group hidden when false
- `autoDebitRunHour` + `autoDebitRunMinute` — time of day for the daily run
- Configurable per branch via `SuperUserSettings.tsx`

### IB Non-Destructive Rule
IB vouchers must never alter existing non-IB functionality. All IB entry points are gated behind `destBrId > 0`. Normal (non-IB) save paths run untouched. Backend IB services are separate files; existing voucher service methods are not modified for IB logic.

---

## EF Core Migrations

Migrations live in `BankingPlatform.Infrastructure/Migrations/`. Recent ones:

| Migration | What it does |
|---|---|
| `20260531120000_AddOpeningBalanceToFDDetail` | Adds `openingbalance`, `openingbalancetype` to `fdaccountdetail` |
| `20260531130000_MakeFDDetailSlabIdNullable` | Makes `fdaccountdetail.slabid` nullable, re-adds FK |
| `20260613100000_AddVoucherIdToLoanAccountBalanceDetail` | Adds `voucherid` to `loanaccountbalancedetail` |
| `20260614100000_AddLastSeenVersionToUser` | Adds `lastseenversion` to `user` table for What's New feature |
| `20261008131935_AddAgentModule` | Creates `agentlevel`, `agentmaster`, `accountagent` tables |
| `20261012042659_AddIBVoucherExpenseDetail` | Adds `ibvoucherexpensedetail` table for IB Loan Expense detail |
| `20261012110000_AddAutoDebit` | Creates `autodebitaccount`, `autodebitrun` tables; adds auto-debit settings columns to `superusersettings` |
| `20261012113306_AddPenaltyAmountToInterBranchVoucher` | Adds `penaltyamount` column to `interbranchvoucher` (for RD Kist penalty) |
| `20261012120000_AddTelegramChatIdToMember` | Adds `telegramchatid` to `member` for Telegram notifications |
| `20261013100000_AddSavingAccountIdToAutoDebitAccount` | Adds `savingaccountid` to `autodebitaccount` (debit source for loan recovery mandates) |

---

## Common Bugs Fixed

1. **`ref` in async C# method** — `ProcessGstEntries` in `JournalVoucherService` used `ref int row` (illegal in async). Fixed: changed to value param + `Task<int>` return.
2. **FD details not saved for opening entries** — `CreateNewFDAccAsync` only saved FD details inside the real-voucher block. Opening entries silently created accounts with no FD details in DB. Fixed: FD details always saved regardless of voucher type.
3. **`rdaccountdetail` orphan bug** — `DeleteRDAccountAsync` comment said "CASCADE handles rdaccountdetail" but no CASCADE FK existed. RD detail rows were silently orphaned on account deletion. Fixed: CASCADE FK added.
4. **FD maturity amount wrong when product uses 365-day year** — `calculateMaturityLocally` hardcoded 360. Now `daysInAYear` is returned by backend and stored in state.
5. **FD opening balance visibility** — Combined opening balance at account level removed; replaced with per-FD-detail opening balance using same `isOpeningEntry` visibility rule.
6. **RD modify mode — compoundingInterval blank** — `reverseCompoundingMap` was converting DB integer to label string ("Monthly") which didn't match `<select>` option values ("3"/"4"/"5"/"6"). Fixed: use `rd.compoundingInterval.toString()` directly.
7. **RD modify mode — slab name not loaded** — `GetRDAccountByIdAsync` never populated `slabName` in the DTO. Fixed: added DB lookup against `rdinterestslab` by `RdSlabId`.
8. **IB voucher Step 3 not showing without Step 2** — `GetIncomingForBranchAsync` required `Step2VoucherId != null`. Fixed: removed that constraint; Step 3 is independent.
9. **IB notification bell showing wrong data** — `GetNotificationsAsync` initially returned all pending vouchers to all branches. Fixed: `pendingHO` now filtered by checking if BOTH `FromBrId` AND `DestBrId` are in the branch's `otherbranchaccounts` mapped set.
10. **IB `BranchCompleted` status not set** — `WriteFinalVoucherAsync` set `"Completed"` unconditionally. Fixed: sets `"BranchCompleted"` when BranchToBranch and Step 2 not yet done.
11. **Voucher Search delete showed generic error for IB protection** — catch block hardcoded "An unexpected error occurred." Fixed: uses `err.message` from thrown Error (which `parseErrorMessage` populates from the backend JSON response).
12. **Voucher Search modify showed generic "not supported" message** — now shows specific reason per voucher type from `MODIFY_BLOCKED_REASON` map in `voucherOperationsApi.ts`.
13. **Header search required manual array maintenance** — `ALL_SCREENS` in `HeaderLandingPage.tsx` was a separate manually-maintained array. Fixed: `routeRegistry.tsx` is now the single source of truth; `SEARCHABLE_SCREENS` is derived automatically.
14. **`/slab-operations` duplicate route** — App.tsx had two routes with same path; second one (FDInterestSlabOperations) was dead. Fixed in registry: FD interest slab operations now at unique path `/fd-interest-slab-operations`.
15. **Account balance missing opening balance for Saving accounts** — `GetAccountBalance` in `FetchDataController` only added opening balance for FD accounts (from `fdaccountdetail`). For Saving/General/ShareMoney/RD accounts the opening balance from `accopeningbalance` was never included, so withdrawal forms showed a lower-than-actual balance. Fixed: added `else` branch that reads `accopeningbalance` for non-FD accounts.
16. **RD maturity amount wrong formula** — Old `CalculateMaturityAmount` applied FD lump-sum compound interest on the total RD principal (e.g. 12000 at 7% for 1 year → 12867, wrong). Fixed: new `CalculateRDMaturityAmount` uses proper annuity formula keyed by `IntFormula` from `rdproductbranchwiserule`. Default Formula 6 (CI Quarterly, Annuity-Due) gives the correct 12,462.
17. **FD slab dropdown showed all slabs regardless of product** — `fdinterestslab.tsx` listed every slab in the branch. Fixed: `fdSlabOptions` filtered by `s.fdProductId === formData.fdProductId` so only slabs matching the selected product are shown.
18. **Miscellaneous master deletion ignored FK references** — deleting a Caste, Zone, Village, etc. that was referenced in member or account records would silently succeed. Fixed: `MasterUsageCheckerService` checks all FK usages before delete; returns HTTP 409 with screen/count breakdown; frontend displays SweetAlert2 in-use table.
19. **`accountheadtype-data.tsx` missing import** — `isMasterInUseError`/`showMasterInUseError` were called in the catch block but the import line was absent, causing TS2304 compile errors. Fixed: import added.
20. **`monthRate` out of scope in `SavingInterestPostingService`** — variable declared inside both branches of an if/else block, then referenced after the block. Fixed: hoisted declaration to before the if/else.
21. **Loan recovery delete left orphan `voucherrecintdetail` rows** — `DeleteVoucherAsync` did not clean up `voucherrecintdetail` for Loan voucher types (no FK to enforce it). Fixed: explicit cleanup added before voucher delete.
22. **Voucher save messages inconsistent and missing voucher number** — each screen used different text; some showed no voucher number at all. Fixed: all backend controllers now return `"Voucher saved/updated successfully with voucher no. {N}"`, and all frontend screens use `res.message` uniformly.
23. **Reports "From Date" showed blank** — `user.sessionFromDate` can be `DateTime.MinValue` (`"0001-01-01T00:00:00"`) or an empty string from JWT, causing date inputs to render empty. Fixed: all 23 report files now use `getSessionFromDate(user.sessionInfo, fallback)` from `client/src/utils/sessionUtils.ts` which derives `"YYYY-04-01"` from `user.sessionInfo` (e.g. `"2025-2026"`).
24. **Close Saving Account ledger not showing (date format bug)** — `user.workingdate` is `"29-September-2025"` format; `.slice(0, 10)` produced `"29-Septembe"` (invalid date). Fixed: use `commonservice.parseWorkingDate(user.workingdate)` for all date conversions from `workingdate`.
25. **FD Renew voucher deletion resurrected wrong entry** — `DeleteVoucherAsync` for Renew subtype reverted all non-Open FD details to Open, which incorrectly left the newly-created detail (Operation="RC") alive. Fixed: Renew delete now explicitly removes the RC entry and reverts only the original RP entry to Open.
