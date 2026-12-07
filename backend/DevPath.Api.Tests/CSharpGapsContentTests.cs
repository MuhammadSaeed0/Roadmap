using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using DevPath.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Four C# topics the roadmap was missing: enums and flags and reading and writing files in Phase 1, dates and time
/// zones and JSON in Phase 3. Each sits at its place in the learning order, is gated by a 75% quiz, has a
/// browser-checked exercise, and owns its glossary terms; the phases' hours come from the topics' minutes.
/// </summary>
public class CSharpGapsContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] NewTopics = ["cs-enums", "cs-file-io", "cs-dates-times", "cs-json"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Theory]
    [InlineData("csharp-fundamentals", "cs-collections", "cs-enums", "cs-exceptions", 465)]
    [InlineData("csharp-fundamentals", "cs-exceptions", "cs-file-io", "cs-generics", 465)]
    [InlineData("modern-csharp", "cs-value-reference-types", "cs-dates-times", "cs-modern-features", 495)]
    [InlineData("modern-csharp", "cs-modern-features", "cs-json", null, 495)]
    public async Task Each_topic_sits_at_its_place_and_its_phase_adds_its_minutes(string phase, string before, string slug, string? after, int phaseMinutes)
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == phase)
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass, t.EstimatedMinutes }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();

        var at = slugs.IndexOf(slug);
        Assert.Equal(before, slugs[at - 1]);
        Assert.Equal(after, at + 1 < slugs.Count ? slugs[at + 1] : null);
        Assert.True(topics[at].RequiresQuizPass);
        Assert.Equal(phaseMinutes, topics.Sum(t => t.EstimatedMinutes)); // the phase's hours come from this sum

        // The public roadmap shows the same order and the same total.
        var catalog = await Json(await factory.CreateClient().GetAsync("/api/catalog"));
        var shown = catalog["phases"]!.AsArray().Single(p => p!["slug"]!.GetValue<string>() == phase)!["topics"]!.AsArray();
        Assert.Equal(slugs, shown.Select(t => t!["slug"]!.GetValue<string>()));
        Assert.Equal(phaseMinutes, shown.Sum(t => t!["estimatedMinutes"]!.GetValue<int>()));
    }

    [Theory]
    [InlineData("cs-enums")]
    [InlineData("cs-file-io")]
    [InlineData("cs-dates-times")]
    [InlineData("cs-json")]
    public async Task A_new_topic_cannot_be_completed_below_75_percent(string slug)
    {
        var client = await factory.CreateUserClientAsync();
        var topic = await DbAsync(db => db.Topics.Where(t => t.Slug == slug).Select(t => t.Id).SingleAsync());
        var answers = await DbAsync(db => db.QuizQuestions.Where(q => q.TopicId == topic).ToDictionaryAsync(q => q.Id, q => q.AnswerIndex));
        Assert.Equal(8, answers.Count);

        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"))).StatusCode);
        var quiz = await Json(await client.GetAsync($"/api/topics/{topic}/quiz?level=1"));
        var ids = quiz["questions"]!.AsArray().Select(q => q!["id"]!.GetValue<int>()).ToList();
        object Answers(int right) => ids.Select((id, i) => new { questionId = id, choice = i < right ? answers[id] : (answers[id] + 1) % 4 });

        var low = await Json(await client.PostAsJsonAsync($"/api/topics/{topic}/quiz", new { level = 1, answers = Answers(ids.Count - 2) }));
        Assert.False(low["passed"]!.GetValue<bool>()); // 3 of 5 = 60%
        var refused = await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"));
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("quiz_required", (await Json(refused))["code"]!.GetValue<string>());

        var pass = await Json(await client.PostAsJsonAsync($"/api/topics/{topic}/quiz", new { level = 1, answers = Answers(ids.Count - 1) }));
        Assert.True(pass["passed"]!.GetValue<bool>()); // 4 of 5 = 80%
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"))).StatusCode);
    }

    [Fact]
    public async Task Each_topic_has_a_browser_checked_csharp_exercise()
    {
        var client = await factory.CreateUserClientAsync();
        var topicIds = await DbAsync(db => db.Topics.Where(t => NewTopics.Contains(t.Slug)).ToDictionaryAsync(t => t.Slug, t => t.Id));

        foreach (var (slug, key, file) in new[]
        {
            ("cs-enums", "cs-lab-enum-parsing", "EnumTools.cs"),
            ("cs-file-io", "cs-lab-safe-file-writer", "SafeFile.cs"),
            ("cs-dates-times", "cs-lab-cairo-schedule", "Schedule.cs"),
            ("cs-json", "cs-lab-json-dto", "OrderJson.cs"),
        })
        {
            var forTopic = (await Json(await client.GetAsync($"/api/practice?topicId={topicIds[slug]}")))["exercises"]!.AsArray();
            var exercise = forTopic.Single(e => e!["key"]!.GetValue<string>() == key)!;
            Assert.Equal("CSharp", exercise["runner"]!.GetValue<string>());
            var detail = await Json(await client.GetAsync($"/api/practice/{exercise["id"]}"));
            Assert.Contains(file, detail.ToJsonString());
        }
    }

    [Fact]
    public async Task The_new_topics_ship_lessons_videos_interviews_and_a_code_sample()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => NewTopics.Contains(t.Slug))
            .Select(t => new
            {
                t.Slug, t.CodeSample,
                Lessons = db.TopicLessons.Count(l => l.TopicId == t.Id),
                English = db.CuratedVideos.Count(v => v.TopicId == t.Id && v.Language == Models.VideoLanguage.English),
                Arabic = db.CuratedVideos.Count(v => v.TopicId == t.Id && v.Language == Models.VideoLanguage.Arabic),
                Interviews = db.InterviewQuestions.Count(q => q.TopicId == t.Id),
            }).ToListAsync());

        Assert.Equal(4, topics.Count);
        Assert.All(topics, t =>
        {
            Assert.False(string.IsNullOrWhiteSpace(t.CodeSample), t.Slug);
            Assert.Equal(6, t.Lessons);
            Assert.InRange(t.English, 2, 3);
            Assert.InRange(t.Arabic, 0, 2); // only videos whose links were checked; none found yet for dates and JSON
            Assert.Equal(2, t.Interviews);
        });
    }

    [Theory]
    [InlineData("cs-enums", "renumbering")]
    [InlineData("cs-file-io", "half-written file")]
    [InlineData("cs-dates-times", "fixed offset")]
    [InlineData("cs-json", "case mismatch")]
    public async Task Each_topic_names_the_production_mistake_it_prevents(string slug, string mistake)
    {
        var why = await DbAsync(db => db.Topics.Where(t => t.Slug == slug).Select(t => t.WhyEn).SingleAsync());
        Assert.Contains(mistake, why, StringComparison.OrdinalIgnoreCase);
        var lessons = await DbAsync(db => db.TopicLessons.Where(l => l.Topic.Slug == slug).OrderBy(l => l.Order).Select(l => l.BodyEn).ToListAsync());
        Assert.Contains(mistake.Split(' ')[0], lessons[^1], StringComparison.OrdinalIgnoreCase); // the "Common mistakes" lesson
    }

    [Theory]
    [InlineData("DateTimeOffset", "cs-dates-times")]
    [InlineData("TimeZoneInfo", "cs-dates-times")]
    [InlineData("daylight saving time", "cs-dates-times")]
    [InlineData("enum flags", "cs-enums")]
    [InlineData("source generation", "cs-json")]
    public void Glossary_terms_link_to_their_topic(string term, string slug)
    {
        var entry = GlossaryService.LoadSeed().Single(t => t.Term == term);
        Assert.Equal(slug, entry.TopicSlug);
    }
}
