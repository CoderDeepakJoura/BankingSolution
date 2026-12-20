-- =============================================================================
-- SALARY MODULE — SAMPLE SEED DATA
-- Branch ID: 1 (adjust if your branch is different)
-- Run this on your SecureBankDB PostgreSQL database.
-- Safe to re-run: uses INSERT ... ON CONFLICT DO NOTHING where possible.
-- =============================================================================

-- Step 0: set working branch
DO $$ BEGIN
  RAISE NOTICE 'Seeding salary module for branchid = 1 ...';
END $$;

-- =============================================================================
-- 1. EMPLOYEE DESIGNATIONS
-- =============================================================================
INSERT INTO employeedesignation (id, branchid, alias, description, empgradeid)
OVERRIDING SYSTEM VALUE
VALUES
  (1, 1, 'MGR',    'Branch Manager',          0),
  (2, 1, 'ACCT',   'Accountant',              0),
  (3, 1, 'CLERK',  'Clerk / Office Assistant', 0),
  (4, 1, 'GUARD',  'Security Guard',           0)
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 2. EMPLOYEE MASTERS (4 employees)
-- =============================================================================
INSERT INTO employeemaster (id, branchid, code, firstname, lastname, designationid, emptype,
  genderid, dob, phone, emailid, joiningdate, status, memberid, memberbranchid, currentbranchid,
  maritalstatus, isleave, savingaccountid)
OVERRIDING SYSTEM VALUE
VALUES
  (1, 1, 'EMP001', 'Ramesh',   'Sharma',   1, 1, 1, '1980-04-15', '9876543210', 'ramesh@example.com',  '2015-01-01', 1, 0, 0, 1, 1, false, 0),
  (2, 1, 'EMP002', 'Suresh',   'Verma',    2, 1, 1, '1985-07-20', '9876543211', 'suresh@example.com',  '2017-06-01', 1, 0, 0, 1, 1, false, 0),
  (3, 1, 'EMP003', 'Priya',    'Gupta',    3, 1, 2, '1992-11-05', '9876543212', 'priya@example.com',   '2020-03-15', 1, 0, 0, 1, 1, false, 0),
  (4, 1, 'EMP004', 'Mahendra', 'Yadav',    4, 1, 1, '1990-02-28', '9876543213', 'mahendra@example.com','2019-09-01', 1, 0, 0, 1, 1, false, 0)
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 3. PAYROLL SETTINGS (branch-level config)
-- =============================================================================
INSERT INTO payrollsettings (branchid, salaryaccid, salaryaccname, startdayofmonth, daysinmonth,
  maxsalaryforpf, extraemployeepf, extraemployerpf, maxfpf, employeresicperc, esiclimit)
VALUES (1, 0, 'Salary Payable A/C', 1, 26, 15000.00, false, false, 1800.00, 0.75, 21000.00)
ON CONFLICT (branchid) DO UPDATE SET
  startdayofmonth  = EXCLUDED.startdayofmonth,
  daysinmonth      = EXCLUDED.daysinmonth,
  maxsalaryforpf   = EXCLUDED.maxsalaryforpf,
  employeresicperc = EXCLUDED.employeresicperc,
  esiclimit        = EXCLUDED.esiclimit;

-- =============================================================================
-- 4. PROFESSIONAL TAX SLABS  (Maharashtra / typical Indian PT slab)
-- =============================================================================
DELETE FROM payrollptslab WHERE branchid = 1;

INSERT INTO payrollptslab (branchid, fromamt, toamt, ptamt, seqno) VALUES
  (1,       0,  10000, 0,    1),  -- Up to 10,000 → Nil
  (1,  10001,  15000, 150,  2),  -- 10,001–15,000 → ₹150
  (1,  15001,  20000, 150,  3),  -- 15,001–20,000 → ₹150
  (1,  20001, 999999, 200,  4);  -- Above 20,000  → ₹200

-- =============================================================================
-- 5. SALARY COMPONENTS  (ordered by seqno — formula engine processes in order)
-- =============================================================================
-- seqno matters: earnings first, then deductions/statutory last
DELETE FROM salarycomponent WHERE branchid = 1;

INSERT INTO salarycomponent
  (branchid, alias, description, seqno, type, iseditable, formulaecode, defineamount,
   isallowance, isdeduction, accid, formulatype, formulabasecompid, formulaperc, isemployercontribution)
