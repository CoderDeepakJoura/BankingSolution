using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class InventoryEnhancements : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ── inventorylocation: account linking columns ────────────────────────
            migrationBuilder.AddColumn<int>(name: "loadingaccid",           table: "inventorylocation", nullable: true);
            migrationBuilder.AddColumn<int>(name: "roundoffaccid",          table: "inventorylocation", nullable: true);
            migrationBuilder.AddColumn<int>(name: "salesmanaccid",          table: "inventorylocation", nullable: true);
            migrationBuilder.AddColumn<int>(name: "otherdirectincomeaccid", table: "inventorylocation", nullable: true);
            migrationBuilder.AddColumn<int>(name: "otherdirectexpenseaccid",table: "inventorylocation", nullable: true);

            // ── stockgroup: per-group account overrides ───────────────────────────
            migrationBuilder.AddColumn<int>(name: "salesaccid",         table: "stockgroup", nullable: true);
            migrationBuilder.AddColumn<int>(name: "purchaseaccid",      table: "stockgroup", nullable: true);
            migrationBuilder.AddColumn<int>(name: "salesreturnaccid",   table: "stockgroup", nullable: true);
            migrationBuilder.AddColumn<int>(name: "purchasereturnaccid",table: "stockgroup", nullable: true);
            migrationBuilder.AddColumn<int>(name: "stocktransferaccid", table: "stockgroup", nullable: true);

            // ── stockvoucherdetail: transfer location columns ─────────────────────
            migrationBuilder.AddColumn<int>(name: "fromlocationid", table: "stockvoucherdetail", nullable: true);
            migrationBuilder.AddColumn<int>(name: "tolocationid",   table: "stockvoucherdetail", nullable: true);

            // ── stockaccountsettings: create voucher with bill flag ───────────────
            migrationBuilder.AddColumn<bool>(name: "createvoucherwithbill", table: "stockaccountsettings",
                nullable: false, defaultValue: false);

            // ── salebill table ────────────────────────────────────────────────────
            migrationBuilder.CreateTable(
                name: "salebill",
                columns: table => new
                {
                    id = table.Column<int>(nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid      = table.Column<int>(nullable: false),
                    billno        = table.Column<int>(nullable: false),
                    billdate      = table.Column<DateTime>(type: "date", nullable: false),
                    customertype  = table.Column<string>(maxLength: 10, nullable: false, defaultValue: "Cash"),
                    customerid    = table.Column<int>(nullable: true),
                    customername  = table.Column<string>(maxLength: 200, nullable: true),
                    locationid    = table.Column<int>(nullable: true),
                    subtotal      = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    taxamount     = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    totalamount   = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    isposted      = table.Column<bool>(nullable: false, defaultValue: false),
                    voucherid     = table.Column<int>(nullable: true),
                    narration     = table.Column<string>(nullable: true),
                    createdat     = table.Column<DateTime>(nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_salebill", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_salebill_branchid",
                table: "salebill",
                columns: new[] { "branchid", "billno" });

            // ── salebilldetail table ──────────────────────────────────────────────
            migrationBuilder.CreateTable(
                name: "salebilldetail",
                columns: table => new
                {
                    id        = table.Column<int>(nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid  = table.Column<int>(nullable: false),
                    billid    = table.Column<int>(nullable: false),
                    itemid    = table.Column<int>(nullable: false),
                    locationid= table.Column<int>(nullable: true),
                    qty       = table.Column<decimal>(type: "numeric(18,4)", nullable: false, defaultValue: 0m),
                    rate      = table.Column<decimal>(type: "numeric(18,4)", nullable: false, defaultValue: 0m),
                    amount    = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    taxtypeid = table.Column<int>(nullable: true),
                    taxamount = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    netamount = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_salebilldetail", x => x.id);
                    table.ForeignKey(
                        name: "FK_salebilldetail_salebill",
                        column: x => x.billid,
                        principalTable: "salebill",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_salebilldetail_billid",
                table: "salebilldetail",
                column: "billid");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "salebilldetail");
            migrationBuilder.DropTable(name: "salebill");

            migrationBuilder.DropColumn(name: "createvoucherwithbill", table: "stockaccountsettings");
            migrationBuilder.DropColumn(name: "fromlocationid",         table: "stockvoucherdetail");
            migrationBuilder.DropColumn(name: "tolocationid",           table: "stockvoucherdetail");
            migrationBuilder.DropColumn(name: "salesaccid",         table: "stockgroup");
            migrationBuilder.DropColumn(name: "purchaseaccid",      table: "stockgroup");
            migrationBuilder.DropColumn(name: "salesreturnaccid",   table: "stockgroup");
            migrationBuilder.DropColumn(name: "purchasereturnaccid",table: "stockgroup");
            migrationBuilder.DropColumn(name: "stocktransferaccid", table: "stockgroup");
            migrationBuilder.DropColumn(name: "loadingaccid",           table: "inventorylocation");
            migrationBuilder.DropColumn(name: "roundoffaccid",          table: "inventorylocation");
            migrationBuilder.DropColumn(name: "salesmanaccid",          table: "inventorylocation");
            migrationBuilder.DropColumn(name: "otherdirectincomeaccid", table: "inventorylocation");
            migrationBuilder.DropColumn(name: "otherdirectexpenseaccid",table: "inventorylocation");
        }
    }
}
