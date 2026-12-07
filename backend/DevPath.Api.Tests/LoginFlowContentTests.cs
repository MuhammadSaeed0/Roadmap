using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The login-flow topics in the integration phase (quiz gate at 75%) and stage 5 of Project 3, whose change
/// requests stay open once a learner has started them, even though the new tasks lower the project percent.
/// </summary>
public class LoginFlowContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] LoginTopics = ["fs-login-logout", "fs-interceptors-guards", "fs-refresh-tokens"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Fact]
    public async Task The_login_topics_follow_the_auth_flow_topic_and_need_a_passed_quiz()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == "full-stack-integration")
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();
        var at = slugs.IndexOf("fs-auth-flow");
        Assert.Equal([.. LoginTopics, "fs-concurrent-updates"], slugs.Skip(at + 1).Take(4));
        Assert.Equal(15, slugs.Count);
        Assert.Equal(LoginTopics, topics.Where(t => t.RequiresQuizPass).Select(t => t.Slug));
    }

    [Fact]
    public async Task A_login_topic_cannot_be_completed_below_75_percent_but_older_topics_can()
    {
        var client = await factory.CreateUserClientAsync();
        var ids = await DbAsync(db => db.Topics.Where(t => t.Slug == "fs-login-logout" || t.Slug == "fs-auth-flow")
            .ToDictionaryAsync(t => t.Slug, t => t.Id));
        var topic = ids["fs-login-logout"];
        var answers = await DbAsync(db => db.QuizQuestions.ToDictionaryAsync(q => q.Id, q => q.AnswerIndex));

        // No quiz yet: completing is refused, starting and skipping are not.
        var refused = await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"));
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("quiz_required", (await Json(refused))["code"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("InProgress"))).StatusCode);
        var detail = await Json(await client.GetAsync($"/api/topics/{topic}"));
        Assert.True(detail["requiresQuizPass"]!.GetValue<bool>());
        Assert.False(detail["quizPassed"]!.GetValue<bool>());

        // 3 of 5 right is 60%: still refused.
        var quiz = await Json(await client.GetAsync($"/api/topics/{topic}/quiz?level=1"));
        var questionIds = quiz["questions"]!.AsArray().Select(q => q!["id"]!.GetValue<int>()).ToList();
        Assert.Equal(5, questionIds.Count);
        var threeRight = questionIds.Select((id, i) => new { questionId = id, choice = i < 3 ? answers[id] : (answers[id] + 1) % 4 });
        var low = await Json(await client.PostAsJsonAsync($"/api/topics/{topic}/quiz", new { level = 1, answers = threeRight }));
        Assert.False(low["passed"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"))).StatusCode);

        // 4 of 5 is 80%: the topic can be completed.
        var fourRight = questionIds.Select((id, i) => new { questionId = id, choice = i < 4 ? answers[id] : (answers[id] + 1) % 4 });
        var pass = await Json(await client.PostAsJsonAsync($"/api/topics/{topic}/quiz", new { level = 1, answers = fourRight }));
        Assert.True(pass["passed"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/topics/{topic}/progress", Progress("Completed"))).StatusCode);
        Assert.True((await Json(await client.GetAsync($"/api/topics/{topic}")))["quizPassed"]!.GetValue<bool>());

        // Topics without the gate keep working as before.
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/topics/{ids["fs-auth-flow"]}/progress", Progress("Completed"))).StatusCode);
    }

    [Fact]
    public async Task Project_3_has_a_login_stage_of_four_tasks_that_starts_at_zero()
    {
        var client = await factory.CreateUserClientAsync();
        var projectId = await DbAsync(db => db.Projects.Where(p => p.Slug == "project-dashboard").Select(p => p.Id).SingleAsync());
        var project = await Json(await client.GetAsync($"/api/projects/{projectId}"));

        var milestones = project["milestones"]!.AsArray();
        Assert.Equal(7, milestones.Count); // stages 6 (Arabic UI) and 7 (automated tests) came after this one
        var stage = milestones[4]!;
        Assert.Equal("المرحلة 5 — تسجيل الدخول والصلاحيات", stage["titleAr"]!.GetValue<string>());
        var tasks = stage["tasks"]!.AsArray();
        Assert.Equal(["p3-t15", "p3-t16", "p3-t17", "p3-t18"], tasks.Select(t => t!["key"]!.GetValue<string>()));
        Assert.All(tasks, t =>
        {
            Assert.InRange(t!["estimatedMinutes"]!.GetValue<int>(), 30, 45);
            Assert.Equal("NotStarted", t["status"]!.GetValue<string>());
            Assert.NotEmpty(t["topics"]!.AsArray());
        });
        Assert.Equal(0, stage["completedTasks"]!.GetValue<int>());
        Assert.Equal(24, project["summary"]!["totalTasks"]!.GetValue<int>());
    }

    [Fact]
    public async Task An_opened_change_request_stays_open_when_new_tasks_lower_the_percent()
    {
        var client = await factory.CreateUserClientAsync();
        var projectId = await DbAsync(db => db.Projects.Where(p => p.Slug == "project-dashboard").Select(p => p.Id).SingleAsync());
        async Task<JsonNode> Project() => await Json(await client.GetAsync($"/api/projects/{projectId}"));
        async Task<HttpResponseMessage> Set(JsonNode task, string status) =>
            await client.PutAsJsonAsync($"/api/project-tasks/{task["id"]}/progress", new { status });
        static JsonNode Cr(JsonNode project, string key) =>
            project["changeRequests"]!.AsArray().Single(t => t!["key"]!.GetValue<string>() == key)!;

        // 10 of 24 core tasks: 41.7%, so the 40% change request opens and the learner starts it.
        var core = (await Project())["milestones"]!.AsArray().SelectMany(m => m!["tasks"]!.AsArray()).Select(t => t!).ToList();
        foreach (var task in core.Take(10)) Assert.Equal(HttpStatusCode.OK, (await Set(task, "Completed")).StatusCode);
        var project = await Project();
        Assert.False(Cr(project, "p3-cr1")["isLocked"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.OK, (await Set(Cr(project, "p3-cr1"), "InProgress")).StatusCode);

        // Back to 9 of 24 (37.5%): the started request stays open and can be finished; the 60% one is still locked.
        Assert.Equal(HttpStatusCode.OK, (await Set(core[9], "NotStarted")).StatusCode);
        project = await Project();
        Assert.True(project["summary"]!["percent"]!.GetValue<double>() < 40);
        Assert.False(Cr(project, "p3-cr1")["isLocked"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.OK, (await Set(Cr(project, "p3-cr1"), "Completed")).StatusCode);
        Assert.True(Cr(project, "p3-cr2")["isLocked"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.Conflict, (await Set(Cr(project, "p3-cr2"), "InProgress")).StatusCode);
    }
}
