using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BankingPlatform.Infrastructure.Migrations
{
    public partial class RenameItemMasterTaxGroupIdToTaxTypeId : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "taxgroupid",
                table: "itemmaster",
                newName: "taxtypeid");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "taxtypeid",
                table: "itemmaster",
                newName: "taxgroupid");
        }
    }
}