VALUES
-- ── EARNINGS ──────────────────────────────────────────────────────────────────
  (1, 'BASIC',  'Basic Salary',               1,  1, 1, 'F', 1, 1, 0, NULL, 'FIXED',        NULL, 0,    0),
  (1, 'HRA',    'House Rent Allowance',        2,  1, 0, 'F', 0, 1, 0, NULL, 'PERCENT_OF',   1,    40,   0),  -- 40% of BASIC
  (1, 'TA',     'Travel Allowance',            3,  1, 1, 'F', 1, 1, 0, NULL, 'FIXED',        NULL, 0,    0),
  (1, 'SPEC',   'Special Allowance',           4,  1, 1, 'F', 1, 1, 0, NULL, 'FIXED',        NULL, 0,    0),

-- ── DEDUCTIONS ────────────────────────────────────────────────────────────────
  (1, 'LWP',    'Leave Without Pay',           5,  2, 0, 'F', 0, 0, 1, NULL, 'LWP_DEDUCT',   1,    0,    0),  -- uses BASIC as base
  (1, 'PF_E',   'PF — Employee (12%)',         6,  2, 0, 'F', 0, 0, 1, NULL, 'PF_EMP',       NULL, 0,    0),
  (1, 'ESIC_E', 'ESIC — Employee (0.75%)',     7,  2, 0, 'F', 0, 0, 1, NULL, 'ESIC_EMP',     NULL, 0,    0),
  (1, 'PT',     'Professional Tax',            8,  2, 0, 'F', 0, 0, 1, NULL, 'PT',           NULL, 0,    0),

-- ── EMPLOYER CONTRIBUTIONS (shown on pay slip, not deducted) ──────────────────
  (1, 'PF_ER',  'PF — Employer (12%)',         9,  2, 0, 'F', 0, 0, 0, NULL, 'PF_ER',        NULL, 0,    1),
  (1, 'ESIC_R', 'ESIC — Employer (3.25%)',    10,  2, 0, 'F', 0, 0, 0, NULL, 'ESIC_ER',      NULL, 0,    1);

