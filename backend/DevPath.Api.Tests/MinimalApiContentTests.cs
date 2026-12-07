using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The Minimal APIs and OpenAPI/Swagger topics in Phase 4 (ASP.NET Core Web API): placed right after controllers and
/// routing, gated by a 75% quiz, and each linked to one new Practice Lab exercise.
/// </summary>
public class MinimalApiContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly string[] NewTopics = ["api-minimal-apis", "api-openapi-swagger"];

    private static async Task<JsonNode> Json(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static object Progress(string status) => new { status, knowledge = "NeedReview", confidence = 3 };

    [Fact]
    public async Task Both_topics_follow_controllers_and_routing_in_phase_4_and_add_their_minutes()
    {
        var topics = await DbAsync(db => db.Topics.Where(t => t.Phase.Slug == "aspnet-core")
            .OrderBy(t => t.Order).Select(t => new { t.Slug, t.RequiresQuizPass, t.EstimatedMinutes }).ToListAsync());
        var slugs = topics.Select(t => t.Slug).ToList();

        Assert.Equal(["api-startup", "api-http-rest", "api-controllers-routing", .. NewTopics, "api-dependency-injection"], slugs.Take(6));
        Assert.Equal(24, slugs.Count); // 20, plus the four real-app topics at the end of the phase
        Assert.Equal(NewTopics, topics.Where(t => t.RequiresQuizPass).Select(t => t.Slug).Take(2));
        Assert.Equal(675 + 50 + 45 + 190, topics.Sum(t => t.EstimatedMinutes)); // the phase's hours come from this sum

        // The public roadmap shows them in the same place, with the recalculated minutes.
        var catalog = await Json(await factory.CreateClient().GetAsync("/api/catalog"));
        var phase = catalog["phases"]!.AsArray().Single(p => p!["slug"]!.GetValue<string>() == "aspnet-core")!;
        var shown = phase["topics"]!.AsArray().Select(t => t!["slug"]!.GetValue<string>()).ToList();
        Assert.Equal(slugs, shown);
        Assert.Equal(960, phase["topics"]!.AsArray().Sum(t => t!["estimatedMinutes"]!.GetValue<int>()));
    }

    [Theory]
    [InlineData("api-minimal-apis")]
    [InlineData("api-openapi-swagger")]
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
    public async Task Each_topic_has_its_exercise_in_practice_under_ASP_NET_Core()
    {
        var client = await factory.CreateUserClientAsync();
        var topicIds = await DbAsync(db => db.Topics.Where(t => NewTopics.Contains(t.Slug)).ToDictionaryAsync(t => t.Slug, t => t.Id));

        var aspnet = (await Json(await client.GetAsync("/api/practice?skill=AspNetCore")))["exercises"]!.AsArray();
        var byKey = aspnet.ToDictionary(e => e!["key"]!.GetValue<string>(), e => e!);

        var code = byKey["api-lab-minimal-endpoints"];
        Assert.Equal(topicIds["api-minimal-apis"], code["topicId"]!.GetValue<int>());
        Assert.Equal("Challenge", code["type"]!.GetValue<string>());
        Assert.Equal("CSharp", code["runner"]!.GetValue<string>());

        var concept = byKey["con-openapi-swagger"];
        Assert.Equal(topicIds["api-openapi-swagger"], concept["topicId"]!.GetValue<int>());
        Assert.Equal("Conceptual", concept["type"]!.GetValue<string>());

        // The topic page lists its exercise (the practice list filtered by topic).
        foreach (var (slug, key) in new[] { ("api-minimal-apis", "api-lab-minimal-endpoints"), ("api-openapi-swagger", "con-openapi-swagger") })
        {
            var forTopic = (await Json(await client.GetAsync($"/api/practice?topicId={topicIds[slug]}")))["exercises"]!.AsArray();
            Assert.Contains(key, forTopic.Select(e => e!["key"]!.GetValue<string>()));
        }

        // The code challenge opens in the browser editor with its starter files.
        var detail = await Json(await client.GetAsync($"/api/practice/{code["id"]}"));
        Assert.Contains("ProductApi.cs", detail.ToJsonString());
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

        Assert.Equal(2, topics.Count);
        Assert.All(topics, t =>
        {
            Assert.False(string.IsNullOrWhiteSpace(t.CodeSample), t.Slug);
            Assert.Equal(7, t.Lessons);
            Assert.InRange(t.English, 3, 4);
            Assert.Equal(1, t.Arabic);
            Assert.Equal(3, t.Interviews);
        });
    }
}
