using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class AddSalaryVoucherPosting : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "status",
                table: "monthlysalary",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Processed");

            migrationBuilder.AddColumn<int>(
                name: "voucherid",
                table: "monthlysalary",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "voucherdate",
                table: "monthlysalary",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "netpayaccid",
                table: "payrollsettings",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "status",      table: "monthlysalary");
            migrationBuilder.DropColumn(name: "voucherid",   table: "monthlysalary");
            migrationBuilder.DropColumn(name: "voucherdate", table: "monthlysalary");
            migrationBuilder.DropColumn(name: "netpayaccid", table: "payrollsettings");
        }
    }
}
