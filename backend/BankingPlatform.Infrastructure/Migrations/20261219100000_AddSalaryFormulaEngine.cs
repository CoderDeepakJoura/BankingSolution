using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class AddSalaryFormulaEngine : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ── payrollptslab table ──────────────────────────────────────────
            migrationBuilder.CreateTable(
                name: "payrollptslab",
                columns: table => new
                {
                    id = table.Column<int>(nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    branchid = table.Column<int>(nullable: false),
                    fromamt  = table.Column<decimal>(type: "numeric(14,2)", nullable: false, defaultValue: 0m),
                    toamt    = table.Column<decimal>(type: "numeric(14,2)", nullable: false, defaultValue: 0m),
                    ptamt    = table.Column<decimal>(type: "numeric(14,2)", nullable: false, defaultValue: 0m),
                    seqno    = table.Column<int>(nullable: false, defaultValue: 1),
                },
                constraints: table => { table.PrimaryKey("pk_payrollptslab", x => x.id); });

            // ── salarycomponent — formula fields ─────────────────────────────
            migrationBuilder.AddColumn<string>(
                name: "formulatype", table: "salarycomponent",
                maxLength: 30, nullable: false, defaultValue: "FIXED");

            migrationBuilder.AddColumn<int>(
                name: "formulabasecompid", table: "salarycomponent",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "formulaperc", table: "salarycomponent",
                type: "numeric(8,4)", nullable: false, defaultValue: 0m);

            migrationBuilder.AddColumn<short>(
                name: "isemployercontribution", table: "salarycomponent",
                nullable: false, defaultValue: (short)0);

            // ── monthlysalarycompdetail — employer contribution flag ──────────
            migrationBuilder.AddColumn<short>(
                name: "isemployercontribution", table: "monthlysalarycompdetail",
                nullable: false, defaultValue: (short)0);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "payrollptslab");
            migrationBuilder.DropColumn(name: "formulatype",             table: "salarycomponent");
            migrationBuilder.DropColumn(name: "formulabasecompid",       table: "salarycomponent");
            migrationBuilder.DropColumn(name: "formulaperc",             table: "salarycomponent");
            migrationBuilder.DropColumn(name: "isemployercontribution",  table: "salarycomponent");
            migrationBuilder.DropColumn(name: "isemployercontribution",  table: "monthlysalarycompdetail");
        }
    }
}
