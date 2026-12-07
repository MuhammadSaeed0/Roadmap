using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Features every real application needs: four topics at the end of Phase 4 (file uploads, background jobs, caching,
/// email), each gated by a 75% quiz and linked to one browser-checked C# exercise, and stage 5 of Project 2, which
/// counts in the project percent without changing the earlier stages or the change-request thresholds.
/// </summary>
public class RealAppFeaturesContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] NewTopics = ["api-file-uploads", "api-background-jobs", "api-caching", "api-email-sending"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Fact]
    public async Task The_four_topics_end_phase_4_and_add_their_minutes()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == "aspnet-core")
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass, t.EstimatedMinutes }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();

        Assert.Equal(24, slugs.Count);
        Assert.Equal(["api-sorting", .. NewTopics], slugs.TakeLast(5));
        Assert.All(NewTopics, slug => Assert.True(topics.Single(t => t.Slug == slug).RequiresQuizPass, slug));
        Assert.Equal(770 + 50 + 50 + 45 + 45, topics.Sum(t => t.EstimatedMinutes)); // the phase's hours come from this sum

        // The public roadmap shows them at the end of the phase too.
        var catalog = await Json(await factory.CreateClient().GetAsync("/api/catalog"));
        var phase = catalog["phases"]!.AsArray().Single(p => p!["slug"]!.GetValue<string>() == "aspnet-core")!;
        Assert.Equal(slugs, phase["topics"]!.AsArray().Select(t => t!["slug"]!.GetValue<string>()));
        Assert.Equal(960, phase["topics"]!.AsArray().Sum(t => t!["estimatedMinutes"]!.GetValue<int>()));
    }

    [Theory]
    [InlineData("api-file-uploads")]
    [InlineData("api-background-jobs")]
    [InlineData("api-caching")]
    [InlineData("api-email-sending")]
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
            ("api-file-uploads", "api-lab-upload-validator", "UploadValidator.cs"),
            ("api-background-jobs", "api-lab-idempotent-jobs", "JobProcessor.cs"),
            ("api-caching", "api-lab-bounded-cache", "BoundedCache.cs"),
            ("api-email-sending", "api-lab-email-outbox", "EmailOutbox.cs"),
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
            Assert.Equal(3, t.English);
            Assert.InRange(t.Arabic, 1, 2);
            Assert.InRange(t.Interviews, 2, 3);
        });
    }

    [Theory]
    [InlineData("api-file-uploads", "unbounded upload")]
    [InlineData("api-background-jobs", "sync-over-async")]
    [InlineData("api-caching", "unbounded cache")]
    [InlineData("api-email-sending", "secrets in code")]
    public async Task Each_topic_names_the_production_mistake_it_prevents(string slug, string mistake)
    {
        var why = await DbAsync(db => db.Topics.Where(t => t.Slug == slug).Select(t => t.WhyEn).SingleAsync());
        Assert.Contains(mistake, why, StringComparison.OrdinalIgnoreCase);
        var lessons = await DbAsync(db => db.TopicLessons.Where(l => l.Topic.Slug == slug).OrderBy(l => l.Order).Select(l => l.BodyEn).ToListAsync());
        Assert.Contains(mistake, lessons[^1], StringComparison.OrdinalIgnoreCase); // the "Common mistakes" lesson
    }

    [Fact]
    public async Task Project_2_has_a_real_app_features_stage_of_four_tasks_counted_in_the_percent()
    {
        var client = await factory.CreateUserClientAsync();
        var projectId = await DbAsync(db => db.Projects.Where(p => p.Slug == "inventory-api").Select(p => p.Id).SingleAsync());
        var project = await Json(await client.GetAsync($"/api/projects/{projectId}"));

        var milestones = project["milestones"]!.AsArray();
        Assert.Equal(6, milestones.Count); // stage 6 (automated tests) came after this one
        Assert.Equal("المرحلة 4 — الجاهزية للإنتاج", milestones[3]!["titleAr"]!.GetValue<string>());
        var stage = milestones[4]!;
        Assert.Equal("المرحلة 5 — ميزات التطبيق الحقيقية", stage["titleAr"]!.GetValue<string>());
        var tasks = stage["tasks"]!.AsArray();
        Assert.Equal(["p2-t18", "p2-t19", "p2-t20", "p2-t21"], tasks.Select(t => t!["key"]!.GetValue<string>()));
        Assert.All(tasks, t =>
        {
            Assert.Equal("NotStarted", t!["status"]!.GetValue<string>());
            Assert.NotEmpty(t["topics"]!.AsArray());
        });
        Assert.Equal(23, project["summary"]!["totalTasks"]!.GetValue<int>());

        // The change requests keep their thresholds.
        var unlockAt = await DbAsync(db => db.ProjectTasks.Where(t => t.Milestone.Project.Slug == "inventory-api" && t.IsChangeRequest)
            .OrderBy(t => t.Key).Select(t => t.UnlockAtPercent).ToListAsync());
        Assert.Equal([30, 50, 70, 85], unlockAt);

        // One finished task of the new stage moves the percent like any other task: 1 of 23.
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/project-tasks/{tasks[0]!["id"]}/progress", new { status = "Completed" })).StatusCode);
        var after = await Json(await client.GetAsync($"/api/projects/{projectId}"));
        Assert.Equal(Math.Round(100.0 / 23, 1), Math.Round(after["summary"]!["percent"]!.GetValue<double>(), 1));
    }
}
