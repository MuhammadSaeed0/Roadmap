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
/// The opt-in weekly email: off by default, sent at most once a week to approved accounts that turned it on, with the
/// week's numbers, due reviews and where the learner left off, and an unsubscribe link that works without signing in.
/// This class has its own database and email capture.
/// </summary>
public class DigestTests(DigestTests.Factory factory) : IClassFixture<DigestTests.Factory>
{
    public class Factory : ApiFactory;

    private static object Prefs(bool? digest) => new { dailyGoalMinutes = 60, allowSkippingPrerequisites = false, weekStartsOn = "Monday", weeklyDigest = digest };

    private async Task<int> RunAsync()
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<WeeklyDigestSender>().SendDueAsync(CancellationToken.None);
    }

    private async Task<(HttpClient Client, string Email, string Id)> SubscriberAsync()
    {
        var email = $"digest.{Guid.NewGuid():N}@example.com";
        var client = await factory.CreateUserClientAsync(email);
        (await client.PutAsJsonAsync("/api/preferences", Prefs(true))).EnsureSuccessStatusCode();
        using var scope = factory.Services.CreateScope();
        var id = (await scope.ServiceProvider.GetRequiredService<AppDbContext>().Users.SingleAsync(u => u.Email == email)).Id;
        return (client, email, id);
    }

    private async Task WithDbAsync(Func<AppDbContext, Task> action)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await action(db);
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task The_setting_is_off_by_default_and_older_clients_leave_it_alone()
    {
        var client = await factory.CreateUserClientAsync();
        var prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.False(prefs["weeklyDigest"]!.GetValue<bool>());

        (await client.PutAsJsonAsync("/api/preferences", Prefs(true))).EnsureSuccessStatusCode();
        // A client that doesn't know the setting (no weeklyDigest in the body) keeps it as it is.
        (await client.PutAsJsonAsync("/api/preferences", new { dailyGoalMinutes = 90, allowSkippingPrerequisites = false, weekStartsOn = "Monday" })).EnsureSuccessStatusCode();
        prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.True(prefs["weeklyDigest"]!.GetValue<bool>());
        Assert.Equal(90, prefs["dailyGoalMinutes"]!.GetValue<int>());
    }

    [Fact]
    public async Task Subscribers_get_one_email_a_week_with_their_reviews_and_where_they_left_off()
    {
        var (_, email, id) = await SubscriberAsync();
        Topic due = null!, current = null!;
        await WithDbAsync(async db =>
        {
            var topics = await db.Topics.IgnoreQueryFilters().Where(t => !t.IsDraft).OrderBy(t => t.Id).Take(2).ToListAsync();
            (due, current) = (topics[0], topics[1]);
            db.ReviewSchedules.Add(new ReviewSchedule { UserId = id, TopicId = due.Id, IntervalDays = 1, NextReviewOn = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-1), CreatedAt = DateTime.UtcNow });
            db.TopicProgress.Add(new TopicProgress { UserId = id, TopicId = current.Id, Status = TopicStatus.InProgress, StartedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            db.StudySessions.Add(new StudySession { UserId = id, TopicId = current.Id, ActualMinutes = 45, SessionDate = DateOnly.FromDateTime(DateTime.UtcNow) });
        });

        Assert.True(await RunAsync() >= 1);
        var mail = Assert.Single(factory.Emails.To(email, "weekly-digest"));
        Assert.Contains("45", mail.Text);
        Assert.Contains(due.TitleEn, mail.Text);
        Assert.Contains(current.TitleEn, mail.Text);
        Assert.Contains("/skills?tab=reviews&view=review", mail.Link);       // due reviews come first
        Assert.StartsWith("http", mail.Unsubscribe);
        Assert.Contains("/unsubscribe?token=", mail.Unsubscribe);

        // Not again within the week.
        await RunAsync();
        Assert.Single(factory.Emails.To(email, "weekly-digest"));

        // A week later, the next one.
        await WithDbAsync(async db => (await db.LearningPreferences.IgnoreQueryFilters().SingleAsync(p => p.UserId == id)).LastDigestSentAt = DateTime.UtcNow.AddDays(-8));
        await RunAsync();
        Assert.Equal(2, factory.Emails.To(email, "weekly-digest").Count);
    }

    [Fact]
    public async Task Nobody_gets_it_without_turning_it_on_or_without_an_approved_account()
    {
        var quiet = $"quiet.{Guid.NewGuid():N}@example.com";
        await factory.CreateUserClientAsync(quiet);                         // never turned it on
        var (_, suspended, id) = await SubscriberAsync();
        await WithDbAsync(async db => (await db.Users.SingleAsync(u => u.Id == id)).Status = AccountStatus.Suspended);

        await RunAsync();
        Assert.Empty(factory.Emails.To(quiet, "weekly-digest"));
        Assert.Empty(factory.Emails.To(suspended, "weekly-digest"));
    }

    [Fact]
    public async Task The_unsubscribe_link_works_signed_out_and_only_for_its_own_account()
    {
        var (client, email, _) = await SubscriberAsync();
        await RunAsync();
        var link = new Uri(factory.Emails.To(email, "weekly-digest").Last().Unsubscribe!);
        var token = Microsoft.AspNetCore.WebUtilities.QueryHelpers.ParseQuery(link.Query)["token"].ToString();

        var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await anonymous.PostAsJsonAsync("/api/digest/unsubscribe", new { token = token + "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anonymous.PostAsJsonAsync("/api/digest/unsubscribe", new { token = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await anonymous.PostAsJsonAsync("/api/digest/unsubscribe", new { token })).StatusCode);

        var prefs = JsonNode.Parse(await client.GetStringAsync("/api/preferences"))!;
        Assert.False(prefs["weeklyDigest"]!.GetValue<bool>());
    }

    [Fact]
    public async Task A_refusing_provider_stops_the_run_and_nobody_is_marked_as_sent()
    {
        var (_, email, id) = await SubscriberAsync();
        factory.Emails.Fail = true;
        try { Assert.Equal(0, await RunAsync()); }
        finally { factory.Emails.Fail = false; }
        using var scope = factory.Services.CreateScope();
        var pref = await scope.ServiceProvider.GetRequiredService<AppDbContext>().LearningPreferences.IgnoreQueryFilters().SingleAsync(p => p.UserId == id);
        Assert.Null(pref.LastDigestSentAt);
        Assert.Empty(factory.Emails.To(email, "weekly-digest"));
    }
}
