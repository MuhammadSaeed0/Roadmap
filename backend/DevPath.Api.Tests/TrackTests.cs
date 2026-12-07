using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Roadmaps (tracks): learners follow one, and a draft roadmap (unpublished, today the Android roadmap) is visible to
/// the main administrator only: other administrators and learners can neither list it, choose it, nor reach its
/// content through any list, search or direct link. This class has its own database, so the draft content it adds
/// can't reach other tests.
/// </summary>
public class TrackTests(TrackTests.Factory factory) : IClassFixture<TrackTests.Factory>
{
    public class Factory : ApiFactory;

    private const string DotNet = "dotnet-fullstack";
    private const string Android = "android-developer";

    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    }

    private static IEnumerable<string> Slugs(JsonNode tracks) => tracks["tracks"]!.AsArray().Select(t => t!["slug"]!.GetValue<string>());

    private static List<int> TopicIds(JsonNode roadmap) =>
        roadmap["phases"]!.AsArray().SelectMany(p => p!["topics"]!.AsArray()).Select(t => t!["id"]!.GetValue<int>()).ToList();

    /// <summary>The Android roadmap's topic ids, as the main administrator sees them.</summary>
    private async Task<HashSet<int>> AndroidTopicsAsync()
    {
        var owner = await factory.CreateOwnerClientAsync();
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = Android }));
        return TopicIds(await Json(await owner.GetAsync("/api/roadmap"))).ToHashSet();
    }

    [Fact]
    public async Task Visitors_and_learners_see_only_published_roadmaps_and_new_learners_have_not_chosen()
    {
        var anonymous = await Json(await factory.CreateClient().GetAsync("/api/tracks"));
        Assert.Equal([DotNet], Slugs(anonymous));
        var card = anonymous["tracks"]![0]!;
        Assert.Equal(15, card["phaseCount"]!.GetValue<int>());
        Assert.True(card["topicCount"]!.GetValue<int>() >= 166);
        Assert.Contains("Angular", card["technologies"]!.AsArray().Select(t => t!.GetValue<string>()));
        Assert.Null(anonymous["chosenSlug"]);

        var learner = await factory.CreateUserClientAsync();
        var mine = await Json(await learner.GetAsync("/api/tracks"));
        Assert.Equal([DotNet], Slugs(mine));
        Assert.Null(mine["chosenSlug"]);
        Assert.Equal(DotNet, mine["activeSlug"]!.GetValue<string>());

        // A draft can't be chosen by a learner; a published one can.
        Assert.Equal(HttpStatusCode.NotFound, (await learner.PutAsJsonAsync("/api/tracks/active", new { slug = Android })).StatusCode);
        var chosen = await Json(await learner.PutAsJsonAsync("/api/tracks/active", new { slug = DotNet }));
        Assert.Equal(DotNet, chosen["chosenSlug"]!.GetValue<string>());
        Assert.Equal(DotNet, (await Json(await learner.GetAsync("/api/roadmap")))["trackSlug"]!.GetValue<string>());
    }

    [Fact]
    public async Task The_main_administrator_can_follow_the_draft_roadmap_and_still_open_topics_outside_it()
    {
        var owner = await factory.CreateOwnerClientAsync();
        var tracks = await Json(await owner.GetAsync("/api/tracks"));
        Assert.Equal([DotNet, Android], Slugs(tracks));
        Assert.True(tracks["tracks"]![1]!["isDraft"]!.GetValue<bool>());

        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = Android }));
        var roadmap = await Json(await owner.GetAsync("/api/roadmap"));
        Assert.Equal(Android, roadmap["trackSlug"]!.GetValue<string>());
        var phases = roadmap["phases"]!.AsArray();
        Assert.Equal("kotlin-fundamentals", phases[0]!["slug"]!.GetValue<string>());
        Assert.Equal(1, phases[0]!["position"]!.GetValue<int>());
        var android = TopicIds(roadmap);
        await Json(await owner.GetAsync($"/api/topics/{android[0]}"));

        // EF Core is not in the Android roadmap: its topic page and progress still work.
        var efTopic = (await Json(await owner.GetAsync("/api/topics?q=DbContext&pageSize=5")))["items"]!.AsArray()[0]!["id"]!.GetValue<int>();
        await Json(await owner.GetAsync($"/api/topics/{efTopic}"));
        await Json(await owner.PutAsJsonAsync($"/api/topics/{efTopic}/progress", new { status = "InProgress", knowledge = "NeedReview", confidence = 2 }));
        foreach (var page in new[] { "/api/dashboard", "/api/recommendations", "/api/study-plan?minutes=60" })
            Assert.True((await owner.GetAsync(page)).IsSuccessStatusCode, page);

        // Lists follow the roadmap by default; ?all=true shows every roadmap's content.
        var mine = (await Json(await owner.GetAsync("/api/practice")))["exercises"]!.AsArray();
        var every = (await Json(await owner.GetAsync("/api/practice?all=true")))["exercises"]!.AsArray();
        Assert.All(mine, e => Assert.Contains(e!["topicId"]!.GetValue<int>(), android));
        Assert.True(every.Count > mine.Count);
        Assert.Contains(every, e => e!["topicId"]!.GetValue<int>() == efTopic);
        foreach (var (url, path) in new[] { ("/api/interviews", "questions"), ("/api/guided-projects", ""), ("/api/resources", "") })
        {
            int Count(JsonNode n) => (path == "" ? n : n[path]!).AsArray().Count;
            Assert.True(Count(await Json(await owner.GetAsync(url))) < Count(await Json(await owner.GetAsync(url + "?all=true"))), url);
        }

        // Progress is per topic, so switching back keeps it.
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = DotNet }));
        Assert.Equal(15, (await Json(await owner.GetAsync("/api/roadmap")))["phases"]!.AsArray().Count);
    }

    [Theory]
    [InlineData("admin")]
    [InlineData("learner")]
    public async Task Other_administrators_and_learners_cannot_reach_the_draft_roadmap(string role)
    {
        var android = await AndroidTopicsAsync();
        Assert.True(android.Count >= 90);
        var client = role == "admin" ? (await factory.CreateAdminClientAsync()).Client : await factory.CreateUserClientAsync();

        Assert.Equal([DotNet], Slugs(await Json(await client.GetAsync("/api/tracks"))));
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync("/api/tracks/active", new { slug = Android })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/topics/{android.First()}")).StatusCode);
        // A topic's lessons, quiz and videos hold nothing for a draft topic (404 or an empty list).
        foreach (var part in new[] { "lessons", "quiz", "videos" })
        {
            var response = await client.GetAsync($"/api/topics/{android.First()}/{part}");
            var body = await response.Content.ReadAsStringAsync();
            Assert.True(response.StatusCode == HttpStatusCode.NotFound || body is "[]" || !body.Contains("Kotlin"), $"{part}: {(int)response.StatusCode} {body[..Math.Min(body.Length, 200)]}");
        }

        // No list, even with every roadmap, holds a single Android topic.
        int TopicOf(JsonNode n) => n["topicId"]!.GetValue<int>();
        Assert.DoesNotContain((await Json(await client.GetAsync("/api/practice?all=true")))["exercises"]!.AsArray(), e => android.Contains(TopicOf(e!)));
        Assert.DoesNotContain((await Json(await client.GetAsync("/api/interviews?all=true")))["questions"]!.AsArray(), q => android.Contains(TopicOf(q!)));
        var library = await Json(await client.GetAsync("/api/videos/library?all=true"));
        Assert.DoesNotContain(library["phases"]!.AsArray().SelectMany(p => p!["topics"]!.AsArray()), t => android.Contains(t!["id"]!.GetValue<int>()));
        Assert.DoesNotContain((await Json(await client.GetAsync("/api/topics?pageSize=500")))["items"]!.AsArray(), t => android.Contains(t!["id"]!.GetValue<int>()));
        foreach (var url in new[] { "/api/search?q=Kotlin", "/api/search?q=Jetpack%20Compose", "/api/roadmap", "/api/catalog" })
        {
            var body = await (await client.GetAsync(url)).Content.ReadAsStringAsync();
            Assert.DoesNotContain("kotlin-fundamentals", body);
            Assert.DoesNotContain("and-compose-basics", body);
        }
        Assert.DoesNotContain("kotlin-fundamentals", await factory.CreateClient().GetStringAsync("/api/catalog"));

        if (role == "admin")
        {
            // The usage report lists only the roadmaps this administrator may see.
            var roadmaps = (await Json(await client.GetAsync("/api/admin/usage")))["roadmaps"]!.AsArray();
            Assert.DoesNotContain(roadmaps, r => r!["slug"]!.GetValue<string>() == Android);
        }
    }

    [Fact]
    public async Task Previous_and_next_topics_stay_inside_the_roadmap()
    {
        var owner = await factory.CreateOwnerClientAsync();
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = Android }));
        var topics = TopicIds(await Json(await owner.GetAsync("/api/roadmap")));

        // The first Android topic has no previous one (the .NET phases come earlier in the catalogue).
        var first = await Json(await owner.GetAsync($"/api/topics/{topics[0]}"));
        Assert.Null(first["previous"]);
        Assert.Equal(topics[1], first["next"]!["id"]!.GetValue<int>());
        var last = await Json(await owner.GetAsync($"/api/topics/{topics[^1]}"));
        Assert.Null(last["next"]);
        Assert.Equal(topics[^2], last["previous"]!["id"]!.GetValue<int>());

        // A .NET topic opened from the Android roadmap still links to its .NET neighbours.
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = DotNet }));
        var dotnet = TopicIds(await Json(await owner.GetAsync("/api/roadmap")));
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = Android }));
        var lastDotnet = await Json(await owner.GetAsync($"/api/topics/{dotnet[^1]}"));
        Assert.Null(lastDotnet["next"]);
        Assert.Equal(dotnet[^2], lastDotnet["previous"]!["id"]!.GetValue<int>());
    }

    [Fact]
    public async Task Draft_content_never_reaches_a_learner_or_another_administrator()
    {
        // A draft phase that belongs only to the unpublished roadmap, with a topic, an exercise and an interview
        // question, as a content stage would add it.
        const string marker = "Zqxdraftmarker";
        int topicId, phaseId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var phase = new Phase { Slug = "draft-extra-phase", Order = 99, TitleEn = marker, TitleAr = marker, IsDraft = true };
            var topic = new Topic { Slug = "draft-extra-topic", Phase = phase, Order = 1, TitleEn = marker, TitleAr = marker, SummaryEn = marker, IsDraft = true };
            db.Topics.Add(topic);
            db.PracticeExercises.Add(new PracticeExercise { Key = "draft-extra-exercise", Topic = topic, TitleEn = marker, TitleAr = marker });
            db.InterviewQuestions.Add(new InterviewQuestion { Key = "draft-extra-question", Topic = topic, QuestionEn = marker, QuestionAr = marker });
            await db.SaveChangesAsync();
            var track = await db.Tracks.SingleAsync(t => t.Slug == Android);
            db.TrackPhases.Add(new TrackPhase { TrackId = track.Id, PhaseId = phase.Id, Position = 15 });
            await db.SaveChangesAsync();
            topicId = topic.Id;
            phaseId = phase.Id;
            // Content is cached in memory once read; rows added behind the app's back need a fresh read.
            scope.ServiceProvider.GetRequiredService<DevPath.Api.Services.ContentCache>().Clear();
        }

        var (admin, _) = await factory.CreateAdminClientAsync();
        foreach (var client in new[] { await factory.CreateUserClientAsync(), admin })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/topics/{topicId}")).StatusCode);
            Assert.Empty((await Json(await client.GetAsync($"/api/search?q={marker}")))["groups"]!.AsArray());
            foreach (var url in new[] { $"/api/topics?q={marker}", "/api/practice?all=true&q=" + marker,
                         "/api/interviews?all=true", "/api/roadmap", "/api/tracks" })
            {
                var response = await client.GetAsync(url);
                Assert.True(response.IsSuccessStatusCode, $"{url}: {(int)response.StatusCode}");
                Assert.DoesNotContain(marker, await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
            }
            Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync("/api/certificates", new { phaseId })).StatusCode);
        }
        Assert.DoesNotContain(marker, await factory.CreateClient().GetStringAsync("/api/tracks"));

        var owner = await factory.CreateOwnerClientAsync();
        Assert.Contains(marker, await owner.GetStringAsync($"/api/topics/{topicId}"));
    }

    [Fact]
    public async Task A_certificate_names_the_roadmap_and_placement_and_admin_counts_follow_roadmaps()
    {
        // A learner on the .NET roadmap finishes its first phase: the certificate names that roadmap.
        var learner = await factory.CreateUserClientAsync();
        await Json(await learner.PutAsJsonAsync("/api/tracks/active", new { slug = DotNet }));
        var phase = (await Json(await learner.GetAsync("/api/roadmap")))["phases"]![0]!;
        foreach (var t in phase["topics"]!.AsArray())
            (await learner.PutAsJsonAsync($"/api/topics/{t!["id"]}/progress", new { status = "Completed", knowledge = "AlreadyKnow", confidence = 4 })).EnsureSuccessStatusCode();
        var code = (await Json(await learner.PostAsJsonAsync("/api/certificates", new { phaseId = phase["id"]!.GetValue<int>() })))["code"]!.GetValue<string>();
        var verified = await Json(await factory.CreateClient().GetAsync($"/api/certificates/{code}"));
        Assert.Equal(".NET full-stack developer", verified["trackTitleEn"]!.GetValue<string>());
        Assert.Equal(1, verified["phaseOrder"]!.GetValue<int>());
        Assert.Equal(".NET full-stack developer", (await Json(await learner.GetAsync("/api/certificates"))).AsArray()[0]!["trackTitleEn"]!.GetValue<string>());

        // The placement check covers the first phases of the learner's roadmap (up to PlacementService.LastPhaseOrder).
        var owner = await factory.CreateOwnerClientAsync();
        await Json(await owner.PutAsJsonAsync("/api/tracks/active", new { slug = Android }));
        var androidPhases = (await Json(await owner.GetAsync("/api/roadmap")))["phases"]!.AsArray()
            .Where(p => p!["position"]!.GetValue<int>() <= DevPath.Api.Services.PlacementService.LastPhaseOrder)
            .Select(p => p!["id"]!.GetValue<int>()).ToHashSet();
        var placement = (await Json(await owner.GetAsync("/api/placement")))["questions"]!.AsArray();
        Assert.NotEmpty(placement);
        Assert.All(placement, q => Assert.Contains(q!["phaseId"]!.GetValue<int>(), androidPhases));

        // The main administrator sees how many accounts follow each roadmap, drafts included, and how many haven't chosen.
        var roadmaps = (await Json(await owner.GetAsync("/api/admin/usage")))["roadmaps"]!.AsArray();
        Assert.True(roadmaps.Single(r => r!["slug"]!.GetValue<string>() == DotNet)!["learners"]!.GetValue<int>() >= 1);
        Assert.True(roadmaps.Single(r => r!["slug"]!.GetValue<string>() == Android)!["learners"]!.GetValue<int>() >= 1);
        Assert.Contains(roadmaps, r => r!["slug"]!.GetValue<string>() == "");
    }
}
