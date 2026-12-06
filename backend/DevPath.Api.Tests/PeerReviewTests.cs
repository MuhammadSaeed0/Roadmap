using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace DevPath.Api.Tests;

/// <summary>Peer review of finished projects: who may ask, who may review, and what it is worth.</summary>
public class PeerReviewTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const int ProjectId = 1;

    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    }

    private static async Task<string?> Code(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())?["code"]?.GetValue<string>();

    /// <summary>Completes every required task of project 1 (change requests aside) and links a repository.</summary>
    private static async Task FinishProjectAsync(HttpClient client, bool withRepository = true)
    {
        var project = await Json(await client.GetAsync($"/api/projects/{ProjectId}"));
        foreach (var task in project["milestones"]!.AsArray().SelectMany(m => m!["tasks"]!.AsArray()))
            (await client.PutAsJsonAsync($"/api/project-tasks/{task!["id"]!.GetValue<int>()}/progress", new { status = "Completed" })).EnsureSuccessStatusCode();
        if (withRepository)
            (await client.PutAsJsonAsync($"/api/projects/{ProjectId}/repository", new { repositoryUrl = "https://github.com/learner/inventory" })).EnsureSuccessStatusCode();
    }

    private static async Task<Dictionary<string, int>> AllScores(HttpClient client, int value)
    {
        var lists = await Json(await client.GetAsync("/api/review-requests"));
        return lists["criteria"]!.AsArray().ToDictionary(c => c!.GetValue<string>(), _ => value);
    }

    private static async Task<int> XpOf(HttpClient client, Func<string, bool> sourceKey)
    {
        (await client.GetAsync("/api/skill-level")).EnsureSuccessStatusCode();
        var items = (await Json(await client.GetAsync("/api/skill-level/history?pageSize=100")))["items"]!.AsArray();
        return items.Where(i => sourceKey(i!["sourceKey"]!.GetValue<string>())).Sum(i => i!["points"]!.GetValue<int>());
    }

    /// <summary>Marks only the first task of project 1 done: progress above zero, far from finished.</summary>
    private static async Task StartProjectAsync(HttpClient client)
    {
        var project = await Json(await client.GetAsync($"/api/projects/{ProjectId}"));
        var first = project["milestones"]!.AsArray().SelectMany(m => m!["tasks"]!.AsArray()).First()!;
        (await client.PutAsJsonAsync($"/api/project-tasks/{first["id"]!.GetValue<int>()}/progress", new { status = "Completed" })).EnsureSuccessStatusCode();
    }

    private static Task<HttpResponseMessage> SetRepository(HttpClient client, string url) =>
        client.PutAsJsonAsync($"/api/projects/{ProjectId}/repository", new { repositoryUrl = url });

    /// <summary>A full review body: every score, every checklist item, three fixes.</summary>
    private static async Task<object> FullReview(HttpClient reviewer, int score, string verdict = "pass")
    {
        var lists = await Json(await reviewer.GetAsync("/api/review-requests"));
        return new
        {
            scores = lists["criteria"]!.AsArray().ToDictionary(c => c!.GetValue<string>(), _ => score),
            criteria = lists["checklist"]!.AsArray().ToDictionary(i => i!["key"]!.GetValue<string>(), _ => verdict),
            threeFixes = new[] { "Add a README section on setup", "Cover the service with tests", "Remove the unused DTO" },
            notes = "Clear structure.",
        };
    }

    [Fact]
    public async Task Asking_for_a_review_checks_the_repository_progress_github_and_open_requests_in_that_order()
    {
        var learner = await factory.CreateUserClientAsync();
        Assert.Equal("repository_required", await Code(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null)));

        (await SetRepository(learner, "https://gitlab.com/learner/inventory")).EnsureSuccessStatusCode();
        Assert.Equal("project_not_started", await Code(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null)));

        await StartProjectAsync(learner);
        Assert.Equal("repository_not_github", await Code(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null)));

        (await SetRepository(learner, "https://github.com/learner/inventory")).EnsureSuccessStatusCode();
        var request = await Json(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null));
        Assert.Equal("Open", request["status"]!.GetValue<string>());
        Assert.True(request["progress"]!.GetValue<double>() > 0);
        Assert.Equal("review_pending", await Code(await learner.PostAsync($"/api/projects/{ProjectId}/review-requests", null)));
        // The old singular route still works the same way.
        Assert.Equal("review_pending", await Code(await learner.PostAsync($"/api/projects/{ProjectId}/review-request", null)));

        var mine = (await Json(await learner.GetAsync($"/api/projects/{ProjectId}/review-requests"))).AsArray();
        Assert.Single(mine);
        Assert.Equal(request["id"]!.GetValue<int>(), mine[0]!["id"]!.GetValue<int>());
    }

    [Theory]
    [InlineData("https://github.com/owner/repo", true)]
    [InlineData("https://www.github.com/owner/repo.git", true)]
    [InlineData("https://github.com/owner/repo/tree/main/src", true)]
    [InlineData("https://github.com/owner", false)]
    [InlineData("https://gist.github.com/owner/abc", false)]
    [InlineData("https://notgithub.com/owner/repo", false)]
    public void Only_github_repository_links_are_accepted(string url, bool ok) =>
        Assert.Equal(ok, DevPath.Api.Services.PeerReviewService.IsGitHubRepository(url));

    [Fact]
    public async Task A_review_needs_every_checklist_item_and_exactly_three_fixes_then_shows_up_as_reviewed()
    {
        var requester = await factory.CreateUserClientAsync();
        var reviewer = await factory.CreateUserClientAsync();
        await StartProjectAsync(requester);
        (await SetRepository(requester, "https://github.com/learner/inventory")).EnsureSuccessStatusCode();
        await FinishProjectAsync(reviewer);
        var id = (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-requests", null)))["id"]!.GetValue<int>();

        var lists = await Json(await reviewer.GetAsync("/api/review-requests"));
        Assert.Equal(12, lists["checklist"]!.AsArray().Count);
        var listed = lists["open"]!.AsArray().First(r => r!["id"]!.GetValue<int>() == id)!;
        Assert.True(listed["progress"]!.GetValue<double>() is > 0 and < 100);
        await Json(await reviewer.PostAsync($"/api/review-requests/{id}/claim", null));

        var full = JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(await FullReview(reviewer, 3, "needsWork")))!.AsObject();
        var twoFixes = full.DeepClone().AsObject();
        twoFixes["threeFixes"] = new JsonArray("one", "two");
        Assert.Equal("three_fixes_required", await ValidationCode(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", twoFixes)));
        var blankFix = full.DeepClone().AsObject();
        blankFix["threeFixes"] = new JsonArray("one", "two", "  ");
        Assert.Equal("three_fixes_required", await ValidationCode(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", blankFix)));
        var missingItem = full.DeepClone().AsObject();
        missingItem["criteria"]!.AsObject().Remove(missingItem["criteria"]!.AsObject().First().Key);
        Assert.Equal("invalid_criteria", await ValidationCode(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", missingItem)));
        var badVerdict = full.DeepClone().AsObject();
        badVerdict["criteria"]![badVerdict["criteria"]!.AsObject().First().Key] = "maybe";
        Assert.Equal("invalid_criteria", await ValidationCode(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", badVerdict)));

        var done = await Json(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", full));
        Assert.Equal("Completed", done["status"]!.GetValue<string>());
        Assert.Equal(12, done["criteria"]!.AsObject().Count);
        Assert.Equal("needsWork", done["criteria"]!.AsObject().First().Value!.GetValue<string>());
        Assert.Equal(3, done["threeFixes"]!.AsArray().Count);

        // The requester: the result on the project, a badge on the cards, the career line and a notification back to the project.
        var mine = (await Json(await requester.GetAsync($"/api/projects/{ProjectId}/review-requests"))).AsArray();
        Assert.Equal("Completed", mine[0]!["status"]!.GetValue<string>());
        Assert.Equal("Cover the service with tests", mine[0]!["threeFixes"]![1]!.GetValue<string>());
        var cards = (await Json(await requester.GetAsync("/api/projects"))).AsArray();
        Assert.True(cards.First(p => p!["id"]!.GetValue<int>() == ProjectId)!["isReviewed"]!.GetValue<bool>());
        Assert.All(cards.Where(p => p!["id"]!.GetValue<int>() != ProjectId), p => Assert.False(p!["isReviewed"]!.GetValue<bool>()));
        Assert.True((await Json(await requester.GetAsync($"/api/projects/{ProjectId}")))["summary"]!["isReviewed"]!.GetValue<bool>());
        var career = await Json(await requester.GetAsync("/api/career-readiness"));
        var portfolioArea = career["areas"]!.AsArray().First(a => a!["key"]!.GetValue<string>() == "portfolio")!;
        var codeReviews = portfolioArea["evidence"]!.AsArray().First(e => e!["code"]!.GetValue<string>() == "codeReviews")!;
        Assert.Equal(1, codeReviews["value"]!.GetValue<double>());
        Assert.Equal(4, codeReviews["target"]!.GetValue<double>());
        Assert.True(career["portfolio"]!.AsArray().First(p => p!["projectId"]!.GetValue<int>() == ProjectId)!["isReviewed"]!.GetValue<bool>());
        var note = (await Json(await requester.GetAsync("/api/notifications")))["items"]!.AsArray()
            .First(n => n!["kind"]!.GetValue<string>() == "ReviewCompleted")!;
        Assert.Equal(ProjectId, note["projectId"]!.GetValue<int>());

        // Someone else's career tab doesn't count it.
        var other = await Json(await reviewer.GetAsync("/api/career-readiness"));
        Assert.Equal(0, other["areas"]!.AsArray().First(a => a!["key"]!.GetValue<string>() == "portfolio")!["evidence"]!.AsArray()
            .First(e => e!["code"]!.GetValue<string>() == "codeReviews")!["value"]!.GetValue<double>());
    }

    [Fact]
    public async Task An_admin_can_review_any_project_and_manage_every_request()
    {
        var requester = await factory.CreateUserClientAsync();
        await StartProjectAsync(requester);
        (await SetRepository(requester, "https://github.com/learner/inventory")).EnsureSuccessStatusCode();
        var id = (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-requests", null)))["id"]!.GetValue<int>();

        // A learner can't use the admin routes.
        Assert.Equal(HttpStatusCode.Forbidden, (await requester.GetAsync("/api/admin/review-requests")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await requester.PatchAsJsonAsync($"/api/admin/review-requests/{id}", new { action = "cancel" })).StatusCode);

        var (admin, _) = await factory.CreateAdminClientAsync();
        var lists = await Json(await admin.GetAsync("/api/review-requests"));
        Assert.True(lists["isAdmin"]!.GetValue<bool>());
        Assert.Contains(lists["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);
        Assert.Contains((await Json(await admin.GetAsync("/api/admin/review-requests?status=open")))["all"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);
        Assert.DoesNotContain((await Json(await admin.GetAsync("/api/admin/review-requests?status=Completed")))["all"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/review-requests?status=nope")).StatusCode);

        // Claim without having finished the project, give it back through the admin route, then reject it.
        Assert.Equal("Claimed", (await Json(await admin.PostAsync($"/api/review-requests/{id}/claim", null)))["status"]!.GetValue<string>());
        Assert.Equal("Open", (await Json(await admin.PatchAsJsonAsync($"/api/admin/review-requests/{id}", new { action = "reopen" })))["status"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PatchAsJsonAsync($"/api/admin/review-requests/{id}", new { action = "explode" })).StatusCode);
        Assert.Equal("Cancelled", (await Json(await admin.PatchAsJsonAsync($"/api/admin/review-requests/{id}", new { action = "cancel" })))["status"]!.GetValue<string>());
        Assert.Equal("review_closed", await Code(await admin.PatchAsJsonAsync($"/api/admin/review-requests/{id}", new { action = "reopen" })));
        // The requester may ask again once it was rejected.
        Assert.Equal("Open", (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-requests", null)))["status"]!.GetValue<string>());
    }

    private static async Task<string?> ValidationCode(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        return JsonNode.Parse(body)?["code"]?.GetValue<string>() ?? body;
    }

    [Fact]
    public async Task The_menu_count_shows_only_requests_I_can_review()
    {
        var requester = await factory.CreateUserClientAsync();
        await FinishProjectAsync(requester);
        await requester.PostAsync($"/api/projects/{ProjectId}/review-request", null);
        var count = async (HttpClient c) => (await Json(await c.GetAsync("/api/review-requests/open-count")))["count"]!.GetValue<int>();

        var newcomer = await factory.CreateUserClientAsync();
        Assert.Equal(0, await count(newcomer));
        var reviewer = await factory.CreateUserClientAsync();
        await FinishProjectAsync(reviewer);
        var open = (await Json(await reviewer.GetAsync("/api/review-requests")))["open"]!.AsArray().Count;
        Assert.True(open >= 1);
        Assert.Equal(open, await count(reviewer));
    }

    [Fact]
    public async Task Only_someone_who_finished_the_same_project_can_claim_and_nobody_reviews_themselves()
    {
        var requester = await factory.CreateUserClientAsync();
        await FinishProjectAsync(requester);
        var id = (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-request", null)))["id"]!.GetValue<int>();

        Assert.Equal("own_review", await Code(await requester.PostAsync($"/api/review-requests/{id}/claim", null)));

        var newcomer = await factory.CreateUserClientAsync();
        Assert.DoesNotContain((await Json(await newcomer.GetAsync("/api/review-requests")))["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);
        Assert.Equal("project_not_finished", await Code(await newcomer.PostAsync($"/api/review-requests/{id}/claim", null)));

        var reviewer = await factory.CreateUserClientAsync();
        var rival = await factory.CreateUserClientAsync();
        await FinishProjectAsync(reviewer);
        await FinishProjectAsync(rival);
        Assert.Contains((await Json(await reviewer.GetAsync("/api/review-requests")))["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);

        Assert.Equal("Claimed", (await Json(await reviewer.PostAsync($"/api/review-requests/{id}/claim", null)))["status"]!.GetValue<string>());
        Assert.Equal("review_not_open", await Code(await rival.PostAsync($"/api/review-requests/{id}/claim", null)));
        Assert.Equal("not_reviewer", await Code(await rival.PutAsJsonAsync($"/api/review-requests/{id}/review", new { scores = await AllScores(rival, 4) })));
    }

    [Fact]
    public async Task A_completed_review_counts_as_reviewed_for_the_requester_and_earns_the_reviewer_xp()
    {
        var requester = await factory.CreateUserClientAsync();
        var reviewer = await factory.CreateUserClientAsync();
        await FinishProjectAsync(requester);
        await FinishProjectAsync(reviewer);
        var id = (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-request", null)))["id"]!.GetValue<int>();
        await Json(await reviewer.PostAsync($"/api/review-requests/{id}/claim", null));

        var scores = await AllScores(reviewer, 3);
        var partial = scores.Take(1).ToDictionary(kv => kv.Key, kv => kv.Value);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", new { scores = partial })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review",
            new { scores = scores.ToDictionary(kv => kv.Key, _ => 5) })).StatusCode);

        var body = JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(await FullReview(reviewer, 3)))!.AsObject();
        Assert.Equal(HttpStatusCode.BadRequest, (await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", new { scores })).StatusCode);
        var done = await Json(await reviewer.PutAsJsonAsync($"/api/review-requests/{id}/review", body));
        Assert.Equal("Completed", done["status"]!.GetValue<string>());

        // The requester sees the review, gets notified, and the rubric points are now at the Reviewed tier.
        var mine = await Json(await requester.GetAsync($"/api/projects/{ProjectId}/review-request"));
        Assert.Equal(3, mine["scores"]!.AsObject().First().Value!.GetValue<int>());
        Assert.Contains((await Json(await requester.GetAsync("/api/notifications")))["items"]!.AsArray(),
            n => n!["kind"]!.GetValue<string>() == "ReviewCompleted");
        (await requester.GetAsync("/api/skill-level")).EnsureSuccessStatusCode();
        var history = (await Json(await requester.GetAsync("/api/skill-level/history?pageSize=100")))["items"]!.AsArray();
        Assert.Contains(history, i => i!["sourceKey"]!.GetValue<string>().StartsWith($"project-review:{ProjectId}:")
                                      && i["verification"]!.GetValue<string>() == "Reviewed" && i["points"]!.GetValue<int>() > 0);

        // 30 points at the Evidenced tier (×0.75): the review itself is the evidence, nobody checks the reviewer.
        Assert.Equal(23, await XpOf(reviewer, k => k == $"review-given:{id}"));
    }

    [Fact]
    public async Task Review_requests_are_private_to_their_two_parties()
    {
        var requester = await factory.CreateUserClientAsync();
        var reviewer = await factory.CreateUserClientAsync();
        var outsider = await factory.CreateUserClientAsync();
        await FinishProjectAsync(requester);
        await FinishProjectAsync(reviewer);
        await FinishProjectAsync(outsider);
        var id = (await Json(await requester.PostAsync($"/api/projects/{ProjectId}/review-request", null)))["id"]!.GetValue<int>();
        await Json(await reviewer.PostAsync($"/api/review-requests/{id}/claim", null));

        var lists = await Json(await outsider.GetAsync("/api/review-requests"));
        Assert.DoesNotContain(lists["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == id);
        Assert.Empty(lists["requested"]!.AsArray());
        Assert.Empty(lists["reviewing"]!.AsArray());
        Assert.Equal("not_reviewer", await Code(await outsider.PostAsync($"/api/review-requests/{id}/release", null)));
        Assert.Equal("review_not_cancellable", await Code(await outsider.DeleteAsync($"/api/review-requests/{id}")));
        Assert.DoesNotContain("@", (await outsider.GetStringAsync("/api/review-requests")));

        // Giving it back reopens it; the requester can cancel.
        Assert.Equal("Open", (await Json(await reviewer.PostAsync($"/api/review-requests/{id}/release", null)))["status"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.NoContent, (await requester.DeleteAsync($"/api/review-requests/{id}")).StatusCode);
    }

    /// <summary>Ticks every step of a library project and, optionally, saves its repository link.</summary>
    private static async Task FinishGuidedAsync(HttpClient client, int id, bool withRepository = true)
    {
        var detail = await Json(await client.GetAsync($"/api/guided-projects/{id}"));
        foreach (var step in detail["steps"]!.AsArray())
            (await client.PutAsJsonAsync($"/api/guided-projects/{id}/steps/{step!["id"]!.GetValue<int>()}", new { done = true })).EnsureSuccessStatusCode();
        if (withRepository)
            (await client.PutAsJsonAsync($"/api/guided-projects/{id}/repository", new { repositoryUrl = "https://github.com/learner/library-project" })).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Library_projects_can_be_peer_reviewed_by_someone_who_finished_them_too()
    {
        var learner = await factory.CreateUserClientAsync();
        var id = (await Json(await learner.GetAsync("/api/guided-projects"))).AsArray()[0]!["id"]!.GetValue<int>();
        Assert.Equal("project_not_finished", await Code(await learner.PostAsync($"/api/guided-projects/{id}/review-request", null)));
        await FinishGuidedAsync(learner, id, withRepository: false);
        Assert.Equal("repository_required", await Code(await learner.PostAsync($"/api/guided-projects/{id}/review-request", null)));
        await FinishGuidedAsync(learner, id);

        var request = await Json(await learner.PostAsync($"/api/guided-projects/{id}/review-request", null));
        var requestId = request["id"]!.GetValue<int>();
        Assert.Equal(id, request["guidedProjectId"]!.GetValue<int>());
        Assert.Null(request["projectId"]);
        Assert.Equal(requestId, (await Json(await learner.GetAsync($"/api/guided-projects/{id}/review-request")))["id"]!.GetValue<int>());

        // Someone who did not finish this library project can't see or take it; finishing the main project doesn't count.
        var outsider = await factory.CreateUserClientAsync();
        await FinishProjectAsync(outsider);
        Assert.DoesNotContain((await Json(await outsider.GetAsync("/api/review-requests")))["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == requestId);
        Assert.Equal("project_not_finished", await Code(await outsider.PostAsync($"/api/review-requests/{requestId}/claim", null)));

        var reviewer = await factory.CreateUserClientAsync();
        await FinishGuidedAsync(reviewer, id, withRepository: false);
        Assert.Contains((await Json(await reviewer.GetAsync("/api/review-requests")))["open"]!.AsArray(), r => r!["id"]!.GetValue<int>() == requestId);
        Assert.True((await Json(await reviewer.GetAsync("/api/review-requests/open-count")))["count"]!.GetValue<int>() >= 1);
        Assert.Equal("Claimed", (await Json(await reviewer.PostAsync($"/api/review-requests/{requestId}/claim", null)))["status"]!.GetValue<string>());
        var done = await Json(await reviewer.PutAsJsonAsync($"/api/review-requests/{requestId}/review", new { scores = await AllScores(reviewer, 3), notes = "Clear code." }));
        Assert.Equal("Completed", done["status"]!.GetValue<string>());

        // The requester is told, with a link to the library project.
        var notes = (await Json(await learner.GetAsync("/api/notifications")))["items"]!.AsArray();
        Assert.Contains(notes, n => n!["kind"]!.GetValue<string>() == "ReviewCompleted" && n["guidedProjectId"]?.GetValue<int>() == id);
    }
}
