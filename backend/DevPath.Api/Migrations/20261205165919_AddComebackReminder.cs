using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevPath.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddComebackReminder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ComebackReminder",
                table: "LearningPreferences",
                type: "bit",
                nullable: false,
                defaultValue: true);   // on for every existing account; each email can turn it off

            migrationBuilder.AddColumn<DateTime>(
                name: "LastComebackSentAt",
                table: "LearningPreferences",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ComebackReminder",
                table: "LearningPreferences");

            migrationBuilder.DropColumn(
                name: "LastComebackSentAt",
                table: "LearningPreferences");
        }
    }
}
