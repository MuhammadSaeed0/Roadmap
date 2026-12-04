using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace DevPath.Api.Tests;

/// <summary>
/// The /interviews page loads its questions a page at a time: counters, pages, server search, and the mock
/// interview's brief list. Each test runs as a new account.
/// </summary>
public class InterviewPagingTests(ApiFactory factory) : IClassFixture<ApiFactory>, IAsyncLifetime
{
    private HttpClient _client = null!;

    public async Task InitializeAsync() => _client = await factory.CreateUserClientAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private async Task<JsonNode> Json(string url)
    {
        var response = await _client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    }

    private static List<int> Ids(JsonNode list) => list.AsArray().Select(q => q!["id"]!.GetValue<int>()).ToList();

    [Fact]
    public async Task Counts_match_the_full_list_without_sending_the_questions()
    {
        var full = await Json("/api/interviews");
        var counts = await Json("/api/interviews/counts");
        Assert.Equal(full["categories"]!.ToJsonString(), counts.ToJsonString());
        Assert.True(counts.ToJsonString().Length < 5_000);
    }

    [Fact]
    public async Task Pages_hold_twenty_questions_in_the_full_list_order_and_add_up_to_it()
    {
        var full = Ids((await Json("/api/interviews?category=CSharp"))["questions"]!);
        var first = await Json("/api/interviews/page?category=CSharp");
        Assert.Equal(20, first["items"]!.AsArray().Count);
        Assert.Equal(full.Count, first["totalCount"]!.GetValue<int>());
        Assert.NotEmpty(first["topics"]!.AsArray());

        var paged = new List<int>();
        for (var page = 1; paged.Count < full.Count; page++)
        {
            var next = await Json($"/api/interviews/page?category=CSharp&page={page}");
            if (page > 1) Assert.Null(next["topics"]);
            paged.AddRange(Ids(next["items"]!));
        }
        Assert.Equal(full, paged);
    }

    [Fact]
    public async Task Search_topic_and_difficulty_are_applied_on_the_server()
    {
        var all = (await Json("/api/interviews"))["questions"]!.AsArray();
        var sample = all.First(q => q!["category"]!.GetValue<string>() == "SqlServer")!;
        var word = sample["questionEn"]!.GetValue<string>().Split(' ').OrderByDescending(w => w.Length).First().ToUpperInvariant();

        var found = await Json($"/api/interviews/page?q={Uri.EscapeDataString(word)}&pageSize=50");
        Assert.Contains(sample["id"]!.GetValue<int>(), Ids(found["items"]!));
        Assert.All(found["items"]!.AsArray(), q => Assert.Contains(word.ToLowerInvariant(),
            string.Join(' ', new[] { "questionEn", "questionAr", "topicTitleEn", "topicTitleAr" }.Select(f => q![f]!.GetValue<string>())).ToLowerInvariant()));

        var topicId = sample["topicId"]!.GetValue<int>();
        var level = sample["difficulty"]!.GetValue<string>();
        var narrowed = await Json($"/api/interviews/page?topicId={topicId}&difficulty={level}&pageSize=50");
        Assert.All(narrowed["items"]!.AsArray(), q =>
        {
            Assert.Equal(topicId, q!["topicId"]!.GetValue<int>());
            Assert.Equal(level, q["difficulty"]!.GetValue<string>());
        });

        var none = await Json("/api/interviews/page?q=zzzqqqxxx");
        Assert.Equal(0, none["totalCount"]!.GetValue<int>());
    }

    [Fact]
    public async Task Rating_filter_and_counters_follow_the_accounts_ratings()
    {
        var first = (await Json("/api/interviews/page?category=Angular&pageSize=1"))["items"]![0]!;
        var id = first["id"]!.GetValue<int>();
        Assert.Equal(HttpStatusCode.OK, (await _client.PutAsJsonAsync($"/api/interviews/{id}/progress", new { rating = "Confident" })).StatusCode);

        var confident = await Json("/api/interviews/page?rating=Confident");
        Assert.Equal([id], Ids(confident["items"]!));
        var counts = (await Json("/api/interviews/counts")).AsArray();
        Assert.Equal(1, counts.Single(c => c!["category"]!.GetValue<string>() == "Angular")!["confident"]!.GetValue<int>());
    }

    [Fact]
    public async Task Mock_interview_reads_a_brief_list_and_then_only_the_picked_questions()
    {
        var full = (await Json("/api/interviews"))["questions"]!.AsArray();
        var brief = (await Json("/api/interviews/brief")).AsArray();
        Assert.Equal(full.Count, brief.Count);
        Assert.Equal(["category", "difficulty", "id"], brief[0]!.AsObject().Select(p => p.Key).Order());

        var picked = Ids(brief).Skip(5).Take(3).Reverse().ToList();
        var questions = await Json("/api/interviews/by-ids?" + string.Join('&', picked.Select(i => "ids=" + i)));
        Assert.Equal(picked, Ids(questions));
        Assert.False(string.IsNullOrEmpty(questions[0]!["answerEn"]!.GetValue<string>()));
    }

    [Fact]
    public async Task Page_size_is_capped()
    {
        var page = await Json("/api/interviews/page?pageSize=500");
        Assert.Equal(50, page["pageSize"]!.GetValue<int>());
        Assert.Equal(50, page["items"]!.AsArray().Count);
    }
}
