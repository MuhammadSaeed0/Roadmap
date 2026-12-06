using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The job-market gap report: the tag-to-topic mapping from skill-tags.json, the per-row import checks, and the shares.
/// The ten ads below are a test sample (example.com links), never real data; the expected shares were counted by hand.
/// </summary>
public class MarketGapTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static async Task<JsonNode> Json(HttpResponseMessage response) => JsonNode.Parse(await response.Content.ReadAsStringAsync())!;

    private static string Day(int daysAgo) => DateTime.UtcNow.AddDays(-daysAgo).ToString("yyyy-MM-dd");

    private static object Ad(int n, string country, string role, int daysAgo, params string[] skills) => new
    {
        title = $"Junior developer {n}", companyName = $"Company {n}", country, city = "City", source = "wuzzuf",
        sourceUrl = $"https://example.com/jobs/{n}", postedAt = Day(daysAgo), roleType = role, seniority = "Junior", skills,
    };

    /// <summary>
    /// The sample. Hand count over all ten: csharp 7 (70%), aspnet-core 5 (50%), angular, sql-server, git and sql 3 (30%),
    /// typescript, ef-core and debugging 2 (20%), the rest 1 (10%).
    /// </summary>
    private static readonly object[] Sample =
    [
        Ad(1, "EG", "backend", 10, "C#", "ASP.NET Core", "SQL Server", "Git"),
        Ad(2, "EG", "backend", 20, "csharp", "aspnet-core", "EF Core", "SQL"),
        Ad(3, "EG", "fullstack", 30, "C#", "Angular", "TypeScript", ".NET"),
        Ad(4, "EG", "fullstack", 40, "Angular", "TypeScript", "GitHub"),
        Ad(5, "EG", "support", 50, "SQL", "Debugging", "Communication"),
        Ad(6, "SA", "backend", 60, "C#", "Web API", "Docker"),
        Ad(7, "SA", "fullstack", 70, "Angular", "C#", "MS SQL"),
        Ad(8, "AE", "backend", 80, "C#", "Entity Framework", "Git", "xUnit"),
        Ad(9, "AE", "support", 90, "T-SQL", "SQL", "Logging"),
        Ad(10, "KW", "backend", 100, "C#", "ASP.NET Core", "REST"),
    ];

    private async Task<HttpClient> FreshAdminAsync()
    {
        using (var scope = factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().JobAds.ExecuteDeleteAsync();
        return (await factory.CreateAdminClientAsync()).Client;
    }

    private static Dictionary<string, (int Count, int Share)> Shares(JsonNode report) =>
        report["skills"]!.AsArray().ToDictionary(s => s!["tag"]!.GetValue<string>(), s => (s!["adCount"]!.GetValue<int>(), s["share"]!.GetValue<int>()));

    [Fact]
    public async Task The_seeder_maps_each_tag_to_its_topics_in_learning_order()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var csharp = await db.SkillTags.Include(t => t.Topics).ThenInclude(l => l.Topic).SingleAsync(t => t.Key == "csharp");
        Assert.Equal(["cs-variables-types", "cs-methods", "cs-collections", "cs-exceptions"],
            csharp.Topics.OrderBy(l => l.Order).Select(l => l.Topic.Slug).ToArray());
        Assert.Contains("C#.NET", csharp.Aliases);
        Assert.Empty(await db.SkillTagTopics.Where(l => l.SkillTag.Key == "communication").ToListAsync());
    }

    [Fact]
    public async Task Import_keeps_the_good_rows_and_explains_each_bad_one()
    {
        var admin = await FreshAdminAsync();
        (await admin.PostAsJsonAsync("/api/admin/job-ads/import", new[] { Ad(100, "EG", "backend", 5, "C#", "SQL") })).EnsureSuccessStatusCode();

        object[] rows =
        [
            Ad(101, "EG", "backend", 3, "C#", "Angular"),                                   // good
            new { title = "No link", country = "EG", source = "LinkedIn", postedAt = Day(3), roleType = "backend", skills = new[] { "C#", "Git" } },
            Ad(100, "EG", "backend", 3, "C#", "Git"),                                       // already imported
            Ad(101, "EG", "backend", 3, "C#", "Git"),                                       // twice in this file
            Ad(102, "EG", "backend", 121, "C#", "Git"),                                     // too old
            Ad(103, "EG", "backend", -2, "C#", "Git"),                                      // in the future
            Ad(104, "EG", "backend", 3, "C#", "C# .NET"),                                   // one skill after normalising
            Ad(105, "Egypt", "backend", 3, "C#", "Git", "Cobol"),                           // unknown country and skill
            Ad(106, "sa", "FULLSTACK", 3, "angular", "typescript"),                         // good, any letter case
        ];
        var result = await Json(await admin.PostAsJsonAsync("/api/admin/job-ads/import", rows));

        Assert.Equal(2, result["imported"]!.GetValue<int>());
        var rejected = result["rejected"]!.AsArray().ToDictionary(r => r!["index"]!.GetValue<int>(), r => string.Join(" ", r!["errors"]!.AsArray().Select(e => e!.GetValue<string>())));
        Assert.Equal([1, 2, 3, 4, 5, 6, 7], rejected.Keys.Order().ToArray());
        Assert.Contains("sourceUrl مطلوب", rejected[1]);
        Assert.Contains("متكرر", rejected[2]);
        Assert.Contains("متكرر", rejected[3]);
        Assert.Contains("أقدم من 120", rejected[4]);
        Assert.Contains("في المستقبل", rejected[5]);
        Assert.Contains("مهارتين", rejected[6]);
        Assert.Contains("Egypt", rejected[7]);
        Assert.Contains("Cobol", rejected[7]);

        using var scope = factory.Services.CreateScope();
        var saved = await scope.ServiceProvider.GetRequiredService<AppDbContext>().JobAds.SingleAsync(a => a.SourceUrl == "https://example.com/jobs/106");
        Assert.Equal(["angular", "typescript"], saved.Skills);
    }

    [Fact]
    public async Task Only_administrators_import()
    {
        var learner = await factory.CreateUserClientAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await learner.PostAsJsonAsync("/api/admin/job-ads/import", Sample)).StatusCode);
    }

    [Fact]
    public async Task The_report_counts_each_tag_once_per_ad_and_filters_by_country_and_role()
    {
        var admin = await FreshAdminAsync();
        var imported = await Json(await admin.PostAsJsonAsync("/api/admin/job-ads/import", Sample));
        Assert.Equal(10, imported["imported"]!.GetValue<int>());
        var visitor = factory.CreateClient();

        var all = await Json(await visitor.GetAsync("/api/market-gap"));
        Assert.Equal(10, all["total"]!.GetValue<int>());
        Assert.Equal(DateTime.UtcNow.AddDays(-100).Date, all["oldestPostedAt"]!.GetValue<DateTime>().Date);
        Assert.Equal(DateTime.UtcNow.AddDays(-10).Date, all["newestPostedAt"]!.GetValue<DateTime>().Date);
        var shares = Shares(all);
        Assert.Equal((7, 70), shares["csharp"]);
        Assert.Equal((5, 50), shares["aspnet-core"]);
        Assert.Equal((3, 30), shares["angular"]);
        Assert.Equal((3, 30), shares["sql-server"]);
        Assert.Equal((3, 30), shares["sql"]);
        Assert.Equal((3, 30), shares["git"]);
        Assert.Equal((2, 20), shares["typescript"]);
        Assert.Equal((2, 20), shares["debugging"]);
        Assert.Equal((1, 10), shares["communication"]);
        Assert.Equal("csharp", all["skills"]![0]!["tag"]!.GetValue<string>());
        var first = all["skills"]![0]!;
        Assert.Equal(1, first["phase"]!["order"]!.GetValue<int>());
        Assert.Equal(4, first["topics"]!.AsArray().Count);
        Assert.Null(all["skills"]!.AsArray().Single(s => s!["tag"]!.GetValue<string>() == "communication")!["phase"]);
        Assert.DoesNotContain("example.com", all.ToJsonString());
        Assert.DoesNotContain("Company", all.ToJsonString());

        var egypt = Shares(await Json(await visitor.GetAsync("/api/market-gap?country=EG")));
        Assert.Equal((3, 60), egypt["csharp"]);
        Assert.Equal((2, 40), egypt["angular"]);
        Assert.Equal((2, 40), egypt["sql"]);

        var backend = await Json(await visitor.GetAsync("/api/market-gap?roleType=backend"));
        Assert.Equal(5, backend["total"]!.GetValue<int>());
        Assert.Equal((5, 100), Shares(backend)["csharp"]);
        Assert.Equal((4, 80), Shares(backend)["aspnet-core"]);
        Assert.Equal((2, 40), Shares(backend)["ef-core"]);

        var egyptBackend = await Json(await visitor.GetAsync("/api/market-gap?country=EG&roleType=backend"));
        Assert.Equal(2, egyptBackend["total"]!.GetValue<int>());
        Assert.Equal((1, 50), Shares(egyptBackend)["sql-server"]);

        var none = await Json(await visitor.GetAsync("/api/market-gap?country=QA"));
        Assert.Equal(0, none["total"]!.GetValue<int>());
        Assert.Empty(none["skills"]!.AsArray());
    }

    [Fact]
    public async Task A_learner_sees_the_top_skills_they_still_have_to_learn_with_the_first_undone_topic()
    {
        var admin = await FreshAdminAsync();
        (await admin.PostAsJsonAsync("/api/admin/job-ads/import", Sample)).EnsureSuccessStatusCode();
        var learner = await factory.CreateUserClientAsync();
        int firstCsharp;
        using (var scope = factory.Services.CreateScope())
            firstCsharp = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Topics.Where(t => t.Slug == "cs-variables-types").Select(t => t.Id).SingleAsync();
        (await learner.PutAsJsonAsync($"/api/topics/{firstCsharp}/progress", new { status = "Completed", knowledge = "Unassessed" })).EnsureSuccessStatusCode();

        var mine = await Json(await learner.GetAsync("/api/market-gap/mine"));
        var items = mine["items"]!.AsArray();
        Assert.Equal(5, items.Count);
        Assert.Equal("csharp", items[0]!["skill"]!["tag"]!.GetValue<string>());
        Assert.NotEqual(firstCsharp, items[0]!["nextTopic"]!["id"]!.GetValue<int>());
        Assert.DoesNotContain(items, i => i!["skill"]!["tag"]!.GetValue<string>() == "communication");
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync("/api/market-gap/mine")).StatusCode);
    }
}
