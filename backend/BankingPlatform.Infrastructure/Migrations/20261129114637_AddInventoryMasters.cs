using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddInventoryMasters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "autodebitrundetail_pkey",
                table: "autodebitrundetail");

            migrationBuilder.DropPrimaryKey(
                name: "autodebitrun_pkey",
                table: "autodebitrun");

            migrationBuilder.DropPrimaryKey(
                name: "autodebitaccount_pkey",
                table: "autodebitaccount");

            migrationBuilder.RenameColumn(
                name: "enableAutoDebit",
                table: "superusersettings",
                newName: "enableautodebit");

            migrationBuilder.RenameColumn(
                name: "autoDebitRunMinute",
                table: "superusersettings",
                newName: "autodebitrunminute");

            migrationBuilder.RenameColumn(
                name: "autoDebitRunHour",
                table: "superusersettings",
                newName: "autodebitrunhour");

            migrationBuilder.RenameColumn(
                name: "autoDebitProcessRdKist",
                table: "superusersettings",
                newName: "autodebitprocessrdkist");

            migrationBuilder.RenameColumn(
                name: "autoDebitProcessLoanRecovery",
                table: "superusersettings",
                newName: "autodebitprocessloanrecovery");

            migrationBuilder.RenameColumn(
                name: "voucherId",
                table: "autodebitrundetail",
                newName: "voucherid");

            migrationBuilder.RenameColumn(
                name: "runId",
                table: "autodebitrundetail",
                newName: "runid");

            migrationBuilder.RenameColumn(
                name: "errorMessage",
                table: "autodebitrundetail",
                newName: "errormessage");

            migrationBuilder.RenameColumn(
                name: "accountType",
                table: "autodebitrundetail",
                newName: "accounttype");

            migrationBuilder.RenameColumn(
                name: "accountNo",
                table: "autodebitrundetail",
                newName: "accountno");

            migrationBuilder.RenameColumn(
                name: "accountName",
                table: "autodebitrundetail",
                newName: "accountname");

            migrationBuilder.RenameColumn(
                name: "totalAccounts",
                table: "autodebitrun",
                newName: "totalaccounts");

            migrationBuilder.RenameColumn(
                name: "telegramSent",
                table: "autodebitrun",
                newName: "telegramsent");

            migrationBuilder.RenameColumn(
                name: "successCount",
                table: "autodebitrun",
                newName: "successcount");

            migrationBuilder.RenameColumn(
                name: "startTime",
                table: "autodebitrun",
                newName: "starttime");

            migrationBuilder.RenameColumn(
                name: "runDate",
                table: "autodebitrun",
                newName: "rundate");

            migrationBuilder.RenameColumn(
                name: "failCount",
                table: "autodebitrun",
                newName: "failcount");

            migrationBuilder.RenameColumn(
                name: "endTime",
                table: "autodebitrun",
                newName: "endtime");

            migrationBuilder.RenameColumn(
                name: "createdAt",
                table: "autodebitaccount",
                newName: "createdat");

            migrationBuilder.AlterColumn<string>(
                name: "telegramchatid",
                table: "superusersettings",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(50)",
                oldMaxLength: 50,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "telegramchatid",
                table: "member",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "status",
                table: "autodebitrundetail",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "errormessage",
                table: "autodebitrundetail",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(500)",
                oldMaxLength: 500,
                oldNullable: true);

            migrationBuilder.AlterColumn<decimal>(
                name: "amount",
                table: "autodebitrundetail",
                type: "numeric",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,2)");

            migrationBuilder.AlterColumn<string>(
                name: "accounttype",
                table: "autodebitrundetail",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "accountno",
                table: "autodebitrundetail",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "accountname",
                table: "autodebitrundetail",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(200)",
                oldMaxLength: 200,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "telegramsent",
                table: "autodebitrun",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(5)",
                oldMaxLength: 5,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "status",
                table: "autodebitrun",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<DateTime>(
                name: "rundate",
                table: "autodebitrun",
                type: "timestamp without time zone",
                nullable: false,
                oldClrType: typeof(DateTime),
                oldType: "date");

            migrationBuilder.AlterColumn<string>(
                name: "notes",
                table: "autodebitaccount",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(200)",
                oldMaxLength: 200,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "accounttype",
                table: "autodebitaccount",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.AddColumn<int>(
                name: "savingaccountid",
                table: "autodebitaccount",
                type: "integer",
                nullable: true);

            migrationBuilder.AddPrimaryKey(
                name: "pk_autodebitrundetail",
                table: "autodebitrundetail",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "pk_autodebitrun",
                table: "autodebitrun",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "pk_autodebitaccount",
                table: "autodebitaccount",
                column: "id");

            migrationBuilder.CreateTable(
                name: "agentcollection",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    agentid = table.Column<int>(type: "integer", nullable: false),
                    accountid = table.Column<int>(type: "integer", nullable: false),
                    acctype = table.Column<string>(type: "text", nullable: false),
                    amount = table.Column<decimal>(type: "numeric", nullable: false),
                    collectiondate = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    isposted = table.Column<bool>(type: "boolean", nullable: false),
                    voucherid = table.Column<int>(type: "integer", nullable: true),
                    notes = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_agentcollection", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "agentlogin",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    agentmasterid = table.Column<int>(type: "integer", nullable: false),
                    username = table.Column<string>(type: "text", nullable: false),
                    passwordhash = table.Column<string>(type: "text", nullable: false),
                    issuperagent = table.Column<bool>(type: "boolean", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    refreshtoken = table.Column<string>(type: "text", nullable: true),
                    refreshtokenexpiry = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_agentlogin", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "inventorylocation",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_inventorylocation", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "itemmaster",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    stockgroupid = table.Column<int>(type: "integer", nullable: false),
                    unitid = table.Column<int>(type: "integer", nullable: false),
                    hsncode = table.Column<string>(type: "text", nullable: false),
                    taxgroupid = table.Column<int>(type: "integer", nullable: true),
                    purchaseprice = table.Column<decimal>(type: "numeric", nullable: false),
                    saleprice = table.Column<decimal>(type: "numeric", nullable: false),
                    minstock = table.Column<decimal>(type: "numeric", nullable: false),
                    maxstock = table.Column<decimal>(type: "numeric", nullable: false),
                    openingstock = table.Column<decimal>(type: "numeric", nullable: false),
                    openingstockval = table.Column<decimal>(type: "numeric", nullable: false),
                    locationid = table.Column<int>(type: "integer", nullable: true),
                    description = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_itemmaster", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "stockgroup",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    parentid = table.Column<int>(type: "integer", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_stockgroup", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "unit",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_unit", x => x.id);
                });

            migrationBuilder.AddForeignKey(
                name: "fk_autodebitrundetail_autodebitrun_runid",
                table: "autodebitrundetail",
                column: "runid",
                principalTable: "autodebitrun",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_autodebitrundetail_autodebitrun_runid",
                table: "autodebitrundetail");

            migrationBuilder.DropTable(
                name: "agentcollection");

            migrationBuilder.DropTable(
                name: "agentlogin");

            migrationBuilder.DropTable(
                name: "inventorylocation");

            migrationBuilder.DropTable(
                name: "itemmaster");

            migrationBuilder.DropTable(
                name: "stockgroup");

            migrationBuilder.DropTable(
                name: "unit");

            migrationBuilder.DropPrimaryKey(
                name: "pk_autodebitrundetail",
                table: "autodebitrundetail");

            migrationBuilder.DropPrimaryKey(
                name: "pk_autodebitrun",
                table: "autodebitrun");

            migrationBuilder.DropPrimaryKey(
                name: "pk_autodebitaccount",
                table: "autodebitaccount");

            migrationBuilder.DropColumn(
                name: "telegramchatid",
                table: "member");

            migrationBuilder.DropColumn(
                name: "savingaccountid",
                table: "autodebitaccount");

            migrationBuilder.RenameColumn(
                name: "enableautodebit",
                table: "superusersettings",
                newName: "enableAutoDebit");

            migrationBuilder.RenameColumn(
                name: "autodebitrunminute",
                table: "superusersettings",
                newName: "autoDebitRunMinute");

            migrationBuilder.RenameColumn(
                name: "autodebitrunhour",
                table: "superusersettings",
                newName: "autoDebitRunHour");

            migrationBuilder.RenameColumn(
                name: "autodebitprocessrdkist",
                table: "superusersettings",
                newName: "autoDebitProcessRdKist");

            migrationBuilder.RenameColumn(
                name: "autodebitprocessloanrecovery",
                table: "superusersettings",
                newName: "autoDebitProcessLoanRecovery");

            migrationBuilder.RenameColumn(
                name: "voucherid",
                table: "autodebitrundetail",
                newName: "voucherId");

            migrationBuilder.RenameColumn(
                name: "runid",
                table: "autodebitrundetail",
                newName: "runId");

            migrationBuilder.RenameColumn(
                name: "errormessage",
                table: "autodebitrundetail",
                newName: "errorMessage");

            migrationBuilder.RenameColumn(
                name: "accounttype",
                table: "autodebitrundetail",
                newName: "accountType");

            migrationBuilder.RenameColumn(
                name: "accountno",
                table: "autodebitrundetail",
                newName: "accountNo");

            migrationBuilder.RenameColumn(
                name: "accountname",
                table: "autodebitrundetail",
                newName: "accountName");

            migrationBuilder.RenameColumn(
                name: "totalaccounts",
                table: "autodebitrun",
                newName: "totalAccounts");

            migrationBuilder.RenameColumn(
                name: "telegramsent",
                table: "autodebitrun",
                newName: "telegramSent");

            migrationBuilder.RenameColumn(
                name: "successcount",
                table: "autodebitrun",
                newName: "successCount");

            migrationBuilder.RenameColumn(
                name: "starttime",
                table: "autodebitrun",
                newName: "startTime");

            migrationBuilder.RenameColumn(
                name: "rundate",
                table: "autodebitrun",
                newName: "runDate");

            migrationBuilder.RenameColumn(
                name: "failcount",
                table: "autodebitrun",
                newName: "failCount");

            migrationBuilder.RenameColumn(
                name: "endtime",
                table: "autodebitrun",
                newName: "endTime");

            migrationBuilder.RenameColumn(
                name: "createdat",
                table: "autodebitaccount",
                newName: "createdAt");

            migrationBuilder.AlterColumn<string>(
                name: "telegramchatid",
                table: "superusersettings",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "status",
                table: "autodebitrundetail",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "errorMessage",
                table: "autodebitrundetail",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<decimal>(
                name: "amount",
                table: "autodebitrundetail",
                type: "numeric(18,2)",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric");

            migrationBuilder.AlterColumn<string>(
                name: "accountType",
                table: "autodebitrundetail",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "accountNo",
                table: "autodebitrundetail",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "accountName",
                table: "autodebitrundetail",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "telegramSent",
                table: "autodebitrun",
                type: "character varying(5)",
                maxLength: 5,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "status",
                table: "autodebitrun",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<DateTime>(
                name: "runDate",
                table: "autodebitrun",
                type: "date",
                nullable: false,
                oldClrType: typeof(DateTime),
                oldType: "timestamp without time zone");

            migrationBuilder.AlterColumn<string>(
                name: "notes",
                table: "autodebitaccount",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "accounttype",
                table: "autodebitaccount",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddPrimaryKey(
                name: "autodebitrundetail_pkey",
                table: "autodebitrundetail",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "autodebitrun_pkey",
                table: "autodebitrun",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "autodebitaccount_pkey",
                table: "autodebitaccount",
                column: "id");
        }
    }
}
