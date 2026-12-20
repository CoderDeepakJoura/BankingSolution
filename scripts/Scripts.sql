-- =============================================================================
-- BankingPlatform — Master Setup Script (PostgreSQL)
-- =============================================================================
-- SAFE TO RUN ANY TIME.  Every statement is idempotent:
--   • CREATE TABLE   IF NOT EXISTS  → skips if table already exists
--   • CREATE INDEX   IF NOT EXISTS  → skips if index already exists
--   • ALTER TABLE    ADD COLUMN IF NOT EXISTS → skips if column already exists
--   • CREATE OR REPLACE FUNCTION/TRIGGER → always updates to latest version
--
-- HOW TO USE:
--   1. New database  : run everything — it creates the full schema.
--   2. Existing DB   : run everything — new tables/columns are added,
--                      existing data is untouched.
--   3. Added a column: add an ALTER TABLE … ADD COLUMN IF NOT EXISTS line
--                      in the "INCREMENTAL COLUMN ADDITIONS" section at bottom.
--   4. Added a table : add a CREATE TABLE IF NOT EXISTS block anywhere above
--                      the INCREMENTAL section (respecting FK order).
-- =============================================================================


-- =============================================================================
-- SECTION 1 : SIMPLE LOOKUP / REFERENCE TABLES  (no cross-table FKs)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public."user" (
    id        INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid  INT            NOT NULL,
    username  VARCHAR(255)   NOT NULL,
    password  VARCHAR(255),
    issu      INT            DEFAULT 0,
    isbranchsu INT           DEFAULT 0,
    isauthorized INT         DEFAULT 0,
    usertype  INT,
    lastseenversion VARCHAR(20) DEFAULT '0.0.0',
    CONSTRAINT users_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS public.zone (
    id         INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid   INTEGER        NOT NULL,
    zonename   VARCHAR(255)   NOT NULL,
    zonenamesl VARCHAR(255),
    zonecode   VARCHAR(255)   NOT NULL,
    CONSTRAINT zones_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_zone_id_zonename_zonecode"
    ON public.zone (id, zonename, zonecode);

CREATE TABLE IF NOT EXISTS thana (
    id         INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid   INTEGER        NOT NULL DEFAULT 1,
    thananame  VARCHAR(255)   NOT NULL,
    thananamesl VARCHAR(255),
    thanacode  VARCHAR(255)   NOT NULL,
    CONSTRAINT thana_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_thana_id_thananame_thanacode"
    ON public.thana (id, thananame, thanacode);

CREATE TABLE IF NOT EXISTS postoffice (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INTEGER        NOT NULL DEFAULT 1,
    postofficename  VARCHAR(255)   NOT NULL,
    postofficenamesl VARCHAR(255),
    postofficecode  VARCHAR(255)   NOT NULL,
    CONSTRAINT postoffice_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_postoffice_id_postofficename_postofficecode"
    ON public.postoffice (id, postofficename, postofficecode);

CREATE TABLE IF NOT EXISTS tehsil (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER        NOT NULL DEFAULT 1,
    tehsilname  VARCHAR(255)   NOT NULL,
    tehsilnamesl VARCHAR(255),
    tehsilcode  VARCHAR(255)   NOT NULL,
    CONSTRAINT tehsil_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_tehsil_id_tehsilname_tehsilcode"
    ON public.tehsil (id, tehsilname, tehsilcode);

CREATE TABLE IF NOT EXISTS category (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INTEGER        NOT NULL DEFAULT 1,
    categoryname VARCHAR(255)   NOT NULL,
    categorynamesl VARCHAR(255),
    CONSTRAINT category_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_category_id_categoryname"
    ON public.category (id, categoryname);

CREATE TABLE IF NOT EXISTS caste (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER        NOT NULL,
    categoryid  INTEGER        NOT NULL,
    description VARCHAR(255)   NOT NULL,
    descriptionsl VARCHAR(255),
    CONSTRAINT caste_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_caste_id_castedescription"
    ON public.caste (id, description);

CREATE TABLE IF NOT EXISTS occupation (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INTEGER        NOT NULL DEFAULT 1,
    description  VARCHAR(255)   NOT NULL,
    descriptionsl VARCHAR(255),
    CONSTRAINT occupation_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_occupation_id_description"
    ON public.occupation (id, description);

CREATE TABLE IF NOT EXISTS relation (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) PRIMARY KEY,
    description   VARCHAR(255)   NOT NULL,
    descriptionsl VARCHAR(255)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_relation_id_relationdescription"
    ON public.relation (id);

CREATE TABLE IF NOT EXISTS patwar (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INTEGER        NOT NULL DEFAULT 1,
    description  VARCHAR(255)   NOT NULL,
    descriptionsl VARCHAR(255),
    CONSTRAINT patwar_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS state (
    id        INT PRIMARY KEY GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    statecode VARCHAR(10)    NOT NULL,
    statename VARCHAR(50)    NOT NULL
);

CREATE TABLE IF NOT EXISTS errorlog (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INTEGER        NOT NULL,
    userid       INT            NOT NULL,
    errormessage VARCHAR(2000)  NOT NULL,
    stacktrace   VARCHAR(4000)  NOT NULL,
    innerexception VARCHAR(4000),
    errordatetime TIMESTAMP(3)  NOT NULL,
    functionname VARCHAR(255)   NOT NULL,
    screenname   VARCHAR(255)   NOT NULL,
    CONSTRAINT error_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS refreshtoken (
    id               SERIAL PRIMARY KEY,
    token            TEXT                        NOT NULL,
    userid           INTEGER                     NOT NULL,
    branchid         INTEGER                     NOT NULL,
    claimssnapshot   TEXT                        NOT NULL,
    expiresat        TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    isrevoked        BOOLEAN                     NOT NULL,
    createdat        TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    replacedbytoken  TEXT NULL
);


-- =============================================================================
-- SECTION 2 : CORE MASTER TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS branchmaster (
    id                         INT GENERATED ALWAYS AS IDENTITY,
    branchmaster_societyid     INT           NOT NULL,
    branchmaster_code          VARCHAR(20)   NOT NULL,
    branchmaster_name          VARCHAR(200)  NOT NULL,
    branchmaster_namesl        VARCHAR(250),
    branchmaster_addressline   VARCHAR(200)  NOT NULL,
    branchmaster_addresslinesl VARCHAR(250),
    branchmaster_addresstype   INT           NOT NULL,
    branchmaster_stationid     INT           NOT NULL,
    branchmaster_phoneprefix1  VARCHAR(5)    NOT NULL,
    branchmaster_phoneno1      VARCHAR(20)   NOT NULL,
    branchmaster_phonetype1    INT           NOT NULL,
    branchmaster_phoneprefix2  VARCHAR(5),
    branchmaster_phoneno2      VARCHAR(20),
    branchmaster_phonetype2    INT,
    branchmaster_ismainbranch  SMALLINT      NOT NULL,
    branchmaster_seqno         INT,
    branchmaster_emailid       VARCHAR(50)   NOT NULL,
    branchmaster_pincode       VARCHAR(50)   NOT NULL,
    branchmaster_tehsilid      INT           NOT NULL,
    branchmaster_gstino        VARCHAR(25)   NOT NULL DEFAULT '',
    branchmaster_gstnoissuedate TIMESTAMP(3) NOT NULL DEFAULT '0001-01-01',
    branchmaster_stateid       INT           NOT NULL,
    CONSTRAINT branchmaster_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS accountheadtype (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER        NOT NULL DEFAULT 1,
    description VARCHAR(255)   NOT NULL,
    descriptionsl VARCHAR(255),
    categoryid  INT            NOT NULL,
    CONSTRAINT accountheadtype_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS accounthead (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid         INTEGER        NOT NULL DEFAULT 1,
    name             VARCHAR(255)   NOT NULL,
    namesl           VARCHAR(255),
    headcode         BIGINT         NOT NULL,
    accountheadtypeid INT           NOT NULL,
    parentid         INT            NULL,
    isannexure       SMALLINT       NULL,
    showinreport     SMALLINT       NULL,
    CONSTRAINT accounthead_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS daybeginendinfo (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INT            NOT NULL,
    workingdate  TIMESTAMP(3)   NOT NULL,
    lateststatus INT            NOT NULL,
    remarks      VARCHAR(250)   NOT NULL,
    CONSTRAINT daybeginendinfo_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS daybeginendinfodetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid          INT            NOT NULL,
    daybeginendinfoid INT            NOT NULL,
    entrydatetime     TIMESTAMP(3)   NOT NULL,
    userid            INT            NOT NULL,
    status            INT            NOT NULL,
    CONSTRAINT daybeginendinfodetail_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT daybeginendinfodetail_daybeginendinfo_fkey
        FOREIGN KEY (daybeginendinfoid, branchid)
        REFERENCES daybeginendinfo (id, branchid)
);

CREATE TABLE IF NOT EXISTS village (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INT            NOT NULL,
    villagename  VARCHAR(100)   NOT NULL,
    villagenamesl VARCHAR(100),
    zoneid       INT            NOT NULL,
    thanaid      INT            NOT NULL,
    postofficeid INT            NOT NULL,
    tehsilid     INT            NOT NULL,
    pincode      INT            NOT NULL DEFAULT 0,
    patwarid     INT            NOT NULL,
    CONSTRAINT village_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_village_id_name"
    ON public.village (id, villagename);

CREATE TABLE IF NOT EXISTS branchsession (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INT            NOT NULL,
    sessionfrom INT            NOT NULL,
    sessionto   INT            NOT NULL,
    fromdate    TIMESTAMP(3)   NOT NULL,
    todate      TIMESTAMP(3)   NOT NULL,
    iscurrent   BOOLEAN        NOT NULL DEFAULT FALSE,
    isfirst     BOOLEAN        NOT NULL DEFAULT FALSE,
    CONSTRAINT branchsession_pkey PRIMARY KEY (id, branchid)
);
CREATE INDEX IF NOT EXISTS idx_branch_session_branch_id
    ON branchsession (branchid);


-- =============================================================================
-- SECTION 3 : SETTINGS TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS generalsettings (
    id                          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                    INTEGER        NOT NULL DEFAULT 1,
    admissionfeeaccountid       INT            NOT NULL,
    admissionfeeamount          NUMERIC(18,2)  NOT NULL,
    defaultcashaccountid        INT            NOT NULL,
    minimummemberage            INT            NOT NULL,
    sharemoneypercentageforloan NUMERIC(5,2)   NOT NULL,
    bankfdmaturityreminder      BOOLEAN        NOT NULL DEFAULT FALSE,
    bankfdmaturityreminderdays  INT,
    CONSTRAINT generalsettings_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS accountsettings (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid            INTEGER        NOT NULL DEFAULT 1,
    accountverification BOOLEAN        NOT NULL DEFAULT FALSE,
    memberkyc           BOOLEAN        NOT NULL DEFAULT FALSE,
    savingaccountlength INT            NOT NULL,
    loanaccountlength   INT            NOT NULL,
    fdaccountlength     INT            NOT NULL,
    rdaccountlength     INT            NOT NULL,
    shareaccountlength  INT            NOT NULL,
    CONSTRAINT accountsettings_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS vouchersettings (
    id                    INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid              INTEGER        NOT NULL DEFAULT 1,
    voucherprinting       BOOLEAN        NOT NULL DEFAULT FALSE,
    singlevoucherentry    BOOLEAN        NOT NULL DEFAULT FALSE,
    vouchernumbersetting  INT            NOT NULL DEFAULT 1,
    autoverification      BOOLEAN        NOT NULL DEFAULT FALSE,
    receiptnosetting      BOOLEAN        NOT NULL DEFAULT FALSE,
    CONSTRAINT vouchersettings_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS tdssettings (
    id                        INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                  INTEGER        NOT NULL DEFAULT 1,
    bankfdtdsapplicability    BOOLEAN        NOT NULL DEFAULT FALSE,
    bankfdtdsrate             NUMERIC(5,2)   NOT NULL DEFAULT 0.00,
    bankfdtdsdeductionfrequency INT          NOT NULL DEFAULT 1,
    bankfdtdsledgeraccountid  INT            NOT NULL DEFAULT 0,
    CONSTRAINT tdssettings_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS printingsettings (
    id                    INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid              INTEGER        NOT NULL DEFAULT 1,
    fdreceiptsetting      BOOLEAN        NOT NULL DEFAULT FALSE,
    rdcertificatesetting  BOOLEAN        NOT NULL DEFAULT FALSE,
    CONSTRAINT printingsettings_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS voucherprintsettings (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INTEGER  NOT NULL,
    vouchertype     INTEGER  NOT NULL,
    vouchersubtype  INTEGER  NOT NULL,
    isenabled       BOOLEAN  NOT NULL DEFAULT FALSE,
    copies          INTEGER  NOT NULL DEFAULT 1,
    CONSTRAINT voucherprintsettings_pkey PRIMARY KEY (id),
    CONSTRAINT uq_voucherprintsettings UNIQUE (branchid, vouchertype, vouchersubtype)
);

CREATE TABLE IF NOT EXISTS superusersettings (
    id                          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                    INTEGER   NOT NULL DEFAULT 1,
    allowsavinginterestchange   BOOLEAN   NOT NULL DEFAULT FALSE,
    allowfdinterestchange       BOOLEAN   NOT NULL DEFAULT FALSE,
    allowrdinterestchange       BOOLEAN   NOT NULL DEFAULT FALSE,
    allowloaninterestchange     BOOLEAN   NOT NULL DEFAULT FALSE,
    enableibtransactions        BOOLEAN   NOT NULL DEFAULT TRUE,
    allowgstdeduction           BOOLEAN   NOT NULL DEFAULT TRUE,
    CONSTRAINT superusersettings_pkey PRIMARY KEY (id, branchid)
);


-- =============================================================================
-- SECTION 4 : MEMBER TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS member (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid             INT            NOT NULL,
    defareabrId          INT            NOT NULL,
    membertype           INT,
    nominalmembershipno  VARCHAR(20),
    permanentmembershipno VARCHAR(20),
    membername           VARCHAR(100)   NOT NULL,
    membernamesl         VARCHAR(100),
    relativename         VARCHAR(100)   NOT NULL,
    relativenamesl       VARCHAR(100),
    relationid           INT            NOT NULL,
    gender               INT            NOT NULL,
    dob                  TIMESTAMP(3)   NOT NULL,
    casteid              INT            NOT NULL,
    categoryid           INT            NOT NULL,
    joiningdate          TIMESTAMP(3)   NOT NULL,
    occupationid         INT            NOT NULL,
    phoneprefix1         VARCHAR(5)     NOT NULL,
    phonetype1           INT            NOT NULL,
    phoneno1             VARCHAR(20)    NOT NULL,
    phoneprefix2         VARCHAR(5),
    phonetype2           INT,
    phoneno2             VARCHAR(20),
    memberstatus         INT            NOT NULL,
    memberstatusdate     TIMESTAMP(3)   NOT NULL,
    email1               VARCHAR(100),
    email2               VARCHAR(100),
    CONSTRAINT member_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_member_id_brid"
    ON public.member (id, branchid);

CREATE TABLE IF NOT EXISTS membernomineedetails (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid            INT            NOT NULL,
    memberid            INT            NOT NULL,
    nomineename         VARCHAR(100)   NOT NULL,
    nomrelativename     VARCHAR(100),
    relationid          INT            NOT NULL,
    relationwithmember  INT            NOT NULL,
    age                 INT            NOT NULL,
    dob                 TIMESTAMP(3)   NOT NULL,
    isminor             SMALLINT,
    nameofguardian      VARCHAR(100),
    nameofguardiansl    VARCHAR(100),
    nominationdate      TIMESTAMP(3),
    aadhaarcardno       VARCHAR(25)    NOT NULL,
    pancardno           VARCHAR(25),
    percentageshare     NUMERIC(5,2)   NOT NULL,
    CONSTRAINT membernomineedetails_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_membernomineedetails_member
        FOREIGN KEY (memberid, branchid)
        REFERENCES member (id, branchid) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MemberNomineeDetails_id_brid"
    ON public.membernomineedetails (id, branchid);

CREATE TABLE IF NOT EXISTS memberlocationdetails (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INT            NOT NULL,
    memberid     INT            NOT NULL,
    addressline1 VARCHAR(150)   NOT NULL,
    addresslinesl1 VARCHAR(150),
    addressline2 VARCHAR(150),
    addresslinesl2 VARCHAR(150),
    villageid1   INT            NOT NULL,
    villageid2   INT,
    po1          INT            NOT NULL,
    po2          INT,
    tehsil1      INT            NOT NULL,
    tehsil2      INT,
    thanaid1     INT            NOT NULL,
    thanaid2     INT,
    zoneid1      INT            NOT NULL,
    zoneid2      INT,
    CONSTRAINT memberlocationdetails_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_memberlocationdetails_member
        FOREIGN KEY (memberid, branchid)
        REFERENCES member (id, branchid) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MemberLocationDetails_id_brid"
    ON public.memberlocationdetails (id, branchid);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MemberLocationDetails_MemberId_BranchId"
    ON public.memberlocationdetails (memberid, branchid);

CREATE TABLE IF NOT EXISTS memberdocdetails (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid       INT            NOT NULL,
    memberid       INT            NOT NULL,
    pancardno      VARCHAR(20)    NOT NULL,
    aadhaarcardno  VARCHAR(20)    NOT NULL,
    memberpicext   VARCHAR(10)    NOT NULL,
    membersignext  VARCHAR(10)    NOT NULL,
    CONSTRAINT memberdocdetails_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_memberdocdetails_member
        FOREIGN KEY (memberid, branchid)
        REFERENCES member (id, branchid) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MemberDocDetails_id_brid"
    ON public.memberdocdetails (id, branchid);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MemberDocDetails_MemberId_BranchId"
    ON public.memberdocdetails (memberid, branchid);


-- =============================================================================
-- SECTION 5 : ACCOUNT MASTER & RELATED
-- =============================================================================

CREATE TABLE IF NOT EXISTS accountmaster (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid         INT            NOT NULL,
    headid           INT            NOT NULL,
    headcode         BIGINT         NOT NULL,
    acctypeid        INT            NOT NULL,
    generalproductid INT,
    accountnumber    VARCHAR(50)    NOT NULL,
    accprefix        VARCHAR(20),
    accsuffix        INT,
    accountname      VARCHAR(100),
    accountnamesl    VARCHAR(100),
    memberid         INT,
    memberbranchid   INT,
    accopeningdate   DATE,
    isaccclosed      BOOLEAN,
    closingdate      DATE,
    closingremarks   VARCHAR(255),
    isaccaddedmanually SMALLINT,
    isjointaccount   SMALLINT,
    issuspenseaccount SMALLINT,
    relativename     VARCHAR(100),
    gender           INT,
    phoneno1         VARCHAR(20),
    email            VARCHAR(100),
    addressline      VARCHAR(150),
    dob              TIMESTAMP(3),
    addedusing       VARCHAR(2),
    CONSTRAINT accountmaster_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_accountmaster_id_branchid_accname_"
    ON public.accountmaster (id, branchid, accountname);

CREATE TABLE IF NOT EXISTS accgstinfo (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INT            NOT NULL,
    accid        INT            NOT NULL,
    stateid      INT            NOT NULL,
    gstinno      VARCHAR(20)    NOT NULL,
    addressline1 VARCHAR(200),
    addressline2 VARCHAR(200),
    CONSTRAINT accgstinfo_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS accopeningbalance (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INTEGER        NOT NULL,
    accountid       INT            NOT NULL,
    openingamount   NUMERIC(18,2)  NOT NULL,
    entrytype       VARCHAR(10)    NOT NULL,
    overdueamount   NUMERIC(18,2),
    openinginterest NUMERIC(18,2),
    acctypeid       INT,
    overduedate     TIMESTAMP(3),
    openingnoofkist INT,
    fdintpayable    NUMERIC(18,2),
    tdsamount       NUMERIC(18,2),
    CONSTRAINT accopeningbalance_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS accountnomineeinfo (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid            INTEGER        NOT NULL,
    accountid           INTEGER        NOT NULL,
    nomineename         VARCHAR(255)   NOT NULL,
    nomineedob          TIMESTAMP(3)   NOT NULL,
    relationwithaccholder INT          NOT NULL,
    addressline         VARCHAR(500)   NOT NULL,
    nomineedate         TIMESTAMP(3)   NOT NULL,
    isminor             SMALLINT       NOT NULL,
    nameofguardian      VARCHAR(255),
    CONSTRAINT accountnomineeinfo_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_accountnomineeinfo_accountmaster
        FOREIGN KEY (accountid, branchid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS accountdocdetails (
    id        INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid  INT            NOT NULL,
    accountid INT            NOT NULL,
    picext    VARCHAR(10)    NOT NULL,
    signext   VARCHAR(10)    NOT NULL,
    CONSTRAINT accountdocdetails_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_accountdocdetails_accountmaster
        FOREIGN KEY (accountid, branchid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS jointaccountinfo (
    id                         INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                   INT            NOT NULL,
    accountname                VARCHAR(255)   NOT NULL,
    relationwithaccholder      INT            NOT NULL,
    dob                        TIMESTAMP(3)   NOT NULL,
    addressline                VARCHAR(500)   NOT NULL,
    gender                     INT            NOT NULL,
    memberid                   INT            NOT NULL,
    memberbrid                 INT            NOT NULL,
    jointwithaccountid         INT            NOT NULL,
    jointaccholderaccountnumber VARCHAR(50)   NOT NULL,
    CONSTRAINT jointaccountinfo_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_jointaccountinfo_accountmaster
        FOREIGN KEY (jointwithaccountid, branchid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS jointaccountwithdrawalinfo (
    id                                      INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                                INT         NOT NULL,
    accountid                               INT         NOT NULL,
    minimumpersonsrequiredforwithdrawal     INT         NOT NULL,
    jointaccountholdercompulsoryforwithdrawal SMALLINT  NOT NULL,
    CONSTRAINT jointaccountwithdrawalinfo_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_jointaccountwithdrawalinfo_accountmaster
        FOREIGN KEY (accountid, branchid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE
);


-- =============================================================================
-- SECTION 6 : VOUCHER TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS voucher (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT            NOT NULL,
    voucherno        INT            NOT NULL,
    vouchertype      INT            NOT NULL,
    vouchersubtype   INT            NOT NULL,
    voucherdate      TIMESTAMP(3)   NOT NULL,
    actualtime       TIMESTAMP(3)   NULL,
    vouchernarration VARCHAR(500)   NULL,
    voucherstatus    VARCHAR(2)     NOT NULL,
    addedby          INT            NULL,
    modifiedby       INT            NULL,
    verifiedby       INT            NULL,
    otherbrid        INT            NULL,
    CONSTRAINT voucher_pkey PRIMARY KEY (id, brid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_voucher_id_brid"
    ON public.voucher (id, brid);

CREATE TABLE IF NOT EXISTS vouchercreditdebitdetails (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT            NOT NULL,
    voucherid        INT            NOT NULL,
    accountid        INT            NOT NULL,
    accheadcode      BIGINT         NOT NULL,
    voucheramount    NUMERIC(24,2)  NOT NULL,
    voucherentrytype VARCHAR(2)     NOT NULL,
    narration        VARCHAR(300)   NULL,
    entrystatus      VARCHAR(10)    NOT NULL,
    valuedate        TIMESTAMP(3)   NOT NULL,
    voucherseqno     INT            NOT NULL,
    voucherstatus    VARCHAR(10)    NULL,
    hcl1             INT            NOT NULL,
    hcl2             INT            NOT NULL,
    hcl3             INT            NOT NULL,
    intdr            NUMERIC(24,2)  NULL,
    intcr            NUMERIC(24,2)  NULL,
    expenseamt       NUMERIC(24,2)  NULL,
    CONSTRAINT vouchercreditdebitdetails_pkey PRIMARY KEY (id, brid),
    CONSTRAINT fk_vouchercreditdebitdetails_voucher
        FOREIGN KEY (voucherid, brid)
        REFERENCES voucher (id, brid) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_VoucherCreditDebitDetails_id_brid"
    ON public.vouchercreditdebitdetails (id, brid);

CREATE TABLE IF NOT EXISTS vouchersavingdetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT            NOT NULL,
    vacccrdrid        INT            NULL,
    operation         VARCHAR(3)     NULL,
    accid             INT            NULL,
    amt               NUMERIC(24,2)  NULL,
    chequebookid      INT            NULL,
    chequeno          INT            NULL,
    valuedate         TIMESTAMP(3)   NULL,
    voucherdate       TIMESTAMP(3)   NULL,
    vouchermainstatus VARCHAR(2)     NULL,
    voucherid         INT,
    CONSTRAINT vouchersavingdetail_pkey PRIMARY KEY (id, brid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_vouchersavingdetail_id_brid"
    ON public.vouchersavingdetail (id, brid);

CREATE TABLE IF NOT EXISTS voucherrecintdetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT            NOT NULL,
    vacccrdrid        INT            NOT NULL,
    voucherid         INT            NOT NULL,
    voucherno         INT            NOT NULL,
    entrydate         TIMESTAMP(3)   NOT NULL,
    valuedate         TIMESTAMP(3)   NOT NULL,
    intcatid          INT            NOT NULL,
    pamt              FLOAT          NULL,
    accid             INT            NOT NULL,
    intdr             FLOAT          NOT NULL,
    intcr             FLOAT          NOT NULL,
    vouchermainstatus VARCHAR(2)     NULL,
    CONSTRAINT voucherrecintdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS vrodreserve (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT              NOT NULL,
    vacccrdrid  INT              NULL,
    voucherid   INT              NULL,
    date        TIMESTAMP        NOT NULL,
    accid       INT              NOT NULL,
    debit       NUMERIC(18,2)    NOT NULL DEFAULT 0,
    credit      NUMERIC(18,2)    NOT NULL DEFAULT 0,
    productid   INT              NOT NULL,
    CONSTRAINT pk_vrodreserve PRIMARY KEY (id, brid)
);


-- =============================================================================
-- SECTION 6b : NPA TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS npaplanmaster (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                 INT             NOT NULL,
    code                 VARCHAR(50)     NOT NULL,
    description          VARCHAR(500)    NULL,
    ishoupdated          SMALLINT        NULL,
    calnpadate           INT             NOT NULL DEFAULT 0,
    ovrduePeriodorinst   INT             NOT NULL DEFAULT 1,
    calnpafromloandate   SMALLINT        NOT NULL DEFAULT 0,
    CONSTRAINT pk_npaplanmaster PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS npaplancategory (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT             NOT NULL,
    parentid         INT             NULL,
    isgroup          VARCHAR(2)      NULL,
    planid           INT             NULL,
    periodfrom       INT             NULL,
    periodto         INT             NULL,
    provisioningperc FLOAT           NULL,
    intmaxperiod     INT             NULL,
    description      VARCHAR(100)    NULL,
    descriptionsl    VARCHAR(100)    NULL,
    seqno            INT             NULL,
    ishoupdated      SMALLINT        NULL,
    allprinoverdue   SMALLINT        NOT NULL DEFAULT 0,
    CONSTRAINT pk_npaplancategory PRIMARY KEY (id, brid)
);

-- =============================================================================
-- SECTION 6c : LOAN EXPENSE CATEGORY
-- =============================================================================

CREATE TABLE IF NOT EXISTS expensecategory (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT           NOT NULL,
    code          VARCHAR(20)   NULL,
    description   VARCHAR(100)  NULL,
    descriptionsl VARCHAR(200)  NULL,
    CONSTRAINT expensecategory_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_expensecategory_code        UNIQUE (brid, code),
    CONSTRAINT uq_expensecategory_description UNIQUE (brid, description)
);

-- =============================================================================
-- SECTION 6d : GST TAX TYPE
-- =============================================================================

CREATE TABLE IF NOT EXISTS taxtype (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT           NOT NULL,
    description     VARCHAR(50)   NULL,
    descriptionsl   VARCHAR(100)  NULL,
    code            VARCHAR(10)   NULL,
    appliedin       INT           NULL,
    isut            SMALLINT      NULL,
    calculatedfrom  INT           NOT NULL DEFAULT 1,
    seqno           INT           NOT NULL DEFAULT 1,
    inaccid         INT           NOT NULL DEFAULT 0,
    outaccid        INT           NOT NULL DEFAULT 0,
    CONSTRAINT taxtype_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_taxtype_code        UNIQUE (brid, code),
    CONSTRAINT uq_taxtype_description UNIQUE (brid, description)
);

-- =============================================================================
-- SECTION 6e : GST TAX GROUP
-- =============================================================================

CREATE TABLE IF NOT EXISTS taxgroup (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                INT           NOT NULL,
    description         VARCHAR(50)   NOT NULL,
    descriptionsl       VARCHAR(50)   NULL,
    code                VARCHAR(10)   NULL,
    printingformat      INT           NULL,
    isstatmandatory     BOOLEAN       NOT NULL DEFAULT FALSE,
    isshippingmandatory BOOLEAN       NOT NULL DEFAULT FALSE,
    isbillingmandatory  BOOLEAN       NOT NULL DEFAULT FALSE,
    CONSTRAINT taxgroup_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_taxgroup_code        UNIQUE (brid, code),
    CONSTRAINT uq_taxgroup_description UNIQUE (brid, description)
);

CREATE TABLE IF NOT EXISTS taxgrouptype (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT NOT NULL,
    taxgroupid  INT NOT NULL,
    taxtypeid   INT NOT NULL,
    CONSTRAINT taxgrouptype_pkey PRIMARY KEY (id, brid)
);

-- =============================================================================
-- SECTION 6f : GST TAX MASTER
-- =============================================================================

CREATE TABLE IF NOT EXISTS tax (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT           NOT NULL,
    name            VARCHAR(100)  NOT NULL,
    namesl          VARCHAR(100)  NULL,
    taxcode         INT           NOT NULL DEFAULT 0,
    introductiondate DATE         NOT NULL,
    taxaccountid    INT           NOT NULL DEFAULT 0,
    alias           VARCHAR(30)   NOT NULL,
    aliassl         VARCHAR(50)   NULL,
    taxpercentage   FLOAT         NOT NULL DEFAULT 0,
    parenttaxid     INT           NOT NULL DEFAULT 0,
    evaluatedon     INT           NOT NULL DEFAULT 1,
    oldtaxid        INT           NOT NULL DEFAULT 0,
    tcid            INT           NOT NULL DEFAULT 0,
    taxgroupid      INT           NULL,
    CONSTRAINT tax_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_tax_name  UNIQUE (brid, name),
    CONSTRAINT uq_tax_alias UNIQUE (brid, alias)
);

CREATE TABLE IF NOT EXISTS taxdetail (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT   NOT NULL,
    taxid       INT   NOT NULL,
    detaildate  DATE  NOT NULL,
    taxtypeid   INT   NOT NULL,
    nratio      FLOAT NOT NULL DEFAULT 1,
    dratio      FLOAT NOT NULL DEFAULT 1,
    evaluatedon INT   NOT NULL DEFAULT 1,
    percentage  FLOAT NOT NULL DEFAULT 0,
    CONSTRAINT taxdetail_pkey PRIMARY KEY (id, brid)
);

-- =============================================================================
-- SECTION 6g : GST BILL BOOK
-- =============================================================================

CREATE TABLE IF NOT EXISTS billbook (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT          NOT NULL,
    description       VARCHAR(100) NOT NULL,
    billnoprefix      VARCHAR(5)   NULL,
    billnofrom        INT          NOT NULL DEFAULT 1,
    billnogeneration  SMALLINT     NOT NULL DEFAULT 1,
    CONSTRAINT billbook_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_billbook_description UNIQUE (brid, description)
);

-- Section 6h: GST Setting
CREATE TABLE IF NOT EXISTS gstsetting (
    brid               INT NOT NULL,
    roundoffexpaccid   INT NOT NULL,
    roundoffincaccid   INT NOT NULL,
    CONSTRAINT gstsetting_pkey PRIMARY KEY (brid),
    CONSTRAINT chk_gstsetting_diff_accounts CHECK (roundoffexpaccid <> roundoffincaccid)
);

-- =============================================================================
-- SECTION 6i: SERVICE MASTER TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS service (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    name            VARCHAR(100)    NOT NULL,
    sac             VARCHAR(20)     NOT NULL,
    otherreceipts   DECIMAL(18,2)   NOT NULL DEFAULT 0,
    deductrefunds   DECIMAL(18,2)   NOT NULL DEFAULT 0,
    penalties       DECIMAL(18,2)   NOT NULL DEFAULT 0,
    isincludetax    BOOLEAN         NOT NULL DEFAULT FALSE,
    purchaseaccid   INT             NOT NULL,
    CONSTRAINT service_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_service_name UNIQUE (brid, name)
);

CREATE TABLE IF NOT EXISTS servicetaxrule (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    serviceid       INT             NOT NULL,
    applicabledate  TIMESTAMP(3)    NOT NULL,
    taxid           INT             NOT NULL,
    CONSTRAINT servicetaxrule_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS accservicedetail (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT NOT NULL,
    accid       INT NOT NULL,
    serviceid   INT NOT NULL,
    CONSTRAINT accservicedetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS servicetaxtypedet (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT             NOT NULL,
    serviceid   INT             NOT NULL,
    date        TIMESTAMP(3)    NOT NULL,
    taxtypeid   INT             NOT NULL,
    perc        DECIMAL(18,2)   NOT NULL DEFAULT 0,
    CONSTRAINT servicetaxtypedet_pkey PRIMARY KEY (id, brid)
);

-- =============================================================================
-- SECTION 6j: LOAN EXPENSE & GST TRANSACTION TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS stockmain (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    date            TIMESTAMP(3)    NOT NULL,
    vmid            INT             NULL,
    narration       VARCHAR(1000)   NULL,
    taxgroupid      INT             NOT NULL DEFAULT 0,
    isrc            SMALLINT        NULL,
    totalamount     NUMERIC(20,2)   NOT NULL DEFAULT 0,
    roundamount     NUMERIC(20,2)   NULL DEFAULT 0,
    transtypeid     INT             NULL,
    CONSTRAINT stockmain_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS stockbillbookdetail (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    stockmainid     INT             NOT NULL,
    billbookid      INT             NOT NULL,
    billno          INT             NOT NULL,
    date            TIMESTAMP(3)    NOT NULL,
    draccid         INT             NOT NULL,
    CONSTRAINT stockbillbookdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS smdetail (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    stateid         INT             NOT NULL,
    supplytypeid    INT             NOT NULL,
    stockmainid     INT             NOT NULL,
    gstino          VARCHAR(25)     NULL,
    fkid            INT             NULL,
    fkbrid          INT             NOT NULL DEFAULT 0,
    fktypeid        INT             NULL,
    CONSTRAINT smdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS gstservicedetail (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    stockmainid     INT             NOT NULL,
    serviceid       INT             NOT NULL,
    taxid           INT             NOT NULL DEFAULT 0,
    amount          NUMERIC(18,2)   NOT NULL,
    netamount       NUMERIC(18,2)   NOT NULL,
    date            TIMESTAMP(3)    NOT NULL,
    CONSTRAINT gstservicedetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS stocktaxdetail (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    stockmainid     INT             NOT NULL,
    taxtypeid       INT             NOT NULL,
    taxperc         NUMERIC(10,4)   NOT NULL,
    taxamt          NUMERIC(18,2)   NOT NULL,
    CONSTRAINT stocktaxdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS nextbillnumber (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT             NOT NULL,
    brsessid        INT             NOT NULL DEFAULT 0,
    fkid            INT             NOT NULL,
    nextbillno      INT             NOT NULL,
    fktype          INT             NOT NULL,
    CONSTRAINT nextbillnumber_pkey PRIMARY KEY (id, brid),
    CONSTRAINT uq_nextbillnumber UNIQUE (brid, fkid, brsessid, fktype)
);

CREATE TABLE IF NOT EXISTS loanexpense (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                INT             NOT NULL,
    date                TIMESTAMP(3)    NOT NULL,
    loanproductid       INT             NOT NULL,
    draccountid         INT             NOT NULL,
    expensecategoryid   INT             NOT NULL,
    expenseamount       NUMERIC(18,2)   NOT NULL,
    totaltax            NUMERIC(18,2)   NOT NULL DEFAULT 0,
    netamount           NUMERIC(18,2)   NOT NULL,
    remarks             VARCHAR(500)    NULL,
    craccounttypeid     INT             NOT NULL,
    craccountid         INT             NOT NULL,
    stockmainid         INT             NULL,
    voucherid           INT             NULL,
    voucherno           INT             NOT NULL DEFAULT 0,
    addedby             INT             NOT NULL,
    CONSTRAINT loanexpense_pkey PRIMARY KEY (id, brid)
);

-- =============================================================================
-- SECTION 7 : SAVING PRODUCT TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS savingproduct (
    id                            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                      INTEGER        NOT NULL DEFAULT 1,
    productname                   VARCHAR(255)   NOT NULL,
    productcode                   VARCHAR(10)    NOT NULL,
    effectivefrom                 TIMESTAMP(3)   NOT NULL,
    effectivetill                 TIMESTAMP(3),
    isnomineemandatoryinaccmasters BOOLEAN        NOT NULL DEFAULT FALSE,
    CONSTRAINT savingproduct_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS savingproductrules (
    id                 INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid           INTEGER        NOT NULL,
    savingsproductid   INTEGER        NOT NULL,
    acstatementfrequency INTEGER      NOT NULL,
    acretentiondays    INTEGER        NOT NULL,
    minbalanceamt      DECIMAL(18,2)  NOT NULL,
    createddate        TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modifieddate       TIMESTAMP      NULL,
    CONSTRAINT savingproductrules_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_savingproductrules_savingproduct
        FOREIGN KEY (savingsproductid, branchid)
        REFERENCES savingproduct (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savingproductpostingheads (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid             INTEGER        NOT NULL,
    savingsproductid     INTEGER        NOT NULL,
    principalbalheadcode INTEGER        NOT NULL,
    suspendedbalheadcode INTEGER        NOT NULL,
    intpayableheadcode   INTEGER        NOT NULL,
    CONSTRAINT savingproductpostingheads_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_savingproductpostingheads_savingproduct
        FOREIGN KEY (savingsproductid, branchid)
        REFERENCES savingproduct (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savingproductinterestrules (
    id                       INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                 INTEGER        NOT NULL,
    savingsproductid         INTEGER        NOT NULL,
    applicabledate           DATE           NOT NULL,
    rateappliedmethod        INTEGER        NOT NULL,
    intapplicabledate        DATE           NOT NULL,
    calculationmethod        INTEGER        NOT NULL,
    interestrateminvalue     DECIMAL(5,2)   NOT NULL,
    interestratemaxvalue     DECIMAL(5,2)   NOT NULL,
    interestvariationminvalue DECIMAL(5,2)  NOT NULL,
    interestvariationmaxvalue DECIMAL(5,2)  NOT NULL,
    minpostingintamt         DECIMAL(18,2)  NOT NULL,
    minbalforposting         DECIMAL(18,2)  NOT NULL,
    intpostinginterval       INTEGER        NOT NULL,
    intpostingdate           INTEGER        NOT NULL,
    compoundinterval         INTEGER        NOT NULL,
    intcompounddate          INTEGER        NOT NULL,
    actiononintposting       INTEGER        NOT NULL,
    CONSTRAINT savingproductinterestrules_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_savingproductinterestrules_savingproduct
        FOREIGN KEY (savingsproductid, branchid)
        REFERENCES savingproduct (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savingproductbranchwiserule (
    id                      INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                INTEGER        NOT NULL,
    savingproductid         INTEGER        NOT NULL,
    intexpaccount           INTEGER        NOT NULL,
    depwithdrawlimitinterval INT,
    depwithdrawlimit        NUMERIC(18,2),
    daysinayear             INTEGER        NOT NULL DEFAULT 365,
    CONSTRAINT savingproductbranchwiserule_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS savinginterestslab (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid       INTEGER        NOT NULL,
    slabname       VARCHAR(255)   NOT NULL,
    savingproductid INTEGER       NOT NULL,
    applicabledate TIMESTAMP(3)   NOT NULL,
    CONSTRAINT savinginterestslab_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS savinginterestslabdetail (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INTEGER        NOT NULL,
    savingintslabid INTEGER        NOT NULL,
    fromamount      NUMERIC(18,2)  NOT NULL,
    toamount        NUMERIC(18,2)  NOT NULL,
    interestrate    NUMERIC(5,2)   NOT NULL,
    CONSTRAINT savinginterestslabdetail_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_savinginterestslabdetail_savinginterestslab
        FOREIGN KEY (savingintslabid, branchid)
        REFERENCES savinginterestslab (id, branchid) ON DELETE CASCADE
);


-- =============================================================================
-- SECTION 8 : FD PRODUCT TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS fdproduct (
    id                         INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                   INTEGER        NOT NULL DEFAULT 1,
    productname                VARCHAR(255)   NOT NULL,
    productcode                VARCHAR(10)    NOT NULL,
    effectivefrom              TIMESTAMP(3)   NOT NULL,
    effectivetill              TIMESTAMP(3),
    isseparatefdaccountallowed BOOLEAN,
    CONSTRAINT fdproduct_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdproductrules (
    id                        INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                  INTEGER        NOT NULL DEFAULT 1,
    productid                 INT            NOT NULL,
    intaccounttype            INT            NOT NULL,
    fdmaturityreminderinmonths INT,
    fdmaturityreminderindays  INT,
    CONSTRAINT fdproductrules_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdproductpostingheads (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid             INTEGER        NOT NULL DEFAULT 1,
    productid            INT            NOT NULL,
    principalbalheadcode BIGINT         NOT NULL,
    suspendedbalheadcode BIGINT         NOT NULL,
    intpayableheadcode   BIGINT         NOT NULL,
    CONSTRAINT fdproductpostingheads_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdproductinterestrules (
    id                              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                        INTEGER        NOT NULL DEFAULT 1,
    productid                       INT            NOT NULL,
    applicabledate                  TIMESTAMP(3)   NOT NULL,
    interestapplicableon            INT            NOT NULL,
    interestrateminvalue            INT            NOT NULL,
    interestratemaxvalue            INT            NOT NULL,
    interestvariationminvalue       INT            NOT NULL,
    interestvariationmaxvalue       INT            NOT NULL,
    actiononintposting              SMALLINT       NOT NULL,
    postmaturityintratecalculationtype SMALLINT    NOT NULL,
    prematuritycalculationtype      SMALLINT       NOT NULL,
    maturityduenoticeindays         INT            NOT NULL,
    intpostinginterval              INT            NOT NULL,
    intpostingdate                  INT            NOT NULL,
    CONSTRAINT fdproductinterestrules_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdproductbranchwiserule (
    id                       INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                 INTEGER        NOT NULL,
    fdproductid              INTEGER        NOT NULL,
    interestcalculationmethod INTEGER       NOT NULL,
    daysinayear              INTEGER        NOT NULL,
    accnogeneration          INTEGER        NOT NULL,
    intexpenseaccount        INTEGER        NOT NULL,
    closingchargesaccount    INTEGER        NOT NULL,
    intpayableaccount        INTEGER        NOT NULL,
    CONSTRAINT fdproductbranchwiserule_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdinterestslab (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid            INTEGER        NOT NULL,
    slabname            VARCHAR(255)   NOT NULL,
    fdproductid         INTEGER        NOT NULL,
    fromdays            INTEGER        NOT NULL,
    todays              INTEGER        NOT NULL,
    compoundinginterval INTEGER        NOT NULL,
    CONSTRAINT fdinterestslab_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdinterestslabinfo (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid      INTEGER        NOT NULL,
    fdproductid   INTEGER        NOT NULL,
    applicabledate TIMESTAMP(3)  NOT NULL,
    CONSTRAINT fdinterestslabinfo_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_fdinterestslabinfo_fdproduct
        FOREIGN KEY (fdproductid, branchid)
        REFERENCES fdproduct (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS fdinterestslabdetail (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid       INTEGER        NOT NULL,
    fdintslabinfoid INTEGER       NOT NULL,
    fdintslabid    INTEGER        NOT NULL,
    agefrom        NUMERIC(5,2)   NOT NULL,
    ageto          NUMERIC(5,2)   NOT NULL,
    interestrate   NUMERIC(5,2)   NOT NULL,
    CONSTRAINT fdinterestslabdetail_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS fdaccountdetail (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid             INTEGER        NOT NULL,
    accountid            INTEGER        NOT NULL,
    fdamount             NUMERIC(18,2)  NOT NULL,
    fddate               TIMESTAMP(3)   NOT NULL,
    fdmaturitydate       TIMESTAMP(3)   NOT NULL,
    maturityamount       NUMERIC(18,2)  NOT NULL,
    ltdno                INTEGER        NOT NULL,
    fdstatus             INTEGER        NOT NULL,
    fdperiodmonths       INTEGER        NOT NULL,
    fdperioddays         INTEGER        NOT NULL,
    slabid               INTEGER        NULL,
    intrate              NUMERIC(18,4)  NOT NULL,
    intcompinterval      INTEGER        NOT NULL,
    serialno             INTEGER        NOT NULL,
    voucherdate          TIMESTAMP(3)   NOT NULL,
    interestpaidinterval INTEGER        NULL,
    interestpaidamount   NUMERIC(18,2)  NULL,
    misaccid             INTEGER        NULL,
    openingbalance       NUMERIC(18,2)  NULL,
    openingbalancetype   VARCHAR(5)     NULL,
    CONSTRAINT fdaccountdetail_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_fdaccountdetail_accountmaster
        FOREIGN KEY (accountid, branchid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE,
    CONSTRAINT fk_fdaccountdetail_fdinterestslab
        FOREIGN KEY (slabid, branchid)
        REFERENCES fdinterestslab (id, branchid) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS voucherfddetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INTEGER        NOT NULL,
    voucherid         INTEGER        NOT NULL,
    vacccrdrid        INTEGER        NOT NULL,
    fdaccid           INTEGER        NOT NULL,
    fdaccdetid        INTEGER        NOT NULL,
    amountcr          NUMERIC(18,2)  NOT NULL DEFAULT 0,
    amountdr          NUMERIC(18,2)  NOT NULL DEFAULT 0,
    operation         VARCHAR(5)     NOT NULL,
    valuedate         TIMESTAMP(3)   NULL,
    voucherdate       TIMESTAMP(3)   NULL,
    intdr             NUMERIC(18,2)  NULL,
    intcr             NUMERIC(18,2)  NULL,
    vouchermainstatus VARCHAR(2)     NULL,
    CONSTRAINT voucherfddetail_pkey PRIMARY KEY (id, brid),
    CONSTRAINT fk_voucherfddetail_accountmaster
        FOREIGN KEY (fdaccid, brid)
        REFERENCES accountmaster (id, branchid) ON DELETE CASCADE,
    CONSTRAINT fk_voucherfddetail_voucher
        FOREIGN KEY (voucherid, brid)
        REFERENCES voucher (id, brid) ON DELETE RESTRICT
);


-- =============================================================================
-- SECTION 9 : RD PRODUCT TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS rdproduct (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT            NOT NULL,
    productname   VARCHAR(255)   NOT NULL,
    productnamesl VARCHAR(255)   NOT NULL,
    productcode   VARCHAR(10)    NOT NULL,
    effectivefrom TIMESTAMP(3)   NOT NULL,
    CONSTRAINT rdproduct_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS rdproductdefinition (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                 INT         NOT NULL,
    rdproductid          INT         NULL,
    docplanid            INT         NULL,
    minperiodlimitmonths INT         NULL,
    maxperiodlimitmonths INT         NULL,
    CONSTRAINT rdproductdefinition_pkey PRIMARY KEY (id, brid),
    CONSTRAINT rdproductdefinition_rdproduct_fkey
        FOREIGN KEY (rdproductid, brid)
        REFERENCES rdproduct (id, brid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rdproductinterestrules (
    id                       INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    brid                     INT             NOT NULL,
    productid                INT             NULL,
    date                     TIMESTAMP(3)    NULL,
    intratefrom              FLOAT           NULL,
    intrateto                FLOAT           NULL,
    intvariationforaccless   FLOAT           NULL,
    intvariationforaccexceed FLOAT           NULL,
    intpostinginterval       INT             NULL,
    intcompoundinginterval   INT             NULL,
    actonintposting          INT             NULL,
    intrateonpremat          FLOAT           NULL,
    postmaturityintrate      FLOAT           NULL,
    minlockinperioddays      INT             NULL,
    CONSTRAINT rdproductinterestrules_pkey PRIMARY KEY (id, brid),
    CONSTRAINT rdproductinterestrules_rdproduct_fkey
        FOREIGN KEY (productid, brid)
        REFERENCES rdproduct (id, brid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rdproductposting (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    brid                 INT         NOT NULL,
    rdproductid          INT         NULL,
    principalbalheadcode BIGINT      NULL,
    intpayableheadcode   BIGINT      NULL,
    CONSTRAINT rdproductposting_pkey PRIMARY KEY (id, brid),
    CONSTRAINT rdproductposting_rdproduct_fkey
        FOREIGN KEY (rdproductid, brid)
        REFERENCES rdproduct (id, brid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rdproductbranchwiserule (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT             NOT NULL,
    rdproductid       INT             NOT NULL,
    intformula        INT             NOT NULL,
    accnogeneration   VARCHAR(2)      NULL,
    printcertificate  SMALLINT        NULL,
    intexpaccid       INT             NULL,
    penaltyincaccid   INT             NULL,
    closingchargesacc INT             NULL,
    kistaftermaturity SMALLINT        DEFAULT 0 NULL,
    paymentdatetype   SMALLINT        NULL,
    noofdayormonth    INT             NULL,
    CONSTRAINT rdproductbranchwiserule_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS rdinterestslab (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid       INTEGER        NOT NULL,
    rdproductid    INTEGER        NOT NULL,
    slabname       VARCHAR(50)    NOT NULL,
    applicabledate TIMESTAMP(3)   NOT NULL,
    CONSTRAINT rdinterestslab_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS rdinterestslabdetail (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INTEGER        NOT NULL,
    rdintslabid  INTEGER        NOT NULL,
    slabno       INTEGER        NOT NULL,
    fromamount   NUMERIC(18,2)  NOT NULL DEFAULT 0,
    toamount     NUMERIC(18,2)  NOT NULL,
    kistinterval VARCHAR(20)    NOT NULL,
    periodfrom   INTEGER        NOT NULL,
    periodto     INTEGER        NOT NULL,
    interestrate NUMERIC(5,2)   NOT NULL,
    CONSTRAINT rdinterestslabdetail_pkey PRIMARY KEY (id, branchid),
    CONSTRAINT fk_rdinterestslabdetail_rdinterestslab
        FOREIGN KEY (rdintslabid, branchid)
        REFERENCES rdinterestslab (id, branchid) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rdaccountdetail (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                INT                 NOT NULL,
    accid               INT                 NULL,
    rdnumber            INT                 NULL,
    rddate              TIMESTAMP(3)        NULL,
    rdamount            NUMERIC(18,2)       NULL,
    noofmonths          INT                 NULL,
    rdslabid            INT                 NULL,
    interestrate        DOUBLE PRECISION    NULL,
    maturitydate        TIMESTAMP(3)        NULL,
    kistamt             NUMERIC(18,2)       NULL,
    kistinterval        INT                 NULL,
    firstkistdate       TIMESTAMP(3)        NULL,
    penaltyamt          NUMERIC(18,2)       NULL,
    status              INT                 NULL,
    maturityamt         NUMERIC(18,0)       NULL,
    noofdays            INT                 NULL,
    maturedon           TIMESTAMP(3)        NULL,
    prematuredon        TIMESTAMP(3)        NULL,
    compoundinginterval INT                 NULL,
    CONSTRAINT rdaccountdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS voucherrddetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT                 NOT NULL,
    vacccrdrid        INT                 NOT NULL,
    rdaccid           INT                 NOT NULL,
    rdaccdetid        INT                 NOT NULL,
    amountcr          DOUBLE PRECISION    NOT NULL,
    amountdr          DOUBLE PRECISION    NOT NULL,
    operation         VARCHAR(5)          NOT NULL,
    valuedate         TIMESTAMP(3)        NULL,
    voucherdate       TIMESTAMP(3)        NULL,
    othrefaccid       INT                 NULL,
    penalamt          NUMERIC(24,2)       NULL,
    penalaccid        INT                 NULL,
    intdr             DOUBLE PRECISION    NULL,
    intcr             DOUBLE PRECISION    NULL,
    vouchermainstatus VARCHAR(2)          NULL,
    voucherid         INT                 NULL,
    CONSTRAINT voucherrddetail_pkey PRIMARY KEY (id, brid),
    CONSTRAINT fk_voucherrddetail_voucher
        FOREIGN KEY (voucherid, brid)
        REFERENCES voucher (id, brid) ON DELETE RESTRICT
);


-- =============================================================================
-- SECTION 10 : LOAN PRODUCT TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS loanproduct (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT            NOT NULL,
    code          VARCHAR(3)     NOT NULL,
    productname   VARCHAR(50)    NOT NULL,
    namesl        VARCHAR(75)    NULL,
    effectivefrom TIMESTAMP(3)   NOT NULL,
    CONSTRAINT loanproduct_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductadvancement (
    id                     INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                   INT            NOT NULL,
    productid              INT            NOT NULL,
    disbursmentmode        VARCHAR(50)    NOT NULL,
    maxnoofdisbursments    INT            NOT NULL,
    minloanamount          NUMERIC(24,2)  NOT NULL,
    maxloanamount          NUMERIC(24,2)  NOT NULL,
    issharemoneyreq        VARCHAR(2)     NOT NULL,
    borrowertypeids        VARCHAR(50)    NULL,
    loanperiodtype         VARCHAR(2)     NULL,
    loanamtperonsecurityfd NUMERIC(24,2)  NULL,
    overdraftlimit         SMALLINT       NOT NULL DEFAULT 0,
    loanamtperonsecurityrd NUMERIC(24,2)  NULL,
    CONSTRAINT loanproductadvancement_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductdefinition (
    id                  INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                INT            NOT NULL,
    docplanid           INT            NULL,
    productid           INT            NOT NULL,
    typeid              INT            NOT NULL,
    categoryid          INT            NULL,
    securityids         VARCHAR(50)    NOT NULL,
    secreviewfreqperiod INT            NOT NULL,
    intformulae         INT            NULL,
    actonintposting     INT            NULL,
    intschedule         INT            NULL,
    CONSTRAINT loanproductdefinition_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductmarginmoneyrule (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT            NOT NULL,
    advid            INT            NOT NULL,
    ratioorperc      INT            NOT NULL,
    loanproportion   FLOAT          NOT NULL,
    marginproportion FLOAT          NOT NULL,
    mmpercentage     FLOAT          NOT NULL,
    ishoupdated      SMALLINT       NULL,
    CONSTRAINT loanproductmarginmoneyrule_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductposting (
    id                       INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                     INT            NOT NULL,
    productid                INT            NOT NULL,
    principalbalheadcode     BIGINT         NOT NULL,
    miscincheadcode          BIGINT         NOT NULL,
    minballeftlimitheadcode  BIGINT         NOT NULL,
    minbalgivenlimitheadcode BIGINT         NOT NULL,
    expheadcode              BIGINT         NOT NULL,
    recoverableIntheadcode   BIGINT         NULL,
    CONSTRAINT loanproductposting_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductrecovery (
    id                    INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                  INT            NOT NULL,
    productid             INT            NOT NULL,
    recoverymode          VARCHAR(50)    NOT NULL,
    recoveryseq           VARCHAR(50)    NOT NULL,
    minballeftlimit       FLOAT          NOT NULL,
    minbalgivenlimit      FLOAT          NOT NULL,
    applyovrinton         VARCHAR(5)     NULL,
    intrecoveredinadvance SMALLINT       NULL,
    intpostinginterval    INT            NULL,
    ishoupdated           SMALLINT       NULL,
    stdoverdueonkistdate  SMALLINT       NULL,
    recoveryadjustmentseq INT            NOT NULL DEFAULT 1,
    CONSTRAINT loanproductrecovery_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductsecurity (
    id     INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid   INT            NOT NULL,
    "Desc" VARCHAR(50)    NULL,
    descsl VARCHAR(100)   NULL,
    CONSTRAINT loanproductsecurity_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductsharemoneyrule (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT            NOT NULL,
    advid           INT            NULL,
    farmertypeid    INT            NULL,
    ratioorperc     INT            NULL,
    loanproportion  FLOAT          NULL,
    shareproportion FLOAT          NULL,
    smpercentage    FLOAT          NULL,
    CONSTRAINT loanproductsharemoneyrule_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanproductbranchwiserule (
    id                       INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                 INT            NOT NULL,
    loanproductid            INT            NOT NULL,
    mclplanid                INT            NULL,
    npaplanid                INT            NULL,
    legalplanid              INT            NULL,
    operatedby               VARCHAR(2)     NULL,
    accnoornamefirst         VARCHAR(2)     NULL,
    temprecaccid             INT            NULL,
    currentrecoverableintacc INT            NULL,
    intincomeacc             INT            NULL,
    overduerecoverableintacc INT            NULL,
    isapplyoverint           SMALLINT       NOT NULL DEFAULT 0,
    ovrintprovacc            INT            NOT NULL DEFAULT 0,
    intwrtdepositpledge      INT            NULL,
    ovrintfromopendate       SMALLINT       NOT NULL DEFAULT 0,
    actonexpposting          INT            NULL,
    CONSTRAINT loanproductbranchwiserule_pkey PRIMARY KEY (id, branchid)
);


-- =============================================================================
-- SECTION 11 : LOAN ACCOUNT TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS loanslab (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT            NOT NULL,
    name          VARCHAR(50)    NULL,
    namesl        VARCHAR(50)    NULL,
    date          TIMESTAMP(3)   NULL,
    loanproductid INT            NULL,
    CONSTRAINT loanslab_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanslabdetail (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT              NOT NULL,
    slabid           INT              NULL,
    fromamount       NUMERIC(18,2)    NULL,
    toamount         NUMERIC(18,2)    NULL,
    periodfrom       INT              NULL,
    periodto         INT              NULL,
    periodfromindays  INT             NULL,
    periodtoindays   INT              NULL,
    stdintrate       DOUBLE PRECISION NULL,
    penalintrate     DOUBLE PRECISION NULL,
    CONSTRAINT loanslabdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS accountkistdetail (
    id                   INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                 INT              NOT NULL,
    accountid            INT              NOT NULL,
    loanamountpassed     DOUBLE PRECISION NULL,
    loanperiod           INT              NULL,
    slabid               INT              NULL,
    standardinterestrate DOUBLE PRECISION NULL,
    overdueinterestrate  DOUBLE PRECISION NULL,
    loandate             TIMESTAMP(3)     NOT NULL,
    kistinterval         INT              NULL,
    kistfirstdate        TIMESTAMP(3)     NOT NULL,
    kistamount           DOUBLE PRECISION NULL,
    kistprinpart         DOUBLE PRECISION NULL,
    kistintpart          DOUBLE PRECISION NULL,
    loanno               VARCHAR(20)      NULL,
    kistwithinterest     VARCHAR(2)       NULL,
    status               VARCHAR(2)       NULL,
    loanperiodindays     INT              NULL,
    kistintervalindays   INT              NULL,
    kislintamt           DOUBLE PRECISION NULL,
    marginmoney          DOUBLE PRECISION NULL,
    CONSTRAINT accountkistdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS accountlimitdetail (
    id                      INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid                    INT              NOT NULL,
    accountid               INT              NOT NULL,
    loanno                  VARCHAR(20)      NOT NULL,
    loandate                TIMESTAMP(3)     NOT NULL,
    loanamountpassed        DOUBLE PRECISION NOT NULL,
    loanlimitperiodinmonths INT              NOT NULL,
    loanlimitperiodindays   INT              NOT NULL,
    slabid                  INT              NOT NULL,
    standardinterestrate    DOUBLE PRECISION NOT NULL,
    overdueinterestrate     DOUBLE PRECISION NOT NULL,
    CONSTRAINT accountlimitdetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS accountkistschedule (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid         INT              NOT NULL,
    loanaccid    INT              NULL,
    kistnumber   INT              NULL,
    date         TIMESTAMP(3)     NULL,
    kistamount   NUMERIC(24,2)    NULL,
    principalamt NUMERIC(24,2)    NULL,
    interestamt  NUMERIC(24,2)    NULL,
    CONSTRAINT accountkistschedule_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccopeningbalance (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INT              NOT NULL,
    accid           INT              NULL,
    totalbalance    NUMERIC(24,2)    NULL,
    baltype         VARCHAR(2)       NULL,
    overduebal      NUMERIC(24,0)    NULL,
    overbaltype     VARCHAR(2)       NULL,
    openint         NUMERIC(24,0)    NULL,
    openinttype     VARCHAR(2)       NULL,
    openoverint     NUMERIC(24,0)    NULL,
    openoverinttype VARCHAR(2)       NULL,
    headcode        BIGINT           NULL,
    overduedate     TIMESTAMP(3)     NULL,
    CONSTRAINT loanaccopeningbalance_pkey PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS loanaccountbalancedetail (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT              NOT NULL,
    loanopenbalid INT              NOT NULL,
    accountid     INT              NOT NULL,
    amountdr      NUMERIC(24,2)    NOT NULL,
    amountcr      NUMERIC(24,2)    NOT NULL,
    intdr         NUMERIC(24,2)    NOT NULL,
    intcr         NUMERIC(24,2)    NOT NULL,
    date          TIMESTAMP(3)     NOT NULL,
    valuedate     TIMESTAMP(3)     NOT NULL,
    status        VARCHAR(5)       NULL,
    entrytype     VARCHAR(5)       NULL,
    headcode      BIGINT           NULL,
    voucherid     INT              NULL,
    CONSTRAINT loanaccountbalancedetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccountrecoveryinterest (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT              NOT NULL,
    baldetailid   INT              NOT NULL,
    intcategoryid INT              NOT NULL,
    amountdr      NUMERIC(24,2)    NOT NULL,
    amountcr      NUMERIC(24,2)    NOT NULL,
    accid         INT              NOT NULL,
    entrydate     TIMESTAMP(3)     NULL,
    valuedate     TIMESTAMP(3)     NULL,
    CONSTRAINT loanaccountrecoveryinterest_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccfdpledge (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid         INT              NOT NULL,
    loanaccid    INT              NULL,
    fdaccid      INT              NULL,
    fdaccdetid   INT              NULL,
    lateststatus INT              NULL,
    date         TIMESTAMP(3)     NULL,
    CONSTRAINT loanaccfdpledge_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccfdpledgedetail (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid           INT              NOT NULL,
    laccfdpledgeid INT              NULL,
    date           TIMESTAMP(3)     NULL,
    status         INT              NULL,
    CONSTRAINT loanaccfdpledgedetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccrdpledge (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid         INT              NOT NULL,
    loanaccid    INT              NULL,
    rdaccid      INT              NULL,
    rdaccdetid   INT              NULL,
    lateststatus INT              NULL,
    date         TIMESTAMP(3)     NULL,
    CONSTRAINT loanaccrdpledge_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanaccrdpledgedetail (
    id             INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid           INT              NOT NULL,
    laccrdpledgeid INT              NULL,
    date           TIMESTAMP(3)     NULL,
    status         INT              NULL,
    ishoupdated    SMALLINT         NULL,
    CONSTRAINT loanaccrdpledgedetail_pkey PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS loanguarwitness (
    id            INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid          INT              NOT NULL,
    loanaccid     INT              NULL,
    date          TIMESTAMP(3)     NULL,
    guar1memid    INT              NULL,
    guar1membrid  INT              NOT NULL DEFAULT 0,
    guar2memid    INT              NULL,
    guar2membrid  INT              NOT NULL DEFAULT 0,
    witness1memid INT              NULL,
    wit1membrid   INT              NULL,
    witness2memid INT              NULL,
    wit2membrid   INT              NOT NULL DEFAULT 0,
    CONSTRAINT loanguarwitness_pkey PRIMARY KEY (id, brid)
);


-- NOTE: The audit log table has been moved to a dedicated audit database.
-- See scripts/AuditScripts.sql for the schema. Run that script against the
-- separate audit PostgreSQL database, not this one.


-- =============================================================================
-- SECTION 14 : BANK FD MODULE
-- =============================================================================

-- BankFDInterestIncomeSetting — Interest Income Account per head code per branch
CREATE TABLE IF NOT EXISTS bankfdinterestincomesetting (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid            INT NOT NULL,
    headcode        BIGINT NOT NULL DEFAULT 0,
    intincomeaccid  INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_bankfdinterestincomesetting PRIMARY KEY (id, brid)
);

-- BFDHeadTDSAccSettings — Bank FD TDS Account mapping (one row per head→TDS account per branch)
CREATE TABLE IF NOT EXISTS bfdheadtdsaccsettings (
    id    INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid  INT NOT NULL,
    headcode  BIGINT NOT NULL DEFAULT 0,
    tdsaccid  INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_bfdheadtdsaccsettings PRIMARY KEY (id, brid)
);

-- FDTDSSlab — FD TDS Slab master
CREATE TABLE IF NOT EXISTS fdtdsslab (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT NOT NULL,
    name        VARCHAR(150) NOT NULL DEFAULT '',
    namesl      VARCHAR(150) NULL,
    date        TIMESTAMP(3) NOT NULL DEFAULT NOW(),
    type        INT NOT NULL DEFAULT 8,
    withpancard SMALLINT NOT NULL DEFAULT 0,
    CONSTRAINT pk_fdtdsslab PRIMARY KEY (id, brid)
);

-- FDTDSSlabDetail — FD TDS Slab detail rows
CREATE TABLE IF NOT EXISTS fdtdsslabdetail (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid        INT NOT NULL,
    slabid      INT NOT NULL DEFAULT 0,
    fromamount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    toamount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    intrate     FLOAT NOT NULL DEFAULT 0,
    CONSTRAINT pk_fdtdsslabdetail PRIMARY KEY (id, brid)
);

-- Bank FD Account detail rows
CREATE TABLE IF NOT EXISTS bankfdaccountdetail (
    id               INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid             INT NOT NULL,
    accid            INT NOT NULL DEFAULT 0,
    fdamount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    fddate           TIMESTAMP(3) NOT NULL,
    fdmaturitydate   TIMESTAMP(3) NOT NULL,
    maturityamount   NUMERIC(18,2) NOT NULL DEFAULT 0,
    ltdno            VARCHAR(50) NOT NULL DEFAULT '',
    fdstatus         INT NOT NULL DEFAULT 1,
    fdperiodmonths   INT NOT NULL DEFAULT 0,
    fdperioddays     INT NOT NULL DEFAULT 0,
    intrate          FLOAT NOT NULL DEFAULT 0,
    intcompinterval  INT NOT NULL DEFAULT 1,
    serialno         NUMERIC(18,0) NULL,
    tdsamount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    CONSTRAINT pk_bankfdaccountdetail PRIMARY KEY (id, brid)
);

-- Bank FD per-detail opening balance
CREATE TABLE IF NOT EXISTS bankfdaccountopeningbalance (
    id           INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid     INT NOT NULL,
    accountid    INT NOT NULL DEFAULT 0,
    fdaccdetid   INT NOT NULL DEFAULT 0,
    balance      NUMERIC(18,2) NOT NULL DEFAULT 0,
    balancetype  VARCHAR(2) NOT NULL DEFAULT 'Cr',
    headcode     BIGINT NULL,
    CONSTRAINT pk_bankfdaccountopeningbalance PRIMARY KEY (id, branchid)
);

-- Bank FD per-detail opening TDS
CREATE TABLE IF NOT EXISTS bankfdaccountopeningtds (
    id         INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid   INT NOT NULL,
    accountid  INT NOT NULL DEFAULT 0,
    fdaccdetid INT NOT NULL DEFAULT 0,
    balance    NUMERIC(18,2) NOT NULL DEFAULT 0,
    headcode   BIGINT NULL,
    CONSTRAINT pk_bankfdaccountopeningtds PRIMARY KEY (id, branchid)
);

-- Bank FD voucher detail (tracks each FD maturity / pre-mature closure voucher entry)
CREATE TABLE IF NOT EXISTS voucherbfddetail (
    id                INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid              INT NOT NULL,
    voucherid         INT NOT NULL DEFAULT 0,
    vacccrdrid        INT NOT NULL DEFAULT 0,
    fdaccid           INT NOT NULL DEFAULT 0,
    fdaccdetid        INT NOT NULL DEFAULT 0,
    amountcr          NUMERIC(18,2) NOT NULL DEFAULT 0,
    amountdr          NUMERIC(18,2) NOT NULL DEFAULT 0,
    operation         VARCHAR(5) NOT NULL DEFAULT '',
    valuedate         TIMESTAMP(3) NOT NULL DEFAULT now(),
    voucherdate       TIMESTAMP(3) NOT NULL DEFAULT now(),
    vouchermainstatus VARCHAR(2) NULL,
    CONSTRAINT pk_voucherbfddetail PRIMARY KEY (id, brid)
);

CREATE TABLE IF NOT EXISTS otherbranchaccounts (
    id        INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    brid      INT    NOT NULL,
    otherbrid INT    NOT NULL,
    accid     INT    NOT NULL,
    CONSTRAINT pk_otherbranchaccounts PRIMARY KEY (id),
    CONSTRAINT uq_otherbranchaccounts_pair UNIQUE (brid, otherbrid)
);

-- Inter-branch voucher master: tracks all three steps of every inter-branch transaction.
-- Every account/name involved at each step is denormalised here for a permanent audit log.
CREATE TABLE IF NOT EXISTS interbranchvoucher (
    id               SERIAL          NOT NULL,

    -- Core transaction
    vouchertype      VARCHAR(20)     NOT NULL,          -- 'IBSavingDeposit', …
    flowtype         VARCHAR(20)     NOT NULL DEFAULT 'BranchToBranch',  -- 'HOToBranch' | 'BranchToBranch'
    amount           NUMERIC(18,2)   NOT NULL,
    penaltyamount    NUMERIC(18,2)   NOT NULL DEFAULT 0,          -- penalty portion (RD Kist IB only)
    narration        VARCHAR(300)    NULL,
    entrydate        DATE            NOT NULL,
    status           VARCHAR(20)     NOT NULL DEFAULT 'Pending',  -- Pending / HOConfirmed / Completed

    -- Branches
    frombrid         INT             NOT NULL,          -- originating branch
    destbrid         INT             NOT NULL,          -- destination branch

    -- Destination account (final account to be credited/debited at step 3) — stored for audit
    destaccid        INT             NOT NULL,
    destaccno        VARCHAR(50)     NOT NULL,
    destaccname      VARCHAR(200)    NULL,
    destmemberid     INT             NULL,

    -- Step 1 — originating branch creates voucher (e.g. Dr Cash, Cr IB ref account)
    step1voucherid   INT             NULL,
    step1brid        INT             NULL,
    step1draccid     INT             NULL,
    step1draccname   VARCHAR(200)    NULL,
    step1drheadcode  BIGINT          NULL,
    step1craccid     INT             NULL,
    step1craccname   VARCHAR(200)    NULL,
    step1crheadcode  BIGINT          NULL,
    step1date        TIMESTAMP       NULL,
    step1workingdate DATE            NULL,
    step1userid      VARCHAR(100)    NULL,

    -- Step 2 — HO settles (Dr IB ref for from-branch, Cr IB ref for dest-branch)
    step2voucherid   INT             NULL,
    step2brid        INT             NULL,
    step2draccid     INT             NULL,
    step2draccname   VARCHAR(200)    NULL,
    step2drheadcode  BIGINT          NULL,
    step2craccid     INT             NULL,
    step2craccname   VARCHAR(200)    NULL,
    step2crheadcode  BIGINT          NULL,
    step2date        TIMESTAMP       NULL,
    step2workingdate DATE            NULL,
    step2userid      VARCHAR(100)    NULL,

    -- Step 3 — destination branch completes (Dr IB ref account, Cr destination account)
    step3voucherid   INT             NULL,
    step3brid        INT             NULL,
    step3draccid     INT             NULL,
    step3draccname   VARCHAR(200)    NULL,
    step3drheadcode  BIGINT          NULL,
    step3craccid     INT             NULL,
    step3craccname   VARCHAR(200)    NULL,
    step3crheadcode  BIGINT          NULL,
    step3date        TIMESTAMP       NULL,
    step3workingdate DATE            NULL,
    step3userid      VARCHAR(100)    NULL,

    CONSTRAINT pk_interbranchvoucher PRIMARY KEY (id)
);

-- Stores expense metadata for IB Loan Expense vouchers (created at Step 1, read at final step)
CREATE TABLE IF NOT EXISTS ibvoucherexpensedetail (
    id                  SERIAL PRIMARY KEY,
    ibvoucherid         INTEGER NOT NULL,
    loanproductid       INTEGER NOT NULL DEFAULT 0,
    expensecategoryid   INTEGER NOT NULL DEFAULT 0,
    expenseamount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    totaltax            NUMERIC(18,2) NOT NULL DEFAULT 0,
    netamount           NUMERIC(18,2) NOT NULL DEFAULT 0,
    remarks             VARCHAR(300),
    craccounttypeid     INTEGER NOT NULL DEFAULT 0
);

-- =============================================================================
-- SECTION 15 : USER PREFERENCES & SALARY MODULE TABLES
-- =============================================================================

-- Per-user pinned screen shortcuts (persists across login/logout)
CREATE TABLE IF NOT EXISTS userfavourites (
    id          SERIAL PRIMARY KEY,
    userid      INTEGER NOT NULL,
    path        VARCHAR(200) NOT NULL,
    label       VARCHAR(200) NOT NULL,
    category    VARCHAR(100) NOT NULL DEFAULT '',
    sortorder   INTEGER NOT NULL DEFAULT 0,
    createdat   TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_userfavourites_user_path UNIQUE (userid, path)
);

CREATE TABLE IF NOT EXISTS employeedesignation (
    id          SERIAL,
    branchid    INTEGER NOT NULL,
    alias       VARCHAR(20) NOT NULL,
    description VARCHAR(150) NOT NULL,
    empgradeid  INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT pk_employeedesignation PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS employeemaster (
    id              SERIAL,
    branchid        INTEGER NOT NULL,
    code            VARCHAR(50) NOT NULL,
    firstname       VARCHAR(80) NOT NULL,
    lastname        VARCHAR(80) NULL,
    designationid   INTEGER NOT NULL DEFAULT 0,
    emptype         INTEGER NOT NULL DEFAULT 1,
    genderid        INTEGER NOT NULL DEFAULT 1,
    dob             TIMESTAMP NOT NULL DEFAULT '1900-01-01 00:00:00',
    phone           VARCHAR(20) NULL,
    emailid         VARCHAR(50) NULL,
    address         VARCHAR(200) NULL,
    joiningdate     TIMESTAMP NOT NULL,
    status          INTEGER NOT NULL DEFAULT 1,
    memberid        INTEGER NOT NULL DEFAULT 0,
    memberbranchid  INTEGER NOT NULL DEFAULT 0,
    currentbranchid INTEGER NOT NULL DEFAULT 0,
    remarks         VARCHAR(200) NULL,
    CONSTRAINT pk_employeemaster PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS salarycomponent (
    id            SERIAL,
    branchid      INTEGER NOT NULL,
    alias         VARCHAR(50) NOT NULL,
    description   VARCHAR(200) NOT NULL,
    seqno         INTEGER NOT NULL DEFAULT 0,
    type          INTEGER NOT NULL DEFAULT 1,
    iseditable    SMALLINT NOT NULL DEFAULT 1,
    formulaecode  CHAR(1) NOT NULL DEFAULT 'F',
    defineamount  SMALLINT NOT NULL DEFAULT 0,
    isallowance   SMALLINT NOT NULL DEFAULT 1,
    isdeduction   SMALLINT NOT NULL DEFAULT 0,
    accid         INTEGER NULL,
    CONSTRAINT pk_salarycomponent PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS salarycompempwise (
    id        SERIAL,
    branchid  INTEGER NOT NULL,
    date      TIMESTAMP NOT NULL,
    empid     INTEGER NOT NULL,
    compid    INTEGER NOT NULL,
    amount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    isactive  SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT pk_salarycompempwise PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS monthlysalary (
    id           SERIAL,
    branchid     INTEGER NOT NULL,
    salarymonth  TIMESTAMP NOT NULL,
    processdate  TIMESTAMP NOT NULL DEFAULT NOW(),
    sessionid    INTEGER NOT NULL DEFAULT 0,
    processedby  INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT pk_monthlysalary PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS monthlysalaryempdetail (
    id               SERIAL,
    branchid         INTEGER NOT NULL,
    monthlysalaryid  INTEGER NOT NULL,
    empid            INTEGER NOT NULL,
    totalgross       NUMERIC(18,2) NOT NULL DEFAULT 0,
    totaldeduction   NUMERIC(18,2) NOT NULL DEFAULT 0,
    netpay           NUMERIC(18,2) NOT NULL DEFAULT 0,
    CONSTRAINT pk_monthlysalaryempdetail PRIMARY KEY (id, branchid)
);

CREATE TABLE IF NOT EXISTS monthlysalarycompdetail (
    id                  SERIAL,
    branchid            INTEGER NOT NULL,
    monthlysalaryempid  INTEGER NOT NULL,
    compid              INTEGER NOT NULL,
    amount              NUMERIC(18,2) NOT NULL DEFAULT 0,
    isdeduction         SMALLINT NOT NULL DEFAULT 0,
    CONSTRAINT pk_monthlysalarycompdetail PRIMARY KEY (id, branchid)
);

-- Monthly employee attendance: one row per employee per month
CREATE TABLE IF NOT EXISTS employeeattendance (
    id       SERIAL,
    branchid INTEGER NOT NULL,
    empid    INTEGER NOT NULL,
    attmonth DATE    NOT NULL,
    atttype  INTEGER NOT NULL DEFAULT 2, -- 1=Daily, 2=Monthly
    el       NUMERIC(18,2) NOT NULL DEFAULT 0,
    cl       NUMERIC(18,2) NOT NULL DEFAULT 0,
    mlsl     NUMERIC(18,2) NOT NULL DEFAULT 0,
    lwp      NUMERIC(18,2) NOT NULL DEFAULT 0,
    remarks  VARCHAR(100),
    CONSTRAINT pk_employeeattendance PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_employeeattendance_emp_month"
    ON employeeattendance (branchid, empid, attmonth);

-- Employee grade / pay band master
CREATE TABLE IF NOT EXISTS empgrade (
    id          SERIAL,
    branchid    INTEGER      NOT NULL,
    code        VARCHAR(20)  NOT NULL,
    description VARCHAR(150) NOT NULL,
    CONSTRAINT pk_empgrade PRIMARY KEY (id, branchid)
);

-- Branch-level payroll configuration (one row per branch)
CREATE TABLE IF NOT EXISTS payrollsettings (
    id                  SERIAL,
    branchid            INTEGER        NOT NULL,
    salaryaccid         INTEGER        NOT NULL DEFAULT 0,
    salaryaccname       VARCHAR(200)   NOT NULL DEFAULT '',
    startdayofmonth     INTEGER        NOT NULL DEFAULT 1,
    daysinmonth         INTEGER        NOT NULL DEFAULT 26,
    cpfheadcode         VARCHAR(50)    NOT NULL DEFAULT '',
    rdheadcode          VARCHAR(50)    NOT NULL DEFAULT '',
    maxsalaryforpf      NUMERIC(18,2)  NOT NULL DEFAULT 15000,
    extraemployeepf     BOOLEAN        NOT NULL DEFAULT FALSE,
    extraemployerpf     BOOLEAN        NOT NULL DEFAULT FALSE,
    maxfpf              NUMERIC(18,2)  NOT NULL DEFAULT 1800,
    employeresicperc    NUMERIC(6,2)   NOT NULL DEFAULT 0.75,
    esiclimit           NUMERIC(18,2)  NOT NULL DEFAULT 21000,
    CONSTRAINT pk_payrollsettings PRIMARY KEY (id, branchid),
    CONSTRAINT uq_payrollsettings_branch UNIQUE (branchid)
);

-- Loan product IDs included in salary deductions (per branch)
CREATE TABLE IF NOT EXISTS payrollsettingsloancomp (
    id                SERIAL PRIMARY KEY,
    branchid          INTEGER NOT NULL,
    payrollsettingsid INTEGER NOT NULL DEFAULT 0,
    loanproductid     INTEGER NOT NULL,
    CONSTRAINT uq_payrollsettingsloancomp UNIQUE (branchid, loanproductid)
);

-- =============================================================================
-- SECTION 13 : INCREMENTAL COLUMN ADDITIONS
-- =============================================================================
-- Put every new column you add to an existing table here.
-- Pattern:  ALTER TABLE tablename ADD COLUMN IF NOT EXISTS colname type;
-- Safe to run repeatedly — does nothing if the column already exists.
-- Keep newest additions at the BOTTOM of this section.
-- =============================================================================

-- accountmaster
-- ALTER TABLE accountmaster ADD COLUMN IF NOT EXISTS membershipno VARCHAR(50) NULL;

-- ── ADD NEW COLUMNS BELOW THIS LINE ──────────────────────────────────────────

-- loanproductdefinition: interest calculation method ('Schedule' | 'Balance' | 'MinBalance')
ALTER TABLE loanproductdefinition ADD COLUMN IF NOT EXISTS intcalcmethod VARCHAR(12) DEFAULT 'Schedule';

-- fdaccountdetail: per-FD individual opening balance (replaces combined account-level opening balance)
ALTER TABLE fdaccountdetail ADD COLUMN IF NOT EXISTS openingbalance     NUMERIC(18,2) NULL;
ALTER TABLE fdaccountdetail ADD COLUMN IF NOT EXISTS openingbalancetype VARCHAR(5)    NULL;

-- fdaccountdetail: make slabid nullable (no slab when rate not configured; NULL skips FK check)
ALTER TABLE fdaccountdetail ALTER COLUMN slabid DROP NOT NULL;

-- savingproductbranchwiserule: days in a year for interest calculation (365 or 360)
ALTER TABLE savingproductbranchwiserule ADD COLUMN IF NOT EXISTS daysinayear INTEGER NOT NULL DEFAULT 365;

-- BankFD module tables: incremental columns (tables are newly created so ALTER is a no-op if run fresh,
-- but listed here to follow the pattern for future column additions)
ALTER TABLE bfdheadtdsaccsettings ADD COLUMN IF NOT EXISTS headcode BIGINT NOT NULL DEFAULT 0;
ALTER TABLE bfdheadtdsaccsettings ADD COLUMN IF NOT EXISTS tdsaccid INT NOT NULL DEFAULT 0;
ALTER TABLE bankfdinterestincomesetting ADD COLUMN IF NOT EXISTS brid INT NOT NULL DEFAULT 0;
ALTER TABLE bankfdinterestincomesetting ADD COLUMN IF NOT EXISTS headcode BIGINT NOT NULL DEFAULT 0;
ALTER TABLE bankfdinterestincomesetting ADD COLUMN IF NOT EXISTS intincomeaccid INT NOT NULL DEFAULT 0;
ALTER TABLE fdtdsslab ADD COLUMN IF NOT EXISTS namesl VARCHAR(150) NULL;
ALTER TABLE fdtdsslab ADD COLUMN IF NOT EXISTS withpancard SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE fdtdsslabdetail ADD COLUMN IF NOT EXISTS fromamount NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE fdtdsslabdetail ADD COLUMN IF NOT EXISTS toamount NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE fdtdsslabdetail ADD COLUMN IF NOT EXISTS intrate FLOAT NOT NULL DEFAULT 0;

-- loanaccountbalancedetail: links each balance movement to its source voucher for cleanup on delete
ALTER TABLE loanaccountbalancedetail ADD COLUMN IF NOT EXISTS voucherid INT NULL;
ALTER TABLE loanaccountbalancedetail ADD COLUMN IF NOT EXISTS entrytype VARCHAR(5) NULL;

-- user: tracks the last app version the user acknowledged in the What's New modal
ALTER TABLE public."user" ADD COLUMN IF NOT EXISTS lastseenversion VARCHAR(20) DEFAULT '0.0.0';

-- user: session stamp for single-session enforcement (rotated on each new login when enabled)
ALTER TABLE public."user" ADD COLUMN IF NOT EXISTS sessionstamp VARCHAR(36) NULL;

-- user: account lockout — track consecutive failed logins and temporary lock expiry
ALTER TABLE public."user" ADD COLUMN IF NOT EXISTS failedloginattempts INT NOT NULL DEFAULT 0;
ALTER TABLE public."user" ADD COLUMN IF NOT EXISTS lockoutuntil TIMESTAMP NULL;

-- superusersettings: module visibility flags (false = hide the module from all users in this branch)
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS showbankfdmodule       BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS showpayrollmodule      BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS enforcesinglesession   BOOLEAN NOT NULL DEFAULT FALSE;
-- member: Telegram chat ID for per-member auto-debit transaction notifications
ALTER TABLE member ADD COLUMN IF NOT EXISTS telegramchatid VARCHAR(50) NULL;

ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS telegramchatid              VARCHAR(50);
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS enableautodebit             BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS autodebitrunhour            INTEGER NOT NULL DEFAULT 2;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS autodebitrunminute          INTEGER NOT NULL DEFAULT 0;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS autodebitprocessrdkist      BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS autodebitprocessloanrecovery BOOLEAN NOT NULL DEFAULT TRUE;

-- Auto-debit tables
CREATE TABLE IF NOT EXISTS autodebitaccount (
    id               SERIAL PRIMARY KEY,
    branchid         INTEGER NOT NULL,
    accountid        INTEGER NOT NULL,
    accounttype      VARCHAR(30) NOT NULL,
    isactive         BOOLEAN NOT NULL DEFAULT TRUE,
    createdat        TIMESTAMP NOT NULL DEFAULT NOW(),
    notes            VARCHAR(200),
    savingaccountid  INTEGER NULL,
    UNIQUE (branchid, accountid, accounttype)
);

CREATE TABLE IF NOT EXISTS autodebitrun (
    id            SERIAL PRIMARY KEY,
    branchid      INTEGER NOT NULL,
    rundate       DATE NOT NULL,
    starttime     TIMESTAMP NOT NULL DEFAULT NOW(),
    endtime       TIMESTAMP,
    totalaccounts INTEGER NOT NULL DEFAULT 0,
    successcount  INTEGER NOT NULL DEFAULT 0,
    failcount     INTEGER NOT NULL DEFAULT 0,
    status        VARCHAR(20) NOT NULL DEFAULT 'Running',
    telegramsent  VARCHAR(5)
);

CREATE TABLE IF NOT EXISTS autodebitrundetail (
    id           SERIAL PRIMARY KEY,
    runid        INTEGER NOT NULL REFERENCES autodebitrun(id) ON DELETE CASCADE,
    branchid     INTEGER NOT NULL,
    accountid    INTEGER NOT NULL,
    accounttype  VARCHAR(30) NOT NULL DEFAULT '',
    accountno    VARCHAR(30) NOT NULL DEFAULT '',
    accountname  VARCHAR(200) NOT NULL DEFAULT '',
    amount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    status       VARCHAR(20) NOT NULL DEFAULT '',
    errormessage VARCHAR(500),
    voucherid    INTEGER
);
CREATE INDEX IF NOT EXISTS ix_autodebitrundetail_runid ON autodebitrundetail(runid);

-- interbranchvoucher: distinguishes 2-step HO-to-Branch from 3-step Branch-to-Branch flows
ALTER TABLE interbranchvoucher ADD COLUMN IF NOT EXISTS flowtype VARCHAR(20) NOT NULL DEFAULT 'BranchToBranch';

-- interbranchvoucher: penalty amount for IB RD Kist vouchers (0 for all other types)
ALTER TABLE interbranchvoucher ADD COLUMN IF NOT EXISTS penaltyamount NUMERIC(18,2) NOT NULL DEFAULT 0;

-- savingproduct / fdproduct: effectivetill allows marking a product as expired after a date
ALTER TABLE savingproduct ADD COLUMN IF NOT EXISTS effectivetill TIMESTAMP(3) NULL;
ALTER TABLE fdproduct     ADD COLUMN IF NOT EXISTS effectivetill TIMESTAMP(3) NULL;

-- voucherprintsettings: number of copies to print per voucher type
ALTER TABLE voucherprintsettings ADD COLUMN IF NOT EXISTS copies INTEGER NOT NULL DEFAULT 1;

-- printingsettings: print cash receipt after Saving Deposit, Loan Recovery, and RD Kist
ALTER TABLE printingsettings ADD COLUMN IF NOT EXISTS printreceiptsetting BOOLEAN NOT NULL DEFAULT FALSE;

-- printingsettings: starting receipt number (receipts count from this value if greater than last printed)
ALTER TABLE printingsettings ADD COLUMN IF NOT EXISTS startreceiptno INT NOT NULL DEFAULT 1;

-- receiptnotracker: tracks the last printed receipt number per branch
CREATE TABLE IF NOT EXISTS receiptnotracker (
    id            INT GENERATED ALWAYS AS IDENTITY,
    brid          INT NOT NULL,
    lastreceiptno INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_receiptnotracker PRIMARY KEY (id),
    CONSTRAINT uq_receiptnotracker_brid UNIQUE (brid)
);

-- empgrade / payrollsettings / payrollsettingsloancomp: salary module master tables
-- (Tables created above in Section 15; incremental entries listed here per convention.)
-- If tables already exist from an older partial migration, these are no-ops.
-- branchid is listed first because older DB schemas may have been created without it.
ALTER TABLE empgrade                ADD COLUMN IF NOT EXISTS branchid         INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE empgrade                ADD COLUMN IF NOT EXISTS code             VARCHAR(20)   NOT NULL DEFAULT '';
ALTER TABLE empgrade                ADD COLUMN IF NOT EXISTS description      VARCHAR(150)  NOT NULL DEFAULT '';
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS branchid         INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS salaryaccid      INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS startdayofmonth  INTEGER       NOT NULL DEFAULT 1;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS daysinmonth      INTEGER       NOT NULL DEFAULT 26;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS maxsalaryforpf   NUMERIC(18,2) NOT NULL DEFAULT 15000;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS extraemployeepf  BOOLEAN       NOT NULL DEFAULT FALSE;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS extraemployerpf  BOOLEAN       NOT NULL DEFAULT FALSE;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS maxfpf           NUMERIC(18,2) NOT NULL DEFAULT 1800;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS employeresicperc NUMERIC(6,2)  NOT NULL DEFAULT 0.75;
ALTER TABLE payrollsettings         ADD COLUMN IF NOT EXISTS esiclimit        NUMERIC(18,2) NOT NULL DEFAULT 21000;
ALTER TABLE payrollsettingsloancomp ADD COLUMN IF NOT EXISTS branchid         INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE payrollsettingsloancomp ADD COLUMN IF NOT EXISTS payrollsettingsid INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE payrollsettingsloancomp ADD COLUMN IF NOT EXISTS loanproductid    INTEGER       NOT NULL DEFAULT 0;

-- =============================================================================
-- INVENTORY MODULE MASTERS
-- =============================================================================

-- inventorylocation: physical storage locations (godowns, racks, shelves)
CREATE TABLE IF NOT EXISTS inventorylocation (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER       NOT NULL DEFAULT 1,
    code        VARCHAR(20)   NOT NULL DEFAULT '',
    name        VARCHAR(150)  NOT NULL DEFAULT '',
    description VARCHAR(300),
    isactive    BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT inventorylocation_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventorylocation_code ON inventorylocation(branchid, code);

-- stockgroup: item categories with optional parent (self-referencing hierarchy)
CREATE TABLE IF NOT EXISTS stockgroup (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER       NOT NULL DEFAULT 1,
    code        VARCHAR(20)   NOT NULL DEFAULT '',
    name        VARCHAR(150)  NOT NULL DEFAULT '',
    parentid    INTEGER,
    isactive    BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT stockgroup_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_stockgroup_code ON stockgroup(branchid, code);

-- unit: units of measure for inventory items
CREATE TABLE IF NOT EXISTS unit (
    id          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid    INTEGER       NOT NULL DEFAULT 1,
    code        VARCHAR(20)   NOT NULL DEFAULT '',
    name        VARCHAR(100)  NOT NULL DEFAULT '',
    isactive    BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT unit_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_unit_code ON unit(branchid, code);

-- itemmaster: inventory items / products
CREATE TABLE IF NOT EXISTS itemmaster (
    id              INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid        INTEGER       NOT NULL DEFAULT 1,
    code            VARCHAR(30)   NOT NULL DEFAULT '',
    name            VARCHAR(200)  NOT NULL DEFAULT '',
    stockgroupid    INTEGER       NOT NULL DEFAULT 0,
    unitid          INTEGER       NOT NULL DEFAULT 0,
    hsncode         VARCHAR(20)   NOT NULL DEFAULT '',
    taxtypeid       INTEGER,
    purchaseprice   NUMERIC(18,4) NOT NULL DEFAULT 0,
    saleprice       NUMERIC(18,4) NOT NULL DEFAULT 0,
    minstock        NUMERIC(18,3) NOT NULL DEFAULT 0,
    maxstock        NUMERIC(18,3) NOT NULL DEFAULT 0,
    openingstock    NUMERIC(18,3) NOT NULL DEFAULT 0,
    openingstockval NUMERIC(18,4) NOT NULL DEFAULT 0,
    locationid      INTEGER,
    description     VARCHAR(500),
    isactive        BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT itemmaster_pkey PRIMARY KEY (id, branchid)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_itemmaster_code ON itemmaster(branchid, code);

-- superusersettings: inventory module flag
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS enableinventorymodule BOOLEAN NOT NULL DEFAULT FALSE;

-- inventory masters: unique name per branch (code uniqueness is enforced by the CREATE TABLE indexes above)
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventorylocation_name ON inventorylocation(branchid, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_stockgroup_name        ON stockgroup(branchid, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_unit_name              ON unit(branchid, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_itemmaster_name        ON itemmaster(branchid, lower(name));


-- =============================================================================
-- REFERENTIAL INTEGRITY: add missing FK constraints (idempotent — safe to re-run)
-- Pattern: DO $$ BEGIN IF NOT EXISTS (pg_constraint lookup) THEN ALTER TABLE ADD CONSTRAINT; END IF; END $$;
-- =============================================================================

-- fdinterestslabdetail → fdinterestslab (RESTRICT: cannot delete a slab while detail rows exist)
-- Cleanup is inside the IF block: runs once on first add, skipped on every subsequent run.
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_fdinterestslabdetail_fdinterestslab') THEN
        DELETE FROM fdinterestslabdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM fdinterestslab
            WHERE id = fdinterestslabdetail.fdintslabid
              AND branchid = fdinterestslabdetail.branchid
        );
        ALTER TABLE fdinterestslabdetail
            ADD CONSTRAINT fk_fdinterestslabdetail_fdinterestslab
            FOREIGN KEY (fdintslabid, branchid)
            REFERENCES fdinterestslab (id, branchid) ON DELETE RESTRICT;
    END IF;
END $$;

-- fdinterestslabdetail → fdinterestslabinfo (CASCADE: info deletion propagates to its detail rows)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_fdinterestslabdetail_fdinterestslabinfo') THEN
        DELETE FROM fdinterestslabdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM fdinterestslabinfo
            WHERE id = fdinterestslabdetail.fdintslabinfoid
              AND branchid = fdinterestslabdetail.branchid
        );
        ALTER TABLE fdinterestslabdetail
            ADD CONSTRAINT fk_fdinterestslabdetail_fdinterestslabinfo
            FOREIGN KEY (fdintslabinfoid, branchid)
            REFERENCES fdinterestslabinfo (id, branchid) ON DELETE CASCADE;
    END IF;
END $$;

-- vouchersavingdetail → voucher (RESTRICT: consistent with voucherfddetail and voucherrddetail)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_vouchersavingdetail_voucher') THEN
        DELETE FROM vouchersavingdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM voucher
            WHERE id = vouchersavingdetail.voucherid
              AND brid = vouchersavingdetail.brid
        );
        ALTER TABLE vouchersavingdetail
            ADD CONSTRAINT fk_vouchersavingdetail_voucher
            FOREIGN KEY (voucherid, brid)
            REFERENCES voucher (id, brid) ON DELETE RESTRICT;
    END IF;
END $$;

-- voucherrecintdetail → voucher: intentionally NOT constrained.
-- DeleteVoucherAsync does not clean up voucherrecintdetail before removing the voucher;
-- adding RESTRICT here would break loan interest posting and recovery voucher deletions.

-- accopeningbalance → accountmaster (CASCADE: opening balance is owned by the account)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_accopeningbalance_accountmaster') THEN
        DELETE FROM accopeningbalance
        WHERE NOT EXISTS (
            SELECT 1 FROM accountmaster
            WHERE id = accopeningbalance.accountid
              AND branchid = accopeningbalance.branchid
        );
        ALTER TABLE accopeningbalance
            ADD CONSTRAINT fk_accopeningbalance_accountmaster
            FOREIGN KEY (accountid, branchid)
            REFERENCES accountmaster (id, branchid) ON DELETE CASCADE;
    END IF;
END $$;

-- rdaccountdetail → accountmaster (CASCADE: DeleteRDAccountAsync calls accountmaster.Remove() directly
-- without first removing rdaccountdetail — the service comment says "CASCADE DELETE handles rdaccountdetail")
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_rdaccountdetail_accountmaster') THEN
        DELETE FROM rdaccountdetail
        WHERE accid IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM accountmaster
            WHERE id = rdaccountdetail.accid
              AND branchid = rdaccountdetail.brid
        );
        ALTER TABLE rdaccountdetail
            ADD CONSTRAINT fk_rdaccountdetail_accountmaster
            FOREIGN KEY (accid, brid)
            REFERENCES accountmaster (id, branchid) ON DELETE CASCADE;
    END IF;
END $$;

-- accountkistdetail → accountmaster (RESTRICT: cannot delete account while loan kist detail exists)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_accountkistdetail_accountmaster') THEN
        DELETE FROM accountkistdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM accountmaster
            WHERE id = accountkistdetail.accountid
              AND branchid = accountkistdetail.brid
        );
        ALTER TABLE accountkistdetail
            ADD CONSTRAINT fk_accountkistdetail_accountmaster
            FOREIGN KEY (accountid, brid)
            REFERENCES accountmaster (id, branchid) ON DELETE RESTRICT;
    END IF;
END $$;

-- accountlimitdetail → accountmaster (RESTRICT: cannot delete account while loan limit detail exists)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_accountlimitdetail_accountmaster') THEN
        DELETE FROM accountlimitdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM accountmaster
            WHERE id = accountlimitdetail.accountid
              AND branchid = accountlimitdetail.brid
        );
        ALTER TABLE accountlimitdetail
            ADD CONSTRAINT fk_accountlimitdetail_accountmaster
            FOREIGN KEY (accountid, brid)
            REFERENCES accountmaster (id, branchid) ON DELETE RESTRICT;
    END IF;
END $$;

-- loanslabdetail → loanslab (RESTRICT: cannot delete a slab while detail rows exist)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_loanslabdetail_loanslab') THEN
        DELETE FROM loanslabdetail
        WHERE NOT EXISTS (
            SELECT 1 FROM loanslab
            WHERE id = loanslabdetail.slabid
              AND brid = loanslabdetail.brid
        );
        ALTER TABLE loanslabdetail
            ADD CONSTRAINT fk_loanslabdetail_loanslab
            FOREIGN KEY (slabid, brid)
            REFERENCES loanslab (id, brid) ON DELETE RESTRICT;
    END IF;
END $$;


-- Incremental: rename interestpostingsettings → superusersettings (idempotent)
-- If superusersettings already exists (created above in Section 3), just drop the old table.
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'interestpostingsettings') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'superusersettings') THEN
            ALTER TABLE interestpostingsettings RENAME TO superusersettings;
        ELSE
            DROP TABLE interestpostingsettings;
        END IF;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS superusersettings (
    id                          INT GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1),
    branchid                    INTEGER   NOT NULL DEFAULT 1,
    allowsavinginterestchange   BOOLEAN   NOT NULL DEFAULT FALSE,
    allowfdinterestchange       BOOLEAN   NOT NULL DEFAULT FALSE,
    allowrdinterestchange       BOOLEAN   NOT NULL DEFAULT FALSE,
    allowloaninterestchange     BOOLEAN   NOT NULL DEFAULT FALSE,
    enableibtransactions        BOOLEAN   NOT NULL DEFAULT TRUE,
    allowgstdeduction           BOOLEAN   NOT NULL DEFAULT TRUE,
    CONSTRAINT superusersettings_pkey PRIMARY KEY (id, branchid)
);

ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS enableibtransactions BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS allowgstdeduction    BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE bankfdaccountdetail ADD COLUMN IF NOT EXISTS tdsamount NUMERIC(18,2) NOT NULL DEFAULT 0;

-- voucherbfddetail incremental columns
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS voucherid         INT NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS vacccrdrid        INT NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS fdaccid           INT NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS fdaccdetid        INT NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS amountcr          NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS amountdr          NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS operation         VARCHAR(5) NOT NULL DEFAULT '';
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS valuedate         TIMESTAMP(3) NOT NULL DEFAULT now();
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS voucherdate       TIMESTAMP(3) NOT NULL DEFAULT now();
ALTER TABLE voucherbfddetail ADD COLUMN IF NOT EXISTS vouchermainstatus VARCHAR(2) NULL;

-- employeemaster incremental columns (Step 1 & Step 2 fields)
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS relativename      VARCHAR(100) NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS relation          VARCHAR(50)  NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS station           VARCHAR(100) NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS maritalstatus     INTEGER      NOT NULL DEFAULT 1;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS isleave           BOOLEAN      NOT NULL DEFAULT FALSE;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS leavedate         DATE         NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS hoacno            VARCHAR(50)  NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS pfaccountno       VARCHAR(50)  NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS uanno             VARCHAR(50)  NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS esicaccountno     VARCHAR(50)  NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS lastincrementdate DATE         NULL;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS savingaccountid        INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS savingaccountbranchid  INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE employeemaster ADD COLUMN IF NOT EXISTS educationqual          TEXT         NULL;

-- employee leave allotment
CREATE TABLE IF NOT EXISTS employeeleaveallotment (
    id              SERIAL,
    employeeid      INTEGER      NOT NULL,
    branchid        INTEGER      NOT NULL,
    leavetype       VARCHAR(100) NOT NULL,
    noofdays        INTEGER      NOT NULL DEFAULT 0,
    allotmentdate   DATE         NOT NULL,
    CONSTRAINT pk_employeeleaveallotment PRIMARY KEY (id)
);

-- superusersettings: agent module visibility flag
ALTER TABLE superusersettings ADD COLUMN IF NOT EXISTS showagentmodule BOOLEAN NOT NULL DEFAULT FALSE;

-- Agent module tables
CREATE TABLE IF NOT EXISTS agentlevel (
    id              SERIAL,
    branchid        INTEGER       NOT NULL DEFAULT 0,
    code            VARCHAR(20)   NOT NULL DEFAULT '',
    description     VARCHAR(150)  NOT NULL DEFAULT '',
    parentlevelid   INTEGER       NULL,
    CONSTRAINT pk_agentlevel PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS agentmaster (
    id              SERIAL,
    branchid        INTEGER       NOT NULL DEFAULT 0,
    code            VARCHAR(20)   NOT NULL DEFAULT '',
    name            VARCHAR(150)  NOT NULL DEFAULT '',
    agentlevelid    INTEGER       NULL,
    phone           VARCHAR(20)   NOT NULL DEFAULT '',
    address         VARCHAR(200)  NOT NULL DEFAULT '',
    isactive        BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_agentmaster PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS accountagent (
    id              SERIAL,
    branchid        INTEGER       NOT NULL DEFAULT 0,
    accountid       INTEGER       NOT NULL DEFAULT 0,
    acctype         INTEGER       NOT NULL DEFAULT 0,
    agentid         INTEGER       NOT NULL DEFAULT 0,
    fromdate        DATE          NOT NULL,
    todate          DATE          NULL,
    CONSTRAINT pk_accountagent PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS agentlogin (
    id                  SERIAL,
    branchid            INTEGER       NOT NULL DEFAULT 0,
    agentmasterid       INTEGER       NOT NULL DEFAULT 0,
    username            VARCHAR(100)  NOT NULL DEFAULT '',
    passwordhash        VARCHAR(300)  NOT NULL DEFAULT '',
    issuperagent        BOOLEAN       NOT NULL DEFAULT FALSE,
    isactive            BOOLEAN       NOT NULL DEFAULT TRUE,
    refreshtoken        VARCHAR(500)  NULL,
    refreshtokenexpiry  TIMESTAMP     NULL,
    createdat           TIMESTAMP     NOT NULL DEFAULT NOW(),
    CONSTRAINT pk_agentlogin PRIMARY KEY (id),
    CONSTRAINT uq_agentlogin_username UNIQUE (username)
);

CREATE TABLE IF NOT EXISTS agentcollection (
    id              SERIAL,
    branchid        INTEGER       NOT NULL DEFAULT 0,
    agentid         INTEGER       NOT NULL DEFAULT 0,
    accountid       INTEGER       NOT NULL DEFAULT 0,
    acctype         VARCHAR(20)   NOT NULL DEFAULT '',
    amount          NUMERIC(18,2) NOT NULL DEFAULT 0,
    collectiondate  DATE          NOT NULL DEFAULT CURRENT_DATE,
    isposted        BOOLEAN       NOT NULL DEFAULT FALSE,
    voucherid       INTEGER       NULL,
    notes           VARCHAR(300)  NULL,
    createdat       TIMESTAMP     NOT NULL DEFAULT NOW(),
    CONSTRAINT pk_agentcollection PRIMARY KEY (id)
);

-- agentlevel incremental columns
ALTER TABLE agentlevel ADD COLUMN IF NOT EXISTS branchid        INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE agentlevel ADD COLUMN IF NOT EXISTS code            VARCHAR(20)  NOT NULL DEFAULT '';
ALTER TABLE agentlevel ADD COLUMN IF NOT EXISTS description     VARCHAR(150) NOT NULL DEFAULT '';
ALTER TABLE agentlevel ADD COLUMN IF NOT EXISTS parentlevelid   INTEGER      NULL;

-- agentmaster incremental columns
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS branchid       INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS code           VARCHAR(20)  NOT NULL DEFAULT '';
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS name           VARCHAR(150) NOT NULL DEFAULT '';
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS agentlevelid   INTEGER      NULL;
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS phone          VARCHAR(20)  NOT NULL DEFAULT '';
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS address        VARCHAR(200) NOT NULL DEFAULT '';
ALTER TABLE agentmaster ADD COLUMN IF NOT EXISTS isactive       BOOLEAN      NOT NULL DEFAULT TRUE;

-- accountagent incremental columns
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS branchid      INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS accountid     INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS acctype       INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS agentid       INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS fromdate      DATE         NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE accountagent ADD COLUMN IF NOT EXISTS todate        DATE         NULL;

-- agentlogin incremental columns
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS branchid           INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS agentmasterid      INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS username           VARCHAR(100) NOT NULL DEFAULT '';
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS passwordhash       VARCHAR(300) NOT NULL DEFAULT '';
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS issuperagent       BOOLEAN      NOT NULL DEFAULT FALSE;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS isactive           BOOLEAN      NOT NULL DEFAULT TRUE;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS refreshtoken       VARCHAR(500) NULL;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS refreshtokenexpiry TIMESTAMP    NULL;
ALTER TABLE agentlogin ADD COLUMN IF NOT EXISTS createdat          TIMESTAMP    NOT NULL DEFAULT NOW();
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_agentlogin_username') THEN
        ALTER TABLE agentlogin ADD CONSTRAINT uq_agentlogin_username UNIQUE (username);
    END IF;
END $$;

-- agentcollection incremental columns
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS branchid       INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS agentid        INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS accountid      INTEGER       NOT NULL DEFAULT 0;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS acctype        VARCHAR(20)   NOT NULL DEFAULT '';
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS amount         NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS collectiondate DATE          NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS isposted       BOOLEAN       NOT NULL DEFAULT FALSE;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS voucherid      INTEGER       NULL;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS notes          VARCHAR(300)  NULL;
ALTER TABLE agentcollection ADD COLUMN IF NOT EXISTS createdat      TIMESTAMP     NOT NULL DEFAULT NOW();

-- ibvoucherexpensedetail incremental columns (added for IB Loan Expense feature)
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS ibvoucherid       INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS loanproductid     INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS expensecategoryid INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS expenseamount     NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS totaltax          NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS netamount         NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS remarks           VARCHAR(300);
ALTER TABLE ibvoucherexpensedetail ADD COLUMN IF NOT EXISTS craccounttypeid   INTEGER      NOT NULL DEFAULT 0;

-- autodebitaccount incremental columns
ALTER TABLE autodebitaccount ADD COLUMN IF NOT EXISTS savingaccountid INTEGER NULL;

-- itemmaster: rename taxgroupid -> taxtypeid (now binds to specific tax rate, not tax group)
DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_attribute
        WHERE attrelid = 'itemmaster'::regclass
          AND attname = 'taxgroupid'
          AND NOT attisdropped
    ) THEN
        ALTER TABLE itemmaster RENAME COLUMN taxgroupid TO taxtypeid;
    END IF;
END $$;

-- Stock Voucher module tables
CREATE TABLE IF NOT EXISTS stockaccountsettings (
    id              SERIAL PRIMARY KEY,
    branchid        INTEGER NOT NULL,
    purchaseaccid   INTEGER NOT NULL DEFAULT 0,
    salesaccid      INTEGER NOT NULL DEFAULT 0,
    issueaccid      INTEGER NOT NULL DEFAULT 0,
    adjustmentaccid INTEGER NOT NULL DEFAULT 0,
    UNIQUE (branchid)
);

CREATE TABLE IF NOT EXISTS stockvoucherdetail (
    id          SERIAL PRIMARY KEY,
    branchid    INTEGER         NOT NULL,
    voucherid   INTEGER         NOT NULL,
    itemid      INTEGER         NOT NULL,
    locationid  INTEGER,
    qty         NUMERIC(18,4)   NOT NULL DEFAULT 0,
    rate        NUMERIC(18,4)   NOT NULL DEFAULT 0,
    amount      NUMERIC(18,2)   NOT NULL DEFAULT 0,
    taxtypeid   INTEGER,
    taxamount   NUMERIC(18,2)   NOT NULL DEFAULT 0,
    netamount   NUMERIC(18,2)   NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS itemopeningstock (
    id          SERIAL PRIMARY KEY,
    branchid    INTEGER         NOT NULL,
    itemid      INTEGER         NOT NULL,
    locationid  INTEGER,
    qty         NUMERIC(18,4)   NOT NULL DEFAULT 0,
    value       NUMERIC(18,2)   NOT NULL DEFAULT 0,
    CONSTRAINT uq_itemopeningstock_item_loc UNIQUE (branchid, itemid, locationid)
);

-- ── Inventory Enhancements (2026-12-03) ────────────────────────────────────────

-- Location master: account linking
ALTER TABLE inventorylocation ADD COLUMN IF NOT EXISTS loadingaccid            INTEGER;
ALTER TABLE inventorylocation ADD COLUMN IF NOT EXISTS roundoffaccid           INTEGER;
ALTER TABLE inventorylocation ADD COLUMN IF NOT EXISTS salesmanaccid           INTEGER;
ALTER TABLE inventorylocation ADD COLUMN IF NOT EXISTS otherdirectincomeaccid  INTEGER;
ALTER TABLE inventorylocation ADD COLUMN IF NOT EXISTS otherdirectexpenseaccid INTEGER;

-- Stock group: per-group account overrides
ALTER TABLE stockgroup ADD COLUMN IF NOT EXISTS salesaccid          INTEGER;
ALTER TABLE stockgroup ADD COLUMN IF NOT EXISTS purchaseaccid       INTEGER;
ALTER TABLE stockgroup ADD COLUMN IF NOT EXISTS salesreturnaccid    INTEGER;
ALTER TABLE stockgroup ADD COLUMN IF NOT EXISTS purchasereturnaccid INTEGER;
ALTER TABLE stockgroup ADD COLUMN IF NOT EXISTS stocktransferaccid  INTEGER;

-- Stock voucher detail: transfer location columns
ALTER TABLE stockvoucherdetail ADD COLUMN IF NOT EXISTS fromlocationid INTEGER;
ALTER TABLE stockvoucherdetail ADD COLUMN IF NOT EXISTS tolocationid   INTEGER;

-- Stock account settings: create voucher with bill
ALTER TABLE stockaccountsettings ADD COLUMN IF NOT EXISTS createvoucherwithbill BOOLEAN NOT NULL DEFAULT FALSE;

-- Sale Bill
CREATE TABLE IF NOT EXISTS salebill (
    id           SERIAL PRIMARY KEY,
    branchid     INTEGER         NOT NULL,
    billno       INTEGER         NOT NULL,
    billdate     DATE            NOT NULL,
    customertype VARCHAR(10)     NOT NULL DEFAULT 'Cash',
    customerid   INTEGER,
    customername VARCHAR(200),
    locationid   INTEGER,
    subtotal     NUMERIC(18,2)   NOT NULL DEFAULT 0,
    taxamount    NUMERIC(18,2)   NOT NULL DEFAULT 0,
    totalamount  NUMERIC(18,2)   NOT NULL DEFAULT 0,
    isposted     BOOLEAN         NOT NULL DEFAULT FALSE,
    voucherid    INTEGER,
    narration    TEXT,
    createdat    TIMESTAMP       NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_salebill_branchid ON salebill (branchid, billno);

CREATE TABLE IF NOT EXISTS salebilldetail (
    id        SERIAL PRIMARY KEY,
    branchid  INTEGER         NOT NULL,
    billid    INTEGER         NOT NULL REFERENCES salebill(id) ON DELETE CASCADE,
    itemid    INTEGER         NOT NULL,
    locationid INTEGER,
    qty       NUMERIC(18,4)   NOT NULL DEFAULT 0,
    rate      NUMERIC(18,4)   NOT NULL DEFAULT 0,
    amount    NUMERIC(18,2)   NOT NULL DEFAULT 0,
    taxtypeid INTEGER,
    taxamount NUMERIC(18,2)   NOT NULL DEFAULT 0,
    netamount NUMERIC(18,2)   NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_salebilldetail_billid ON salebilldetail (billid);

-- =============================================================================
-- FIX: Replace global unique constraints on product tables with per-branch ones.
-- Products must be unique per branch, not globally across all branches.
-- =============================================================================

-- savingproduct: drop global constraints, add per-branch composites
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'savingproduct_productcode_key') THEN
        ALTER TABLE savingproduct DROP CONSTRAINT savingproduct_productcode_key;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'savingproduct_productname_key') THEN
        ALTER TABLE savingproduct DROP CONSTRAINT savingproduct_productname_key;
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_savingproduct_code_branch') THEN
        ALTER TABLE savingproduct ADD CONSTRAINT uq_savingproduct_code_branch UNIQUE (productcode, branchid);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_savingproduct_name_branch') THEN
        ALTER TABLE savingproduct ADD CONSTRAINT uq_savingproduct_name_branch UNIQUE (productname, branchid);
    END IF;
END $$;

-- savinginterestslab: drop global slabname unique, add per-branch
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'savinginterestslab_slabname_key') THEN
        ALTER TABLE savinginterestslab DROP CONSTRAINT savinginterestslab_slabname_key;
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_savinginterestslab_name_branch') THEN
        ALTER TABLE savinginterestslab ADD CONSTRAINT uq_savinginterestslab_name_branch UNIQUE (slabname, branchid);
    END IF;
END $$;

-- fdproduct: drop global constraints, add per-branch composites
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fdproduct_productcode_key') THEN
        ALTER TABLE fdproduct DROP CONSTRAINT fdproduct_productcode_key;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fdproduct_productname_key') THEN
        ALTER TABLE fdproduct DROP CONSTRAINT fdproduct_productname_key;
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_fdproduct_code_branch') THEN
        ALTER TABLE fdproduct ADD CONSTRAINT uq_fdproduct_code_branch UNIQUE (productcode, branchid);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_fdproduct_name_branch') THEN
        ALTER TABLE fdproduct ADD CONSTRAINT uq_fdproduct_name_branch UNIQUE (productname, branchid);
    END IF;
END $$;

-- fdinterestslab: add per-branch slabname unique (no global constraint existed, just enforce per-branch)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_fdinterestslab_name_branch') THEN
        ALTER TABLE fdinterestslab ADD CONSTRAINT uq_fdinterestslab_name_branch UNIQUE (slabname, branchid);
    END IF;
END $$;

-- rdproduct: add per-branch unique for productname and productcode
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_rdproduct_code_branch') THEN
        ALTER TABLE rdproduct ADD CONSTRAINT uq_rdproduct_code_branch UNIQUE (productcode, brid);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_rdproduct_name_branch') THEN
        ALTER TABLE rdproduct ADD CONSTRAINT uq_rdproduct_name_branch UNIQUE (productname, brid);
    END IF;
END $$;

-- rdinterestslab: add per-branch slabname unique
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_rdinterestslab_name_branch') THEN
        ALTER TABLE rdinterestslab ADD CONSTRAINT uq_rdinterestslab_name_branch UNIQUE (slabname, branchid);
    END IF;
END $$;

-- loanproduct: add per-branch unique for code and productname
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_loanproduct_code_branch') THEN
        ALTER TABLE loanproduct ADD CONSTRAINT uq_loanproduct_code_branch UNIQUE (code, brid);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_loanproduct_name_branch') THEN
        ALTER TABLE loanproduct ADD CONSTRAINT uq_loanproduct_name_branch UNIQUE (productname, brid);
    END IF;
END $$;

-- accgstinfo: address fields for GST-registered accounts
ALTER TABLE accgstinfo ADD COLUMN IF NOT EXISTS addressline1 VARCHAR(200) NULL;
ALTER TABLE accgstinfo ADD COLUMN IF NOT EXISTS addressline2 VARCHAR(200) NULL;

-- salebill: payment mode + net bill amount after adjustments
ALTER TABLE salebill ADD COLUMN IF NOT EXISTS saletype      VARCHAR(20)   NOT NULL DEFAULT 'FullCash';
ALTER TABLE salebill ADD COLUMN IF NOT EXISTS cashpaid      NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE salebill ADD COLUMN IF NOT EXISTS adjamount     NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE salebill ADD COLUMN IF NOT EXISTS netbillamount NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE salebill ADD COLUMN IF NOT EXISTS taxmode       VARCHAR(20)   DEFAULT 'CGST+SGST';

-- taxtype: SGST and IGST account pairs for proper intrastate/interstate GL split
ALTER TABLE taxtype ADD COLUMN IF NOT EXISTS sgstinaccid  INTEGER;
ALTER TABLE taxtype ADD COLUMN IF NOT EXISTS sgstoutaccid INTEGER;
ALTER TABLE taxtype ADD COLUMN IF NOT EXISTS igstinaccid  INTEGER;
ALTER TABLE taxtype ADD COLUMN IF NOT EXISTS igstoutaccid INTEGER;

-- salebilladjustment: freight, loading, discount, round-off per bill
CREATE TABLE IF NOT EXISTS salebilladjustment (
    id       SERIAL PRIMARY KEY,
    branchid INTEGER         NOT NULL,
    billid   INTEGER         NOT NULL REFERENCES salebill(id) ON DELETE CASCADE,
    adjtype  VARCHAR(30)     NOT NULL DEFAULT 'Freight',
    accid    INTEGER         NOT NULL DEFAULT 0,
    amount   NUMERIC(18,2)  NOT NULL DEFAULT 0,
    isadd    BOOLEAN         NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_salebilladjustment_billid ON salebilladjustment(billid);

-- =============================================================================
-- SALARY MODULE — FORMULA ENGINE (2026-12-19)
-- =============================================================================

-- salarycomponent: formula-driven calculation fields
ALTER TABLE salarycomponent ADD COLUMN IF NOT EXISTS formulatype           VARCHAR(30)   NOT NULL DEFAULT 'FIXED';
ALTER TABLE salarycomponent ADD COLUMN IF NOT EXISTS formulabasecompid     INTEGER       NULL;
ALTER TABLE salarycomponent ADD COLUMN IF NOT EXISTS formulaperc           NUMERIC(8,4)  NOT NULL DEFAULT 0;
ALTER TABLE salarycomponent ADD COLUMN IF NOT EXISTS isemployercontribution SMALLINT     NOT NULL DEFAULT 0;

-- monthlysalarycompdetail: flag whether a saved component is an employer contribution
ALTER TABLE monthlysalarycompdetail ADD COLUMN IF NOT EXISTS isemployercontribution SMALLINT NOT NULL DEFAULT 0;

-- payrollptslab: Professional Tax slab configuration per branch
CREATE TABLE IF NOT EXISTS payrollptslab (
    id        SERIAL,
    branchid  INTEGER       NOT NULL DEFAULT 0,
    fromamt   NUMERIC(18,2) NOT NULL DEFAULT 0,
    toamt     NUMERIC(18,2) NOT NULL DEFAULT 0,
    ptamt     NUMERIC(18,2) NOT NULL DEFAULT 0,
    seqno     INTEGER       NOT NULL DEFAULT 0,
    CONSTRAINT pk_payrollptslab PRIMARY KEY (id, branchid)
);


-- =============================================================================
-- SALARY VOUCHER POSTING (2026-12-20)
-- =============================================================================

-- monthlysalary: status tracking and voucher link
ALTER TABLE monthlysalary ADD COLUMN IF NOT EXISTS status       VARCHAR(20)  NOT NULL DEFAULT 'Processed';
ALTER TABLE monthlysalary ADD COLUMN IF NOT EXISTS voucherid    INTEGER      NULL;
ALTER TABLE monthlysalary ADD COLUMN IF NOT EXISTS voucherdate  TIMESTAMP    NULL;

-- payrollsettings: account to credit net pay when posting salary voucher
ALTER TABLE payrollsettings ADD COLUMN IF NOT EXISTS netpayaccid INTEGER NOT NULL DEFAULT 0;
