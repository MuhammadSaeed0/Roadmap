using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevPath.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddExerciseDrillFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ComplexityAr",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ComplexityEn",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ConstraintsAr",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ConstraintsEn",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Examples",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "SpokenAnswerAr",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "SpokenAnswerEn",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Tags",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ComplexityAr",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ComplexityEn",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ConstraintsAr",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ConstraintsEn",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "Examples",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "SpokenAnswerAr",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "SpokenAnswerEn",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "Tags",
                table: "PracticeExercises");
        }
    }
}
