using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class AddStockVoucherTables : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "stockaccountsettings",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    purchaseaccid = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    salesaccid = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    issueaccid = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    adjustmentaccid = table.Column<int>(type: "integer", nullable: false, defaultValue: 0)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_stockaccountsettings", x => x.id);
                    table.UniqueConstraint("UQ_stockaccountsettings_branch", x => x.branchid);
                });

            migrationBuilder.CreateTable(
                name: "stockvoucherdetail",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    voucherid = table.Column<int>(type: "integer", nullable: false),
                    itemid = table.Column<int>(type: "integer", nullable: false),
                    locationid = table.Column<int>(type: "integer", nullable: true),
                    qty = table.Column<decimal>(type: "numeric(18,4)", nullable: false, defaultValue: 0m),
                    rate = table.Column<decimal>(type: "numeric(18,4)", nullable: false, defaultValue: 0m),
                    amount = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    taxtypeid = table.Column<int>(type: "integer", nullable: true),
                    taxamount = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m),
                    netamount = table.Column<decimal>(type: "numeric(18,2)", nullable: false, defaultValue: 0m)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_stockvoucherdetail", x => x.id);
                });
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "stockvoucherdetail");
            migrationBuilder.DropTable(name: "stockaccountsettings");
        }
    }
}
