using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using DevPath.Api.Data;
using DevPath.Api.Data.Seeding;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Ten code-reading drills in the Practice Lab: one realistic file each (60–200 lines, growing across the ten),
/// five questions in a fixed order, and answers with line references that unlock only after a saved attempt.
/// All ten sit on the Phase 12 topic about reading codebases and point back to the topic their file comes from.
/// </summary>
public partial class CodeReadingDrillsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Topic = "pro-reading-codebases";

    /// <summary>The required files, in the required order (and so of growing length).</summary>
    private static readonly (string Key, string Extension, string SourceTopic)[] Drills =
    [
        ("read-loyalty-discount", ".cs", "cs-operators"),
        ("read-swallowed-exceptions", ".cs", "api-error-handling"),
        ("read-ef-report-n-plus-one", ".cs", "ef-n-plus-one"),
        ("read-legacy-invoice-coupling", ".cs", "oop-solid"),
        ("read-reminder-job-race", ".cs", "api-background-jobs"),
        ("read-angular-subscription-leak", ".ts", "ng-rxjs"),
        ("read-angular-wrong-cache", ".ts", "ng-http-client"),
        ("read-ts-type-hole", ".ts", "ts-narrowing"),
        ("read-sql-missing-index", ".sql", "sql-indexing"),
        ("read-test-wrong-reason", ".cs", "test-mocking"),
    ];

    private static string SeedDir => DbSeeder.DefaultSeedDirectory;

    private static List<ExerciseSeed> Seeds() =>
        JsonSerializer.Deserialize<List<ExerciseSeed>>(File.ReadAllText(Path.Combine(SeedDir, "practice", "14-code-reading.json")),
            new JsonSerializerOptions(JsonSerializerDefaults.Web) { Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() } })!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    /// <summary>"line 12", "lines 28-30", "السطر 12", "السطور 28-30" and "lines 12 and 14" style references.</summary>
    [GeneratedRegex(@"(?i)(?:line|lines|السطر|السطور)\s+(\d+)(?:\s*-\s*(\d+))?")]
    private static partial Regex LineReference();

    [Fact]
    public void Ten_drills_with_a_file_of_60_to_200_lines_that_grows_from_one_drill_to_the_next()
    {
        var seeds = Seeds();
        Assert.Equal(Drills.Select(d => d.Key), seeds.Select(s => s.Key));
        var previous = 0;
        foreach (var (key, ext, source) in Drills)
        {
            var seed = seeds.Single(s => s.Key == key);
            Assert.Equal(ExerciseType.CodeReading, seed.Type);
            Assert.Equal(Topic, seed.Topic);
            Assert.Equal(source, seed.Reading!.SourceTopic);
            Assert.EndsWith(ext, seed.Reading.File);

            var path = Path.Combine(SeedDir, "snippets", "practice", key + ext);
            var lines = File.ReadAllText(path).Replace("\r\n", "\n").TrimEnd().Split('\n');
            Assert.InRange(lines.Length, 60, 200);
            Assert.True(lines.Length > previous, $"{key} has {lines.Length} lines, not more than the drill before it ({previous})");
            previous = lines.Length;
        }
        Assert.True(previous >= 180, $"the last drill should come close to 200 lines, it has {previous}");
    }

    [Fact]
    public void Every_drill_asks_the_five_questions_and_every_answer_points_at_real_lines()
    {
        foreach (var seed in Seeds())
        {
            var r = seed.Reading!;
            Assert.Equal(ReadingQuestion.Kinds, r.Questions.Select(q => q.Kind));
            var lineCount = File.ReadAllText(Path.Combine(SeedDir, "snippets", "practice", seed.Key + Path.GetExtension(r.File)))
                .Replace("\r\n", "\n").TrimEnd().Split('\n').Length;
            foreach (var q in r.Questions)
            {
                Assert.NotEmpty(q.Lines);
                Assert.All(q.Lines, l => Assert.InRange(l, 1, lineCount));
                // The answers explain themselves with line references, in both languages, and only to lines that exist.
                foreach (var answer in new[] { q.AnswerEn, q.AnswerAr })
                {
                    var refs = LineReference().Matches(answer).SelectMany(m => m.Groups.Cast<Group>().Skip(1))
                        .Where(g => g.Success).Select(g => int.Parse(g.Value)).ToList();
                    if (q.Kind is "where" or "breaks") Assert.NotEmpty(refs);
                    Assert.All(refs, l => Assert.InRange(l, 1, lineCount));
                }
                Assert.DoesNotContain("{", q.AnswerEn + q.AnswerAr + q.QuestionEn + q.QuestionAr);
            }
            Assert.Equal(["code-reading"], seed.Tags!);
        }
    }

    [Fact]
    public async Task The_phase_12_topic_lists_all_ten_drills_and_each_drill_links_to_the_phase_of_its_file()
    {
        var client = await factory.CreateUserClientAsync();
        var topicId = await DbAsync(db => db.Topics.Where(t => t.Slug == Topic).Select(t => t.Id).SingleAsync());
        var topic = JsonNode.Parse(await client.GetStringAsync($"/api/topics/{topicId}"))!;
        var drillIds = await DbAsync(db => db.PracticeExercises.Where(e => e.Type == ExerciseType.CodeReading).Select(e => e.Id).ToListAsync());
        var listed = topic["exercises"]!.AsArray().Where(e => e!["type"]!.GetValue<string>() == "CodeReading")
            .Select(e => e!["id"]!.GetValue<int>()).ToList();
        Assert.Equal(10, drillIds.Count);
        Assert.Equal(drillIds.Order(), listed.Order());

        foreach (var (key, _, source) in Drills)
        {
            var id = await DbAsync(db => db.PracticeExercises.Where(e => e.Key == key).Select(e => e.Id).SingleAsync());
            var detail = JsonNode.Parse(await client.GetStringAsync($"/api/practice/{id}"))!;
            var reading = detail["reading"]!;
            var expected = await DbAsync(db => db.Topics.Where(t => t.Slug == source).Select(t => new { t.Id, t.PhaseId }).SingleAsync());
            Assert.Equal(expected.Id, reading["source"]!["topicId"]!.GetValue<int>());
            Assert.Equal(expected.PhaseId, reading["source"]!["phaseId"]!.GetValue<int>());
            // A file to read, not an editor workspace.
            Assert.Empty(detail["starterFiles"]!.AsArray());
            Assert.False(string.IsNullOrEmpty(detail["code"]!.GetValue<string>()));
            Assert.Equal(detail["code"]!.GetValue<string>().Split('\n').Length, reading["lineCount"]!.GetValue<int>());
        }
    }

    [Fact]
    public async Task Answers_stay_hidden_until_five_answers_are_saved_and_then_explain_themselves_with_lines()
    {
        var client = await factory.CreateUserClientAsync();
        var id = await DbAsync(db => db.PracticeExercises.Where(e => e.Key == "read-loyalty-discount").Select(e => e.Id).SingleAsync());

        var before = JsonNode.Parse(await client.GetStringAsync($"/api/practice/{id}"))!["reading"]!;
        Assert.False(before["answersUnlocked"]!.GetValue<bool>());
        Assert.Equal(5, before["questions"]!.AsArray().Count);
        Assert.All(before["questions"]!.AsArray(), q =>
        {
            Assert.False(string.IsNullOrEmpty(q!["questionEn"]!.GetValue<string>()));
            Assert.Null(q["answerEn"]);
            Assert.Null(q["lines"]);
        });

        // An incomplete attempt is refused, and so is completing the drill without one.
        var partial = await client.PutAsJsonAsync($"/api/practice/{id}/attempt", new { answer = JsonSerializer.Serialize(new[] { "It computes a price.", "", "", "", "" }) });
        Assert.Equal(HttpStatusCode.BadRequest, partial.StatusCode);
        var plain = await client.PutAsJsonAsync($"/api/practice/{id}/attempt", new { answer = "just some text" });
        Assert.Equal(HttpStatusCode.BadRequest, plain.StatusCode);
        var early = await client.PutAsJsonAsync($"/api/practice/{id}/status", new { status = "Completed" });
        Assert.False(early.IsSuccessStatusCode);
        // The drill has no editor workspace to save.
        var files = await client.PutAsJsonAsync($"/api/practice/{id}/files", new { files = new[] { new { path = "LoyaltyService.cs", content = "x" } } });
        Assert.False(files.IsSuccessStatusCode);

        var mine = new[] { "Applies a tier discount.", "No discount at all.", "Line 41.", "Divide by 100m.", "Gold pays 900." };
        var saved = JsonNode.Parse(await (await client.PutAsJsonAsync($"/api/practice/{id}/attempt",
            new { answer = JsonSerializer.Serialize(mine) })).Content.ReadAsStringAsync())!;
        var reading = saved["reading"]!;
        Assert.True(reading["answersUnlocked"]!.GetValue<bool>());
        Assert.Equal(mine, reading["myAnswers"]!.AsArray().Select(a => a!.GetValue<string>()));
        var where = reading["questions"]!.AsArray().Single(q => q!["kind"]!.GetValue<string>() == "where")!;
        Assert.Contains("Line 41", where["answerEn"]!.GetValue<string>());
        Assert.Contains("السطر 41", where["answerAr"]!.GetValue<string>());
        Assert.Contains(41, where["lines"]!.AsArray().Select(l => l!.GetValue<int>()));
        Assert.Equal("Attempted", saved["summary"]!["status"]!.GetValue<string>());

        var done = JsonNode.Parse(await (await client.PutAsJsonAsync($"/api/practice/{id}/status", new { status = "Completed" })).Content.ReadAsStringAsync())!;
        Assert.Equal("Completed", done["summary"]!["status"]!.GetValue<string>());
    }

    [Fact]
    public async Task Practice_lists_the_drills_as_their_own_type_and_counts_them_from_the_data()
    {
        var client = await factory.CreateUserClientAsync();
        var all = JsonNode.Parse(await client.GetStringAsync("/api/practice"))!;
        var stats = all["stats"]!.AsArray().Single(s => s!["type"]!.GetValue<string>() == "CodeReading")!;
        Assert.Equal(10, stats["total"]!.GetValue<int>());

        var filtered = JsonNode.Parse(await client.GetStringAsync("/api/practice?type=CodeReading"))!;
        Assert.Equal(Drills.Select(d => d.Key).Order(), filtered["exercises"]!.AsArray().Select(e => e!["key"]!.GetValue<string>()).Order());
        var tagged = JsonNode.Parse(await client.GetStringAsync("/api/practice?tag=code-reading"))!;
        Assert.Equal(10, tagged["exercises"]!.AsArray().Count);
    }
}
