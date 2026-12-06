using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevPath.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLiveLinksAndShowcase : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "RepositoryUrl",
                table: "ProjectRepositories",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(500)",
                oldMaxLength: 500);

            migrationBuilder.AddColumn<DateTime>(
                name: "LiveCheckedAt",
                table: "ProjectRepositories",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LiveStatus",
                table: "ProjectRepositories",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "Unknown");

            migrationBuilder.AddColumn<string>(
                name: "LiveUrl",
                table: "ProjectRepositories",
                type: "nvarchar(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowInShowcase",
                table: "ProjectRepositories",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_ProjectRepositories_ShowInShowcase",
                table: "ProjectRepositories",
                column: "ShowInShowcase");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ProjectRepositories_ShowInShowcase",
                table: "ProjectRepositories");

            migrationBuilder.DropColumn(
                name: "LiveCheckedAt",
                table: "ProjectRepositories");

            migrationBuilder.DropColumn(
                name: "LiveStatus",
                table: "ProjectRepositories");

            migrationBuilder.DropColumn(
                name: "LiveUrl",
                table: "ProjectRepositories");

            migrationBuilder.DropColumn(
                name: "ShowInShowcase",
                table: "ProjectRepositories");

            migrationBuilder.AlterColumn<string>(
                name: "RepositoryUrl",
                table: "ProjectRepositories",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(500)",
                oldMaxLength: 500,
                oldNullable: true);
        }
    }
}
