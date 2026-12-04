using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace DevPath.Api.Tests;

/// <summary>
/// The /videos page loads an outline first (phases, topics and counts, no videos), then one phase's videos when the
/// phase is opened, and searches on the server. Each test runs as a new account.
/// </summary>
public class VideoLibraryPagingTests(ApiFactory factory) : IClassFixture<ApiFactory>, IAsyncLifetime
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

    private static IEnumerable<JsonNode> Topics(JsonNode phases) => phases.AsArray().SelectMany(p => p!["topics"]!.AsArray()).Select(t => t!);

    [Fact]
    public async Task The_outline_counts_match_the_full_library_without_sending_videos()
    {
        var full = await Json("/api/videos/library?all=true");
        var outline = await Json("/api/videos/library/outline?all=true");
        foreach (var key in new[] { "englishCount", "arabicCount", "watchedCount" })
            Assert.Equal(full[key]!.GetValue<int>(), outline[key]!.GetValue<int>());
        Assert.Equal(full["phases"]!.AsArray().Select(p => p!["id"]!.GetValue<int>()), outline["phases"]!.AsArray().Select(p => p!["id"]!.GetValue<int>()));

        var fullTopics = Topics(full["phases"]!).ToDictionary(t => t["id"]!.GetValue<int>());
        foreach (var t in Topics(outline["phases"]!))
        {
            var videos = fullTopics[t["id"]!.GetValue<int>()]["videos"]!.AsArray();
            Assert.Equal(videos.Count(v => v!["language"]!.GetValue<string>() == "Arabic"), t["arabic"]!.GetValue<int>());
            Assert.Equal(videos.Count(v => v!["language"]!.GetValue<string>() == "English"), t["english"]!.GetValue<int>());
        }
        Assert.DoesNotContain("videoId", outline.ToJsonString());
    }

    [Fact]
    public async Task A_phase_holds_the_same_topics_and_videos_as_the_full_library()
    {
        var full = await Json("/api/videos/library?all=true");
        var phase = full["phases"]!.AsArray()[0]!;
        var loaded = await Json($"/api/videos/library/phases/{phase["id"]!.GetValue<int>()}?all=true");
        Assert.Equal(phase["topics"]!.ToJsonString(), loaded.ToJsonString());
        Assert.Empty((await Json("/api/videos/library/phases/999999?all=true")).AsArray());
    }

    [Fact]
    public async Task Search_ignores_case_and_matches_topics_titles_and_channels()
    {
        var full = await Json("/api/videos/library?all=true");
        var video = Topics(full["phases"]!).SelectMany(t => t["videos"]!.AsArray()).First()!;
        var word = video["title"]!.GetValue<string>().Split(' ', StringSplitOptions.RemoveEmptyEntries).OrderByDescending(w => w.Length).First();
        var found = await Json($"/api/videos/library/search?all=true&q={Uri.EscapeDataString(word.ToUpperInvariant())}");
        Assert.Contains(Topics(found).SelectMany(t => t["videos"]!.AsArray()), v => v!["videoId"]!.GetValue<string>() == video["videoId"]!.GetValue<string>());
        Assert.Empty((await Json("/api/videos/library/search?all=true&q=%20")).AsArray());
    }

    [Fact]
    public async Task Watched_and_saved_flags_show_in_the_phase_and_the_outline()
    {
        var full = await Json("/api/videos/library?all=true");
        var phase = full["phases"]!.AsArray()[0]!;
        var topic = phase["topics"]!.AsArray()[0]!;
        var videoId = topic["videos"]!.AsArray()[0]!["videoId"]!.GetValue<string>();
        var put = await _client.PutAsJsonAsync($"/api/videos/{videoId}/progress", new { topicId = topic["id"]!.GetValue<int>(), isWatched = true, isBookmarked = true });
        Assert.True(put.IsSuccessStatusCode);

        var loaded = await Json($"/api/videos/library/phases/{phase["id"]!.GetValue<int>()}?all=true");
        var v = loaded.AsArray().SelectMany(t => t!["videos"]!.AsArray()).First(x => x!["videoId"]!.GetValue<string>() == videoId)!;
        Assert.True(v["isWatched"]!.GetValue<bool>());
        Assert.True(v["isBookmarked"]!.GetValue<bool>());
        var outline = await Json("/api/videos/library/outline?all=true");
        Assert.True(outline["watchedCount"]!.GetValue<int>() >= 1);
        Assert.True(Topics(outline["phases"]!).First(t => t["id"]!.GetValue<int>() == topic["id"]!.GetValue<int>())["watched"]!.GetValue<int>() >= 1);
    }
}
