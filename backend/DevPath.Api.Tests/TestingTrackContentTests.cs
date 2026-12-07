using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using DevPath.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Phase 10's testing track: TDD, API tests with WebApplicationFactory and a real database, and Playwright end-to-end
/// tests, right after integration testing. Each is gated by a 75% quiz and has an exercise, and projects 2 and 3 gain
/// a testing stage. The eight testing topics that were already there keep their slugs.
/// </summary>
public class TestingTrackContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] NewTopics = ["test-tdd", "test-webapplicationfactory", "test-playwright-e2e"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Fact]
    public async Task The_three_topics_follow_integration_testing_and_add_their_minutes()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == "testing")
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass, t.EstimatedMinutes }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();

        Assert.Equal(["test-api", "test-integration", .. NewTopics, "test-angular-components", "test-angular-services", "test-mocking", "test-strategy"], slugs);
        Assert.Equal(NewTopics, topics.Where(t => t.RequiresQuizPass).Select(t => t.Slug));
        Assert.Equal(235 + 45 + 50 + 50, topics.Sum(t => t.EstimatedMinutes)); // the phase's hours come from this sum

        // The existing testing topics keep their slugs (and so their URLs and progress).
        var existing = await DbAsync(db => db.Topics.Where(t => t.Skill == Models.SkillArea.Testing && !NewTopics.Contains(t.Slug) && !t.IsDraft).Select(t => t.Slug).ToListAsync());
        Assert.Superset(new HashSet<string> { "test-unit-csharp", "test-business-logic", "test-api", "test-integration", "test-angular-components", "test-angular-services", "test-mocking", "test-strategy" }, existing.ToHashSet());

        var catalog = await Json(await factory.CreateClient().GetAsync("/api/catalog"));
        var shown = catalog["phases"]!.AsArray().Single(p => p!["slug"]!.GetValue<string>() == "testing")!["topics"]!.AsArray();
        Assert.Equal(slugs, shown.Select(t => t!["slug"]!.GetValue<string>()));
    }

    [Theory]
    [InlineData("test-tdd")]
    [InlineData("test-webapplicationfactory")]
    [InlineData("test-playwright-e2e")]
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
        Assert.False(low["passed"]!.GetValue<bool>());
        var refused = await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"));
        Assert.Equal("quiz_required", (await Json(refused))["code"]!.GetValue<string>());

        var pass = await Json(await client.PostAsJsonAsync($"/api/topics/{topic}/quiz", new { level = 1, answers = Answers(ids.Count - 1) }));
        Assert.True(pass["passed"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"))).StatusCode);
    }

    [Theory]
    [InlineData("test-tdd", "test-lab-tdd-shipping", "Challenge")]
    [InlineData("test-webapplicationfactory", "test-lab-webapplicationfactory", "Practical")]
    [InlineData("test-playwright-e2e", "test-lab-playwright-e2e", "Practical")]
    public async Task Each_topic_has_its_exercise_in_practice(string slug, string key, string type)
    {
        var client = await factory.CreateUserClientAsync();
        var topicId = await DbAsync(db => db.Topics.Where(t => t.Slug == slug).Select(t => t.Id).SingleAsync());
        var forTopic = (await Json(await client.GetAsync($"/api/practice?topicId={topicId}")))["exercises"]!.AsArray();
        var exercise = forTopic.Single(e => e!["key"]!.GetValue<string>() == key)!;
        Assert.Equal(type, exercise["type"]!.GetValue<string>());
        if (type == "Challenge")
        {
            Assert.Equal("CSharp", exercise["runner"]!.GetValue<string>());
            var detail = await Json(await client.GetAsync($"/api/practice/{exercise["id"]}"));
            Assert.Contains("ShippingCalculator.cs", detail.ToJsonString());
        }
    }

    [Fact]
    public async Task The_new_topics_ship_lessons_with_real_outputs_videos_interviews_and_a_code_sample()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => NewTopics.Contains(t.Slug))
            .Select(t => new
            {
                t.Slug, t.CodeSample,
                Lessons = db.TopicLessons.Where(l => l.TopicId == t.Id).OrderBy(l => l.Order).Select(l => new { l.BodyEn, l.Output }).ToList(),
                English = db.CuratedVideos.Count(v => v.TopicId == t.Id && v.Language == Models.VideoLanguage.English),
                Arabic = db.CuratedVideos.Count(v => v.TopicId == t.Id && v.Language == Models.VideoLanguage.Arabic),
                Interviews = db.InterviewQuestions.Count(q => q.TopicId == t.Id),
            }).ToListAsync());

        Assert.Equal(3, topics.Count);
        Assert.All(topics, t =>
        {
            Assert.False(string.IsNullOrWhiteSpace(t.CodeSample), t.Slug);
            Assert.Equal(6, t.Lessons.Count);
            Assert.InRange(t.English, 2, 3);
            Assert.InRange(t.Arabic, 0, 2); // only videos whose links were checked; none found yet for TDD and WebApplicationFactory
            Assert.Equal(3, t.Interviews);
        });

        // TDD shows each red step with the failing output, then the green run.
        var tdd = topics.Single(t => t.Slug == "test-tdd").Lessons;
        Assert.Contains("Expected: 250", tdd[1].Output);
        Assert.Contains("Expected: 1080", tdd[2].Output);
        Assert.Contains("No exception was thrown", tdd[3].Output);
        Assert.Contains("Passed:     5", tdd[4].Output);

        // Playwright shows how a broken selector fails: fast, and naming the locator.
        var e2e = topics.Single(t => t.Slug == "test-playwright-e2e").Lessons;
        Assert.Contains(e2e, l => l.Output is { } o && o.Contains("Timeout 5000ms exceeded") && o.Contains("getByLabel('Customer name')"));
    }

    [Theory]
    [InlineData("test-tdd", "exactly")]
    [InlineData("test-webapplicationfactory", "in-memory provider")]
    [InlineData("test-playwright-e2e", "renamed field")]
    public async Task Each_topic_names_the_production_mistake_it_prevents(string slug, string mistake)
    {
        var why = await DbAsync(db => db.Topics.Where(t => t.Slug == slug).Select(t => t.WhyEn).SingleAsync());
        Assert.Contains(mistake, why, StringComparison.OrdinalIgnoreCase);
        var lessons = await DbAsync(db => db.TopicLessons.Where(l => l.Topic.Slug == slug).OrderBy(l => l.Order).Select(l => l.BodyEn).ToListAsync());
        Assert.Contains(mistake, lessons[^1], StringComparison.OrdinalIgnoreCase); // the "Common mistakes" lesson
    }

    [Theory]
    [InlineData("inventory-api", "المرحلة 6 — الاختبارات الأوتوماتيك", new[] { "p2-t22", "p2-t23" }, 23)]
    [InlineData("project-dashboard", "المرحلة 7 — الاختبارات الأوتوماتيك", new[] { "p3-t23", "p3-t24" }, 24)]
    public async Task Projects_2_and_3_end_with_a_testing_stage_counted_in_the_percent(string project, string title, string[] keys, int total)
    {
        var client = await factory.CreateUserClientAsync();
        var projectId = await DbAsync(db => db.Projects.Where(p => p.Slug == project).Select(p => p.Id).SingleAsync());
        var body = await Json(await client.GetAsync($"/api/projects/{projectId}"));

        var stage = body["milestones"]!.AsArray()[^1]!;
        Assert.Equal(title, stage["titleAr"]!.GetValue<string>());
        var tasks = stage["tasks"]!.AsArray();
        Assert.Equal(keys, tasks.Select(t => t!["key"]!.GetValue<string>()));
        // One API integration test task and one Playwright task in each project.
        var topics = tasks.SelectMany(t => t!["topics"]!.AsArray().Select(x => x!["slug"]!.GetValue<string>())).ToList();
        Assert.Contains("test-playwright-e2e", topics);
        Assert.Equal(total, body["summary"]!["totalTasks"]!.GetValue<int>());

        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/project-tasks/{tasks[0]!["id"]}/progress", new { status = "Completed" })).StatusCode);
        var after = await Json(await client.GetAsync($"/api/projects/{projectId}"));
        Assert.Equal(Math.Round(100.0 / total, 1), Math.Round(after["summary"]!["percent"]!.GetValue<double>(), 1));
    }

    [Theory]
    [InlineData("test-driven development", "test-tdd")]
    [InlineData("red-green-refactor", "test-tdd")]
    [InlineData("WebApplicationFactory", "test-webapplicationfactory")]
    [InlineData("Testcontainers", "test-webapplicationfactory")]
    [InlineData("Playwright", "test-playwright-e2e")]
    [InlineData("locator", "test-playwright-e2e")]
    public void Glossary_terms_link_to_their_topic(string term, string slug)
    {
        var entry = GlossaryService.LoadSeed().Single(t => t.Term == term);
        Assert.Equal(slug, entry.TopicSlug);
    }
}
