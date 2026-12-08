using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSaleBillEnhancements : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Add new columns to salebill
            migrationBuilder.AddColumn<string>(
                name: "saletype",
                table: "salebill",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "FullCash");

            migrationBuilder.AddColumn<decimal>(
                name: "cashpaid",
                table: "salebill",
                type: "numeric(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "adjamount",
                table: "salebill",
                type: "numeric(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "netbillamount",
                table: "salebill",
                type: "numeric(18,2)",
                nullable: false,
                defaultValue: 0m);

            // Create salebilladjustment table
            migrationBuilder.CreateTable(
                name: "salebilladjustment",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    branchid = table.Column<int>(type: "integer", nullable: false),
                    billid = table.Column<int>(type: "integer", nullable: false),
                    adjtype = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false, defaultValue: "Freight"),
                    accid = table.Column<int>(type: "integer", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", nullable: false),
                    isadd = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_salebilladjustment", x => x.id);
                    table.ForeignKey(
                        name: "fk_salebilladjustment_salebill",
                        column: x => x.billid,
                        principalTable: "salebill",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "salebilladjustment");
            migrationBuilder.DropColumn(name: "saletype", table: "salebill");
            migrationBuilder.DropColumn(name: "cashpaid", table: "salebill");
            migrationBuilder.DropColumn(name: "adjamount", table: "salebill");
            migrationBuilder.DropColumn(name: "netbillamount", table: "salebill");
        }
    }
}
