using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Models;
using DevPath.Api.Services;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

public class FakeLiveSiteProber : ILiveSiteProber
{
    public ConcurrentDictionary<string, LiveStatus> Results { get; } = new();
    public ConcurrentBag<string> Calls { get; } = [];

    public Task<LiveStatus> ProbeAsync(string url, CancellationToken ct)
    {
        Calls.Add(url);
        return Task.FromResult(Results.TryGetValue(url, out var s) ? s : LiveStatus.Up);
    }
}

/// <summary>Live links on main projects: saving, checking, the /showcase opt-in and the portfolio checklist.</summary>
public class ProjectLinksTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const int ProjectId = 1;

    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    }

    private static async Task<string?> Code(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())?["code"]?.GetValue<string>();

    private static Task<HttpResponseMessage> Save(HttpClient c, string? repo, string? live) =>
        c.PutAsJsonAsync($"/api/projects/{ProjectId}/repository", new { repositoryUrl = repo, liveUrl = live });

    private static string Unique(string name) => $"https://{name}-{Guid.NewGuid():N}.example.org/";

    [Fact]
    public async Task Both_links_are_saved_in_one_request_and_a_new_live_link_is_checked()
    {
        var c = await factory.CreateUserClientAsync();
        var live = Unique("app");
        var links = await Json(await Save(c, "https://github.com/me/app", "  " + live + "  "));
        Assert.Equal("https://github.com/me/app", links["repositoryUrl"]!.GetValue<string>());
        Assert.Equal(live, links["liveUrl"]!.GetValue<string>());
        Assert.Equal("up", links["liveStatus"]!.GetValue<string>());
        Assert.NotNull(links["liveCheckedAt"]);

        var detail = await Json(await c.GetAsync($"/api/projects/{ProjectId}"));
        Assert.Equal("https://github.com/me/app", detail["repositoryUrl"]!.GetValue<string>());
        Assert.Equal(live, detail["links"]!["liveUrl"]!.GetValue<string>());
        Assert.Equal("up", detail["links"]!["liveStatus"]!.GetValue<string>());

        // Saving the same live link again doesn't probe again.
        var calls = factory.LiveProber.Calls.Count(u => u == live);
        await Json(await Save(c, "https://github.com/me/app2", live));
        Assert.Equal(calls, factory.LiveProber.Calls.Count(u => u == live));

        // Only the live link: the repository link is cleared, the row stays.
        var onlyLive = await Json(await Save(c, null, live));
        Assert.Null(onlyLive["repositoryUrl"]);
        Assert.Equal(live, onlyLive["liveUrl"]!.GetValue<string>());
        // Neither: the row is gone.
        var none = await Json(await Save(c, null, null));
        Assert.Null(none["liveUrl"]);
        Assert.Equal("unknown", none["liveStatus"]!.GetValue<string>());
    }

    [Theory]
    [InlineData("http://example.org/", "https_required")]
    [InlineData("ftp://example.org/", "https_required")]
    [InlineData("example.org", "https_required")]
    [InlineData("https://exa mple.org/", "https_required")]
    public async Task The_live_link_must_be_https(string url, string code)
    {
        var c = await factory.CreateUserClientAsync();
        var response = await Save(c, null, url);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(code, await Code(response));
    }

    [Fact]
    public async Task The_live_link_is_at_most_300_characters()
    {
        var c = await factory.CreateUserClientAsync();
        var url = "https://example.org/" + new string('a', 281);
        Assert.Equal(301, url.Length);
        Assert.Equal("too_long", await Code(await Save(c, null, url)));
        (await Save(c, null, url[..300])).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task A_down_site_shows_down_and_the_manual_check_needs_a_saved_link()
    {
        var c = await factory.CreateUserClientAsync();
        Assert.Equal("live_url_required", await Code(await c.PostAsync($"/api/projects/{ProjectId}/live-check", null)));

        var live = Unique("down");
        factory.LiveProber.Results[live] = LiveStatus.Down;
        Assert.Equal("down", (await Json(await Save(c, null, live)))["liveStatus"]!.GetValue<string>());

        // Within 30 seconds the button returns the stored result without probing again.
        var before = factory.LiveProber.Calls.Count(u => u == live);
        factory.LiveProber.Results[live] = LiveStatus.Up;
        Assert.Equal("down", (await Json(await c.PostAsync($"/api/projects/{ProjectId}/live-check", null)))["liveStatus"]!.GetValue<string>());
        Assert.Equal(before, factory.LiveProber.Calls.Count(u => u == live));
    }

    [Fact]
    public async Task Showcase_lists_only_opted_in_reviewed_projects_with_a_live_link()
    {
        var learner = await factory.CreateUserClientAsync();
        var reviewer = await factory.CreateUserClientAsync();
        var live = Unique("show");
        var listed = async () => (await Json(await factory.CreateClient().GetAsync("/api/showcase"))).AsArray()
            .Any(p => p!["liveUrl"]!.GetValue<string>() == live);

        // Opting in needs a saved row.
        Assert.Equal("live_url_required", await Code(await learner.PutAsJsonAsync($"/api/projects/{ProjectId}/showcase", new { show = true })));
        await Json(await Save(learner, "https://github.com/learner/inventory", live));
        Assert.True((await Json(await learner.PutAsJsonAsync($"/api/projects/{ProjectId}/showcase", new { show = true })))["showInShowcase"]!.GetValue<bool>());
        Assert.False(await listed());   // no finished review yet

        // A finished review of that project.
        var project = await Json(await learner.GetAsync($"/api/projects/{ProjectId}"));
        var firstTask = project["milestones"]!.AsArray().SelectMany(m => m!["tasks"]!.AsArray()).First()!;
        (await learner.PutAsJsonAsync($"/api/project-tasks/{firstTask["id"]!.GetValue<int>()}/progress", new { status = "Completed" })).EnsureSuccessStatusCode();
        var reviewerProject = await Json(await reviewer.GetAsync($"/api/projects/{ProjectId}"));
        foreach (var t in reviewerProject["milestones"]!.AsArray().SelectMany(m => m!["tasks"]!.AsArray()))
            (await reviewer.PutAsJsonAsync($"/api/project-tasks/{t!["id"]!.GetValue<int>()}/progress", new { status = "Completed" })).EnsureSuccessStatusCode();
        var id = (await Json(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null)))["id"]!.GetValue<int>();
        await Json(await reviewer.PostAsync($"/api/review-requests/{id}/claim", null));
        var lists = await Json(await reviewer.GetAsync("/api/review-requests"));
        await Json(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", new
        {
            scores = lists["criteria"]!.AsArray().ToDictionary(x => x!.GetValue<string>(), _ => 3),
            criteria = lists["checklist"]!.AsArray().ToDictionary(x => x!["key"]!.GetValue<string>(), _ => "pass"),
            threeFixes = new[] { "a", "b", "c" },
        }));

        Assert.True(await listed());
        var card = (await Json(await factory.CreateClient().GetAsync("/api/showcase"))).AsArray().First(p => p!["liveUrl"]!.GetValue<string>() == live)!;
        Assert.True(card["isReviewed"]!.GetValue<bool>());
        Assert.Equal("https://github.com/learner/inventory", card["repositoryUrl"]!.GetValue<string>());
        Assert.DoesNotContain("@", card.ToJsonString());
        Assert.DoesNotContain(" ", card["learnerName"]!.GetValue<string>());

        // Opting out hides it at once.
        await Json(await learner.PutAsJsonAsync($"/api/projects/{ProjectId}/showcase", new { show = false }));
        Assert.False(await listed());
    }

    [Fact]
    public async Task The_background_recheck_only_touches_opted_in_links()
    {
        var shared = await factory.CreateUserClientAsync();
        var hidden = await factory.CreateUserClientAsync();
        var sharedLive = Unique("shared");
        var hiddenLive = Unique("hidden");
        await Json(await Save(shared, null, sharedLive));
        await Json(await shared.PutAsJsonAsync($"/api/projects/{ProjectId}/showcase", new { show = true }));
        await Json(await Save(hidden, null, hiddenLive));
        var sharedCalls = factory.LiveProber.Calls.Count(u => u == sharedLive);
        var hiddenCalls = factory.LiveProber.Calls.Count(u => u == hiddenLive);

        using var scope = factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<ProjectLinksService>().RecheckShowcaseAsync(TimeSpan.Zero, CancellationToken.None);
        Assert.Equal(sharedCalls + 1, factory.LiveProber.Calls.Count(u => u == sharedLive));
        Assert.Equal(hiddenCalls, factory.LiveProber.Calls.Count(u => u == hiddenLive));
    }

    [Fact]
    public async Task The_three_deployment_items_appear_on_the_project_and_in_the_career_tab_together()
    {
        var c = await factory.CreateUserClientAsync();
        var detail = await Json(await c.GetAsync($"/api/projects/{ProjectId}"));
        var keys = detail["portfolio"]!.AsArray().Select(i => i!["key"]!.GetValue<string>()).ToList();
        Assert.Equal(12, keys.Count);
        Assert.Contains("live-api", keys);
        Assert.Contains("live-frontend", keys);
        Assert.Contains("mobile", keys);
        Assert.Equal(12, detail["summary"]!["portfolioTotal"]!.GetValue<int>());

        var career = await Json(await c.GetAsync("/api/career-readiness"));
        var projects = career["portfolio"]!.AsArray();
        Assert.All(projects, p => Assert.Equal(12, p!["items"]!.AsArray().Count));
        var target = career["areas"]!.AsArray().First(a => a!["key"]!.GetValue<string>() == "portfolio")!["evidence"]!.AsArray()
            .First(e => e!["code"]!.GetValue<string>() == "portfolioItemsDone")!["target"]!.GetValue<double>();
        Assert.Equal(12 * projects.Count, target);
    }

    [Theory]
    [InlineData("127.0.0.1", false)]
    [InlineData("10.1.2.3", false)]
    [InlineData("172.20.0.1", false)]
    [InlineData("192.168.1.1", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("100.64.0.1", false)]
    [InlineData("::1", false)]
    [InlineData("fd00::1", false)]
    [InlineData("fe80::1", false)]
    [InlineData("::ffff:10.0.0.1", false)]
    [InlineData("8.8.8.8", true)]
    [InlineData("2606:4700:4700::1111", true)]
    public void Only_public_addresses_are_probed(string ip, bool ok) =>
        Assert.Equal(ok, LiveSiteProber.IsPublic(IPAddress.Parse(ip)));
}
