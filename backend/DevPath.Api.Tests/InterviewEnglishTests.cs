using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace DevPath.Api.Tests;

/// <summary>Interview-English progress saved with the account.</summary>
public class InterviewEnglishTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {body}");
        return JsonNode.Parse(body)!;
    }

    [Fact]
    public async Task An_attempt_and_its_rating_follow_the_account_and_stay_private()
    {
        var learner = await factory.CreateUserClientAsync();
        Assert.Empty((await Json(await learner.GetAsync("/api/interview-english"))).AsArray());

        // Rating before recording is refused.
        var early = await learner.PutAsJsonAsync("/api/interview-english/about-yourself/criteria", new { criteria = new { structure = true } });
        Assert.Equal(HttpStatusCode.Conflict, early.StatusCode);

        var attempt = await Json(await learner.PutAsJsonAsync("/api/interview-english/about-yourself/attempt", new { }));
        Assert.Equal("about-yourself", attempt["exerciseId"]!.GetValue<string>());
        await Json(await learner.PutAsJsonAsync("/api/interview-english/about-yourself/criteria", new { criteria = new { structure = true, length = false } }));

        var list = (await Json(await learner.GetAsync("/api/interview-english"))).AsArray();
        var row = Assert.Single(list)!;
        Assert.True(row["criteria"]!["structure"]!.GetValue<bool>());
        Assert.False(row["criteria"]!["length"]!.GetValue<bool>());

        // Another account sees nothing of it.
        var other = await factory.CreateUserClientAsync();
        Assert.Empty((await Json(await other.GetAsync("/api/interview-english"))).AsArray());
    }

    [Fact]
    public async Task Progress_moved_from_the_browser_keeps_its_time_and_rating_but_never_a_future_time()
    {
        var learner = await factory.CreateUserClientAsync();
        var past = new DateTime(2026, 11, 20, 10, 0, 0, DateTimeKind.Utc);
        var moved = await Json(await learner.PutAsJsonAsync("/api/interview-english/two-years/attempt",
            new { lastAttemptAt = past, criteria = new { clarity = true } }));
        Assert.Equal(past, moved["lastAttemptAt"]!.GetValue<DateTime>().ToUniversalTime());
        Assert.True(moved["criteria"]!["clarity"]!.GetValue<bool>());

        var future = await Json(await learner.PutAsJsonAsync("/api/interview-english/why-this-role/attempt",
            new { lastAttemptAt = DateTime.UtcNow.AddYears(1) }));
        Assert.True(future["lastAttemptAt"]!.GetValue<DateTime>() < DateTime.UtcNow.AddMinutes(5));
    }

    [Fact]
    public async Task Unknown_exercises_and_criteria_are_refused_and_a_sign_in_is_needed()
    {
        var learner = await factory.CreateUserClientAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await learner.PutAsJsonAsync("/api/interview-english/nope/attempt", new { })).StatusCode);
        await Json(await learner.PutAsJsonAsync("/api/interview-english/when-stuck/attempt", new { }));
        var bad = await learner.PutAsJsonAsync("/api/interview-english/when-stuck/criteria", new { criteria = new { charisma = true } });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync("/api/interview-english")).StatusCode);
    }
}
