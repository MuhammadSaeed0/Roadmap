using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using DevPath.Api.Models;
using DevPath.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The comeback email: one email to a learner who studied before and has been away 3 to 30 days, pointing at where they
/// left off; on by default, off from Settings or from its own link. This class has its own database and email capture.
/// </summary>
public class ComebackTests(ComebackTests.Factory factory) : IClassFixture<ComebackTests.Factory>
{
    public class Factory : ApiFactory;

    private async Task<int> RunAsync()
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<WeeklyDigestSender>().SendComebackDueAsync(CancellationToken.None);
    }

    private async Task WithDbAsync(Func<AppDbContext, Task> action)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await action(db);
        await db.SaveChangesAsync();
    }

    /// <summary>A learner with one topic in progress, last touched (and last signed in) <paramref name="daysAgo"/> days ago.</summary>
    private async Task<(HttpClient Client, string Email, string Id, Topic Topic)> LearnerAwayAsync(int daysAgo)
    {
        var email = $"away.{Guid.NewGuid():N}@example.com";
        var client = await factory.CreateUserClientAsync(email);
        string id = "";
        Topic topic = null!;
        var at = DateTime.UtcNow.AddDays(-daysAgo);
        await WithDbAsync(async db =>
        {
            var user = await db.Users.SingleAsync(u => u.Email == email);
            id = user.Id;
            user.LastSignInAt = at;
            topic = await db.Topics.IgnoreQueryFilters().Where(t => !t.IsDraft).OrderBy(t => t.Id).FirstAsync();
            db.TopicProgress.Add(new TopicProgress { UserId = id, TopicId = topic.Id, Status = TopicStatus.InProgress, StartedAt = at, UpdatedAt = at });
        });
        return (client, email, id, topic);
    }

    [Fact]
    public async Task A_learner_away_a_few_days_gets_one_email_pointing_where_they_left_off()
    {
        var (client, email, id, topic) = await LearnerAwayAsync(5);
        var prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.True(prefs["comebackReminder"]!.GetValue<bool>());           // on by default

        Assert.True(await RunAsync() >= 1);
        var mail = Assert.Single(factory.Emails.To(email, "comeback"));
        Assert.Contains(topic.TitleEn, mail.Text);
        Assert.Contains($"/topics/{topic.Id}", mail.Link);
        Assert.Contains("/unsubscribe?token=", mail.Unsubscribe);
        Assert.EndsWith("&kind=comeback", mail.Unsubscribe);

        // One per absence.
        await RunAsync();
        Assert.Single(factory.Emails.To(email, "comeback"));

        // Back to studying, then away again: another one.
        await WithDbAsync(async db =>
        {
            var p = await db.TopicProgress.IgnoreQueryFilters().SingleAsync(x => x.UserId == id);
            p.UpdatedAt = DateTime.UtcNow.AddDays(-4);
            (await db.LearningPreferences.IgnoreQueryFilters().SingleAsync(x => x.UserId == id)).LastComebackSentAt = DateTime.UtcNow.AddDays(-6);
        });
        await RunAsync();
        Assert.Equal(2, factory.Emails.To(email, "comeback").Count);
    }

    [Fact]
    public async Task Nobody_active_lately_long_gone_or_new_gets_it()
    {
        var (_, recent, _, _) = await LearnerAwayAsync(1);
        var (_, gone, _, _) = await LearnerAwayAsync(45);
        var fresh = $"fresh.{Guid.NewGuid():N}@example.com";
        await factory.CreateUserClientAsync(fresh);                          // never studied

        await RunAsync();
        Assert.Empty(factory.Emails.To(recent, "comeback"));
        Assert.Empty(factory.Emails.To(gone, "comeback"));
        Assert.Empty(factory.Emails.To(fresh, "comeback"));
    }

    [Fact]
    public async Task Its_link_turns_off_only_the_comeback_email_and_settings_can_too()
    {
        var (client, email, id, _) = await LearnerAwayAsync(5);
        (await client.PutAsJsonAsync("/api/preferences", new { dailyGoalMinutes = 60, allowSkippingPrerequisites = false, weekStartsOn = "Monday", weeklyDigest = true })).EnsureSuccessStatusCode();
        await WithDbAsync(async db => (await db.Users.SingleAsync(u => u.Id == id)).LastSignInAt = DateTime.UtcNow.AddDays(-5));
        await RunAsync();
        var link = new Uri(Assert.Single(factory.Emails.To(email, "comeback")).Unsubscribe!);
        var token = Microsoft.AspNetCore.WebUtilities.QueryHelpers.ParseQuery(link.Query)["token"].ToString();

        Assert.Equal(HttpStatusCode.NoContent, (await factory.CreateClient().PostAsJsonAsync("/api/digest/unsubscribe", new { token })).StatusCode);
        var prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.False(prefs["comebackReminder"]!.GetValue<bool>());
        Assert.True(prefs["weeklyDigest"]!.GetValue<bool>());               // the weekly one stays on

        (await client.PutAsJsonAsync("/api/preferences", new { dailyGoalMinutes = 60, allowSkippingPrerequisites = false, weekStartsOn = "Monday", comebackReminder = true })).EnsureSuccessStatusCode();
        prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.True(prefs["comebackReminder"]!.GetValue<bool>());
    }
}