-- Fix formulabasecompid for HRA (should point to BASIC's id) and LWP_DEDUCT
-- (formulabasecompid is set to position 1 above; update to actual id after insert)
DO $$
DECLARE
  basic_id INTEGER;
BEGIN
  SELECT id INTO basic_id FROM salarycomponent WHERE branchid = 1 AND alias = 'BASIC';
  UPDATE salarycomponent SET formulabasecompid = basic_id
   WHERE branchid = 1 AND alias IN ('HRA', 'LWP');
END $$;

-- =============================================================================
-- 6. EMPLOYEE-WISE SALARY AMOUNTS  (fixed components per employee)
-- =============================================================================
-- EMP001 — Branch Manager (senior salary)
-- EMP002 — Accountant
-- EMP003 — Clerk
-- EMP004 — Guard (below ESIC limit for ER demo)
DELETE FROM salarycompempwise WHERE branchid = 1;

DO $$
DECLARE
  basic_id INTEGER; ta_id INTEGER; spec_id INTEGER;
BEGIN
  SELECT id INTO basic_id FROM salarycomponent WHERE branchid = 1 AND alias = 'BASIC';
  SELECT id INTO ta_id    FROM salarycomponent WHERE branchid = 1 AND alias = 'TA';
  SELECT id INTO spec_id  FROM salarycomponent WHERE branchid = 1 AND alias = 'SPEC';

  -- EMP001 — Manager: Basic 35000, TA 2000, Special 5000
  INSERT INTO salarycompempwise (branchid, date, empid, compid, amount, isactive) VALUES
    (1, NOW(), 1, basic_id, 35000.00, 1),
    (1, NOW(), 1, ta_id,     2000.00, 1),
    (1, NOW(), 1, spec_id,   5000.00, 1);

  -- EMP002 — Accountant: Basic 22000, TA 1500, Special 2500
  INSERT INTO salarycompempwise (branchid, date, empid, compid, amount, isactive) VALUES
    (1, NOW(), 2, basic_id, 22000.00, 1),
    (1, NOW(), 2, ta_id,     1500.00, 1),
    (1, NOW(), 2, spec_id,   2500.00, 1);

  -- EMP003 — Clerk: Basic 14000, TA 800, Special 1200  (gross ~18000, inside ESIC limit)
  INSERT INTO salarycompempwise (branchid, date, empid, compid, amount, isactive) VALUES
    (1, NOW(), 3, basic_id, 14000.00, 1),
    (1, NOW(), 3, ta_id,      800.00, 1),
    (1, NOW(), 3, spec_id,   1200.00, 1);

  -- EMP004 — Guard: Basic 10000, TA 500, Special 500  (below PF ceiling)
  INSERT INTO salarycompempwise (branchid, date, empid, compid, amount, isactive) VALUES
    (1, NOW(), 4, basic_id, 10000.00, 1),
    (1, NOW(), 4, ta_id,      500.00, 1),
    (1, NOW(), 4, spec_id,    500.00, 1);
END $$;

-- =============================================================================
-- 7. ATTENDANCE — December 2026
--    (attmonth must be first day of the month)
-- =============================================================================
INSERT INTO employeeattendance (branchid, empid, attmonth, atttype, el, cl, mlsl, lwp, remarks)
VALUES
  -- EMP001: full attendance — no leaves
  (1, 1, '2026-12-01', 2, 0, 0, 0, 0, 'Full attendance'),
  -- EMP002: 1 CL taken
  (1, 2, '2026-12-01', 2, 0, 1, 0, 0, '1 casual leave'),
  -- EMP003: 2 LWP (unpaid) — will reduce salary
  (1, 3, '2026-12-01', 2, 0, 0, 0, 2, '2 days LWP'),
  -- EMP004: 1 EL + 1 LWP
  (1, 4, '2026-12-01', 2, 1, 0, 0, 1, '1 EL + 1 LWP')
ON CONFLICT (branchid, empid, attmonth) DO UPDATE SET
  el = EXCLUDED.el, cl = EXCLUDED.cl, mlsl = EXCLUDED.mlsl, lwp = EXCLUDED.lwp,
  remarks = EXCLUDED.remarks;

-- =============================================================================
-- VERIFICATION QUERIES — run these to confirm data is correct
-- =============================================================================

-- Check components
SELECT id, alias, description, seqno, formulatype, formulabasecompid, formulaperc, isemployercontribution
  FROM salarycomponent WHERE branchid = 1 ORDER BY seqno;

-- Check employee-wise amounts
SELECT e.firstname || ' ' || COALESCE(e.lastname,'') AS employee,
       sc.alias, sc.description, sew.amount
  FROM salarycompempwise sew
  JOIN employeemaster em ON em.id = sew.empid AND em.branchid = sew.branchid
  JOIN employeemaster e  ON e.id  = sew.empid
  JOIN salarycomponent sc ON sc.id = sew.compid AND sc.branchid = sew.branchid
 WHERE sew.branchid = 1
 ORDER BY sew.empid, sc.seqno;

-- Check PT slabs
SELECT seqno, fromamt, toamt, ptamt FROM payrollptslab WHERE branchid = 1 ORDER BY seqno;

-- Check attendance
SELECT em.firstname, ea.attmonth, ea.lwp, ea.el, ea.cl
  FROM employeeattendance ea
  JOIN employeemaster em ON em.id = ea.empid AND em.branchid = ea.branchid
 WHERE ea.branchid = 1 ORDER BY ea.empid;

-- =============================================================================
-- EXPECTED SALARY CALCULATIONS (for reference when testing the UI)
-- =============================================================================
-- Working days in Dec 2026 = 26 (payroll setting)
--
-- EMP001 — Ramesh (Manager, 0 LWP):
--   Basic=35000  HRA=14000(40%)  TA=2000  Special=5000
--   Gross = 56000
--   PF_Emp = 1800 (capped, 12% of 15000)   ESIC_Emp = 420 (0.75% × 56000, >21000 limit → 0 actually)
--   PT = 200 (slab: >20000)
--   Net ≈ 56000 - 1800 - 0 - 200 = 54000
--   Employer: PF_ER=1800  ESIC_ER=0
--
-- EMP002 — Suresh (Accountant, 0 LWP):
--   Basic=22000  HRA=8800  TA=1500  Special=2500
--   Gross = 34800
--   PF_Emp = 1800 (capped)  PT = 200
--   Net ≈ 34800 - 1800 - 200 = 32800
--
-- EMP003 — Priya (Clerk, 2 LWP):
--   Basic=14000  HRA=5600  TA=800  Special=1200
--   Gross = 21600 (before LWP)
--   LWP deduct = 14000 ÷ 26 × 2 = 1077
--   Adjusted Gross ≈ 20523
--   PF_Emp = 1800 (capped)  ESIC_Emp = 154 (0.75% × 20523, within 21000 limit)
--   PT = 150 (slab: 15001–20000)
--   Net ≈ 20523 - 1077 - 1800 - 154 - 150 ≈ 17342
--
-- EMP004 — Mahendra (Guard, 1 LWP):
--   Basic=10000  HRA=4000  TA=500  Special=500
--   Gross = 15000 (before LWP)
--   LWP deduct = 10000 ÷ 26 × 1 = 385
--   Adjusted Gross ≈ 14615
--   PF_Emp = 1200 (12% of 10000, under ceiling)
--   ESIC_Emp = 110 (0.75% × 14615)
--   PT = 150 (slab: 10001–15000)
--   Net ≈ 14615 - 385 - 1200 - 110 - 150 ≈ 12770
-- =============================================================================
