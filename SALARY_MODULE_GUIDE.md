# Salary Module — Setup & Usage Guide

This document explains how to configure and use the upgraded salary module step by step.

---

## Table of Contents

1. [Run the DB Migration](#1-run-the-db-migration)
2. [Configure Payroll Settings](#2-configure-payroll-settings)
3. [Configure PT Slabs](#3-configure-pt-slabs)
4. [Set Up Salary Components](#4-set-up-salary-components)
5. [Assign Components to Employees](#5-assign-components-to-employees)
6. [Record Monthly Attendance](#6-record-monthly-attendance)
7. [Create Salary — Single Employee](#7-create-salary--single-employee)
8. [Create Salary — Bulk (All Employees)](#8-create-salary--bulk-all-employees)
9. [Print Pay Slip](#9-print-pay-slip)
10. [Formula Types Reference](#10-formula-types-reference)
11. [Typical Component Setup Example](#11-typical-component-setup-example)

---

## 1. Run the DB Migration

Before using the new features, apply the EF Core migration (or run Scripts.sql on the DB):

**Option A — EF Core Migration (recommended)**
```
cd backend
dotnet ef database update --project BankingPlatform.Infrastructure --startup-project BankingPlatform.API
```

**Option B — Run Scripts.sql directly**
Run the bottom section of `scripts/Scripts.sql` on your PostgreSQL DB. It is idempotent and safe to re-run.

New DB changes added:
- `salarycomponent.formulatype` (VARCHAR 30, default `'FIXED'`)
- `salarycomponent.formulabasecompid` (INT, nullable)
- `salarycomponent.formulaperc` (NUMERIC 8,4, default 0)
- `salarycomponent.isemployercontribution` (SMALLINT, default 0)
- `monthlysalarycompdetail.isemployercontribution` (SMALLINT, default 0)
- New table: `payrollptslab (id, branchid, fromamt, toamt, ptamt, seqno)`

---

## 2. Configure Payroll Settings

**Menu:** Payroll → Payroll Settings

Fill in:
| Field | Description |
|---|---|
| Salary Account | GL account that gets debited when salary is paid |
| Start Day of Month | First working day of month (usually 1) |
| Days in Month | 0 = use actual calendar days; 26 = fixed working days |
| Max Salary for PF | PF is calculated on salary up to this amount (usually ₹15,000) |
| Max FPF | Upper cap for Pension Fund (FPF) portion |
| Employer ESIC % | Usually 3.25% |
| ESIC Salary Limit | Employees earning above this are ESIC-exempt (usually ₹21,000) |

---

## 3. Configure PT Slabs

**Menu:** Payroll → Payroll Settings → scroll to "Professional Tax (PT) Slabs"

PT is deducted based on the employee's monthly gross salary. Add slabs:

| From Amount | To Amount | PT Amount/month |
|---|---|---|
| 0 | 7500 | 0 |
| 7501 | 10000 | 175 |
| 10001 | 999999 | 200 |

Click **"+ Add Slab"** for each row, fill amounts, then click **"Save PT Slabs"**.

> **Note:** Any component in the Salary Component Master with formula type `PT` will automatically look up this slab table based on gross salary.

---

## 4. Set Up Salary Components

**Menu:** Payroll → Salary Component Master (menu shows as "Salary Component")

### Step-by-step for each component:

1. Click **"+ Add Component"**
2. Fill:
   - **Alias**: short code like `BASIC`, `HRA`, `PF`, `PT`
   - **Seq No**: order of evaluation (lower numbers processed first)
   - **Description**: display name on pay slip
   - **Type**: Earning / Deduction / Other
   - **Is Deduction?**: Yes for deductions (PF-EMP, ESIC-EMP, PT, LWP)
   - **Employer Contribution**: tick for PF-ER, ESIC-ER (not deducted from employee)

3. **Formula Engine section** — pick the formula type:

| Formula Type | When to use |
|---|---|
| `FIXED` | Basic, HRA, TA etc. — amount defined per employee |
| `% of Component` | HRA = 40% of BASIC |
| `% of Gross` | Bonus = 10% of total gross earnings |
| `LWP Deduction` | Auto-deducts for absent days (Base ÷ WorkingDays × LWP) |
| `PF — Employee (12%)` | 12% of Basic capped at PF ceiling, deducted from employee |
| `PF — Employer (12%)` | 12% of Basic capped at PF ceiling, employer side |
| `ESIC — Employee (0.75%)` | 0.75% of gross if gross ≤ ESIC limit |
| `ESIC — Employer (3.25%)` | 3.25% of gross if gross ≤ ESIC limit |
| `Professional Tax (Slab)` | Looks up PT slab table, deducted from employee |

4. Click **"Add Component"**

> **Important:** Seq No controls the order of formula evaluation. Place BASIC first, then HRA/allowances, then deductions. PF/ESIC/PT should have higher seq numbers so they run after all earnings are totalled.

---

## 5. Assign Components to Employees

**Menu:** Payroll → Employee Wise Salary Component

1. Select employee
2. For each `FIXED` component, enter the employee's specific amount
3. Formula-driven components (PF, ESIC, PT, LWP) are auto-calculated — no amount needed here

---

## 6. Record Monthly Attendance

**Menu:** Payroll → Employee Attendance

1. Select the month
2. For each employee, fill:
   - **EL** — Earned Leave taken
   - **CL** — Casual Leave taken
   - **ML/SL** — Medical / Sick Leave taken
   - **LWP** — Leave Without Pay (days absent with no leave balance)

3. Click **Save Attendance**

> LWP drives the `LWP_DEDUCT` formula component. If no attendance is recorded, LWP = 0 and no deduction is applied.

---

## 7. Create Salary — Single Employee

**Menu:** Payroll → Employee Salary Creation → "Single Employee" tab

1. Select the **Employee** from the dropdown
2. Select the **Salary Month** (only unprocessed months shown)
3. Click **Fetch Salary**
4. Review the salary sheet:
   - **Attendance row** shows Working Days, LWP, EL, CL, ML/SL
   - **Earnings section** — components with type Earning
   - **Deductions section** — components with type Deduction
   - **Employer Contributions** section — greyed out, not editable (shown for reference)
   - Components marked **"Auto"** badge are formula-calculated — amounts are locked
   - Components marked **"Fixed"** can be edited if needed
5. Toggle Active/Inactive for any component
6. Click **Save Monthly Salary**

---

## 8. Create Salary — Bulk (All Employees)

**Menu:** Payroll → Employee Salary Creation → "Bulk Processing" tab

1. Select the **Salary Month**
2. Click **Preview All Employees**
3. Review the preview table — shows each employee's gross, deduction, net pay, and total employer cost
4. Click **Save Salary for All X Employees**

> The formula engine runs automatically for every active, non-leave employee. PF, ESIC, PT, and LWP deductions are all calculated without manual input.

---

## 9. Print Pay Slip

**Menu:** Payroll → Employee Pay Slip

1. Select the **Employee**
2. Select the **Salary Voucher** (posted salary month)
3. Click **Generate Pay Slip**
4. Click **Print Pay Slip** (top-right button)

The printed slip includes:
- Branch name and address
- Employee details (name, code, designation, PF/UAN/ESIC account numbers)
- Attendance summary (days in month, working days, LWP)
- Earnings table and Deductions table side-by-side
- Net pay with amount in words (Indian format: Rupees, Lakh, Thousand)
- Employer contributions section (informational)
- Signature lines

---

## 10. Formula Types Reference

| Formula Type | Description | Config needed |
|---|---|---|
| `FIXED` | Uses per-employee defined amount | None (amount in employee salary setup) |
| `PERCENT_OF` | `amount = base_component_amount × perc / 100` | Select base component + enter % |
| `GROSS_PERCENT` | `amount = sum_of_earnings_so_far × perc / 100` | Enter % |
| `LWP_DEDUCT` | `amount = base_component_amount / workingDays × lwpDays` | None (uses BASIC automatically) |
| `PF_EMP` | `amount = min(basic, maxSalaryForPf) × 12 / 100` | From payroll settings |
| `PF_ER` | Same as PF_EMP but employer side | From payroll settings |
| `ESIC_EMP` | `amount = gross × 0.75 / 100` (only if gross ≤ esicLimit) | From payroll settings |
| `ESIC_ER` | `amount = gross × employerEsicPerc / 100` (only if gross ≤ esicLimit) | From payroll settings |
| `PT` | Looks up `payrollptslab` for monthly PT amount | PT Slabs in Payroll Settings |

**Seq No ordering rule:**
- BASIC: seq 1
- HRA, TA, allowances: seq 2–10
- LWP Deduction component: seq 11+ (needs BASIC to be resolved first)
- PF/ESIC/PT: seq 20+ (need gross to be fully calculated)

---

## 11. Typical Component Setup Example

| Seq | Alias | Description | Formula Type | Config |
|---|---|---|---|---|
| 1 | BASIC | Basic Salary | FIXED | — |
| 2 | HRA | House Rent Allowance | % of Component | Base: BASIC, 40% |
| 3 | TA | Transport Allowance | FIXED | — |
| 4 | SPEC | Special Allowance | % of Gross | 5% |
| 5 | LWP | LWP Deduction | LWP Deduct | — |
| 10 | PF | PF (Employee 12%) | PF — Employee | — |
| 11 | ESIC | ESIC (Employee 0.75%) | ESIC — Employee | — |
| 12 | PT | Professional Tax | PT Slab | PT Slabs configured |
| 20 | PF_ER | PF (Employer 12%) | PF — Employer | Employer Contribution ✓ |
| 21 | ESIC_ER | ESIC (Employer 3.25%) | ESIC — Employer | Employer Contribution ✓ |

---

## Files Changed in This Release (v1.1.60)

| File | Change |
|---|---|
| `backend/.../Models/Salary/SalaryComponent.cs` | Added formula fields |
| `backend/.../Models/Salary/MonthlySalary.cs` | Added `isemployercontribution` to detail |
| `backend/.../Models/Salary/PayrollPTSlab.cs` | New model |
| `backend/.../Migrations/20261219100000_AddSalaryFormulaEngine.cs` | EF migration |
| `backend/.../Service/Salary/SalaryCreationService.cs` | Formula engine + bulk processing |
| `backend/.../Service/Salary/SalaryComponentService.cs` | CRUD for formula fields |
| `backend/.../Service/Salary/SalaryReportsService.cs` | Pay slip generation |
| `backend/.../Service/Salary/PayrollPTSlabService.cs` | New PT slab service |
| `backend/.../Controllers/Salary/PayrollPTSlabController.cs` | New controller |
| `backend/.../Controllers/Salary/SalaryCreationController.cs` | Added bulk-preview endpoint |
| `backend/.../Controllers/Salary/SalaryReportController.cs` | Added pay-slip endpoint |
| `backend/.../DTO/Salary/SalaryDTOs.cs` | New DTOs for formula, bulk, pay slip |
| `backend/.../DbContexts/BankingDbContext.cs` | Added `payrollptslab` DbSet |
| `backend/.../Program.cs` | Registered `PayrollPTSlabService` |
| `scripts/Scripts.sql` | Incremental ALTER TABLE + CREATE TABLE |
| `client/.../services/salary/salaryApi.ts` | New types and API methods |
| `client/.../pages/Salary/salary-component-data.tsx` | Formula config UI (slide-in panel) |
| `client/.../pages/Salary/salary-creation.tsx` | Bulk tab + employer section + attendance |
| `client/.../pages/Salary/payroll-settings.tsx` | PT slab grid |
| `client/.../pages/Salary/pay-slip.tsx` | New printable pay slip page |
| `client/.../routes/routeRegistry.tsx` | Added `/pay-slip` route |
| `client/.../utils/changelog.ts` | v1.1.60 entry |
| `client/.../constants/config.ts` | Version bumped to 1.1.60 |
