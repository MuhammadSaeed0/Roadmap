using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevPath.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCodeReadingDrills : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ReadingFileName",
                table: "PracticeExercises",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReadingQuestions",
                table: "PracticeExercises",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReadingSourceTopicId",
                table: "PracticeExercises",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PracticeExercises_ReadingSourceTopicId",
                table: "PracticeExercises",
                column: "ReadingSourceTopicId");

            migrationBuilder.AddForeignKey(
                name: "FK_PracticeExercises_Topics_ReadingSourceTopicId",
                table: "PracticeExercises",
                column: "ReadingSourceTopicId",
                principalTable: "Topics",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PracticeExercises_Topics_ReadingSourceTopicId",
                table: "PracticeExercises");

            migrationBuilder.DropIndex(
                name: "IX_PracticeExercises_ReadingSourceTopicId",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ReadingFileName",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ReadingQuestions",
                table: "PracticeExercises");

            migrationBuilder.DropColumn(
                name: "ReadingSourceTopicId",
                table: "PracticeExercises");
        }
    }
}
