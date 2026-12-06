using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevPath.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddInterviewExperiences : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "InterviewExperiences",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Country = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    CompanySize = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    RoleType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    RoleTitle = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Stages = table.Column<string>(type: "nvarchar(max)", maxLength: 8000, nullable: false),
                    Questions = table.Column<string>(type: "nvarchar(max)", maxLength: 16000, nullable: false),
                    TakeHome = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    Outcome = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    InterviewedAt = table.Column<DateOnly>(type: "date", nullable: false),
                    PublishConsent = table.Column<bool>(type: "bit", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    ReviewReason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ReviewedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InterviewExperiences", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ExperienceQuestionMatches",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ExperienceId = table.Column<int>(type: "int", nullable: false),
                    QuestionIndex = table.Column<int>(type: "int", nullable: false),
                    InterviewQuestionId = table.Column<int>(type: "int", nullable: false),
                    Score = table.Column<double>(type: "float", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExperienceQuestionMatches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ExperienceQuestionMatches_InterviewExperiences_ExperienceId",
                        column: x => x.ExperienceId,
                        principalTable: "InterviewExperiences",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ExperienceQuestionMatches_InterviewQuestions_InterviewQuestionId",
                        column: x => x.InterviewQuestionId,
                        principalTable: "InterviewQuestions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ExperienceQuestionMatches_ExperienceId_QuestionIndex_InterviewQuestionId",
                table: "ExperienceQuestionMatches",
                columns: new[] { "ExperienceId", "QuestionIndex", "InterviewQuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ExperienceQuestionMatches_InterviewQuestionId_Status",
                table: "ExperienceQuestionMatches",
                columns: new[] { "InterviewQuestionId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_InterviewExperiences_Status_InterviewedAt",
                table: "InterviewExperiences",
                columns: new[] { "Status", "InterviewedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ExperienceQuestionMatches");

            migrationBuilder.DropTable(
                name: "InterviewExperiences");
        }
    }
}
