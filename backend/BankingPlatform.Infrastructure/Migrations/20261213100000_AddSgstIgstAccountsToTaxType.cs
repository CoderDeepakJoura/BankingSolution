using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class AddSgstIgstAccountsToTaxType : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "sgstinaccid",
                table: "taxtype",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "sgstoutaccid",
                table: "taxtype",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "igstinaccid",
                table: "taxtype",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "igstoutaccid",
                table: "taxtype",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "taxmode",
                table: "salebill",
                type: "varchar(20)",
                nullable: true,
                defaultValue: "CGST+SGST");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "sgstinaccid", table: "taxtype");
            migrationBuilder.DropColumn(name: "sgstoutaccid", table: "taxtype");
            migrationBuilder.DropColumn(name: "igstinaccid", table: "taxtype");
            migrationBuilder.DropColumn(name: "igstoutaccid", table: "taxtype");
            migrationBuilder.DropColumn(name: "taxmode", table: "salebill");
        }
    }
}
