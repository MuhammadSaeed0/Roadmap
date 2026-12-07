using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The Arabic UI track: three topics at the end of Phase 8 (Angular), each gated by a 75% quiz and linked to one
/// browser-checked TypeScript exercise, and stage 6 of Project 3, which counts in the project percent.
/// </summary>
public class ArabicUiContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] NewTopics = ["ng-rtl-layout", "ng-transloco-i18n", "ng-arabic-typography-numbers"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Fact]
    public async Task The_three_topics_end_phase_8_and_add_their_minutes()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == "angular")
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass, t.EstimatedMinutes }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();

        Assert.Equal(20, slugs.Count);
        Assert.Equal(["ng-app-organization", .. NewTopics], slugs.TakeLast(4));
        Assert.Equal(NewTopics, topics.Where(t => t.RequiresQuizPass).Select(t => t.Slug));
        Assert.Equal(700 + 45 + 50 + 40, topics.Sum(t => t.EstimatedMinutes)); // the phase's hours come from this sum

        // The public roadmap shows them at the end of the phase too.
        var catalog = await Json(await factory.CreateClient().GetAsync("/api/catalog"));
        var phase = catalog["phases"]!.AsArray().Single(p => p!["slug"]!.GetValue<string>() == "angular")!;
        Assert.Equal(slugs, phase["topics"]!.AsArray().Select(t => t!["slug"]!.GetValue<string>()));
        Assert.Equal(835, phase["topics"]!.AsArray().Sum(t => t!["estimatedMinutes"]!.GetValue<int>()));
    }

    [Theory]
    [InlineData("ng-rtl-layout")]
    [InlineData("ng-transloco-i18n")]
    [InlineData("ng-arabic-typography-numbers")]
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
    public async Task Each_topic_has_a_browser_checked_typescript_exercise()
    {
        var client = await factory.CreateUserClientAsync();
        var topicIds = await DbAsync(db => db.Topics.Where(t => NewTopics.Contains(t.Slug)).ToDictionaryAsync(t => t.Slug, t => t.Id));

        foreach (var (slug, key, file) in new[]
        {
            ("ng-rtl-layout", "ng-lab-logical-css", "main.ts"),
            ("ng-transloco-i18n", "ng-lab-translation-keys", "main.ts"),
            ("ng-arabic-typography-numbers", "ng-lab-arabic-counts", "main.ts"),
        })
        {
            var forTopic = (await Json(await client.GetAsync($"/api/practice?topicId={topicIds[slug]}")))["exercises"]!.AsArray();
            var exercise = forTopic.Single(e => e!["key"]!.GetValue<string>() == key)!;
            Assert.Equal("TypeScript", exercise["runner"]!.GetValue<string>());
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

        Assert.Equal(3, topics.Count);
        Assert.All(topics, t =>
        {
            Assert.False(string.IsNullOrWhiteSpace(t.CodeSample), t.Slug);
            Assert.InRange(t.Lessons, 6, 7);
            Assert.InRange(t.English, 3, 4);
            Assert.InRange(t.Arabic, 0, 2);
            Assert.InRange(t.Interviews, 2, 3);
        });
    }

    [Fact]
    public async Task Project_3_has_an_arabic_ui_stage_of_four_tasks_counted_in_the_percent()
    {
        var client = await factory.CreateUserClientAsync();
        var projectId = await DbAsync(db => db.Projects.Where(p => p.Slug == "project-dashboard").Select(p => p.Id).SingleAsync());
        var project = await Json(await client.GetAsync($"/api/projects/{projectId}"));

        var milestones = project["milestones"]!.AsArray();
        Assert.Equal(7, milestones.Count); // stage 7 (automated tests) came after this one
        Assert.Equal("المرحلة 5 — تسجيل الدخول والصلاحيات", milestones[4]!["titleAr"]!.GetValue<string>());
        var stage = milestones[5]!;
        Assert.Equal("المرحلة 6 — الواجهة العربية", stage["titleAr"]!.GetValue<string>());
        var tasks = stage["tasks"]!.AsArray();
        Assert.Equal(["p3-t19", "p3-t20", "p3-t21", "p3-t22"], tasks.Select(t => t!["key"]!.GetValue<string>()));
        Assert.All(tasks, t =>
        {
            Assert.Equal("NotStarted", t!["status"]!.GetValue<string>());
            Assert.NotEmpty(t["topics"]!.AsArray());
        });
        Assert.Equal(24, project["summary"]!["totalTasks"]!.GetValue<int>());

        // One finished task of the new stage moves the percent like any other task: 1 of 24.
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/project-tasks/{tasks[0]!["id"]}/progress", new { status = "Completed" })).StatusCode);
        var after = await Json(await client.GetAsync($"/api/projects/{projectId}"));
        Assert.Equal(Math.Round(100.0 / 24, 1), Math.Round(after["summary"]!["percent"]!.GetValue<double>(), 1));
    }
}
