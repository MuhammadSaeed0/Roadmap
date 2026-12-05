using System.Net;
using System.Text.RegularExpressions;

namespace DevPath.Api.Tests;

/// <summary>
/// Link previews on Facebook, WhatsApp and X come from static Open Graph tags in the Angular index.html (crawlers
/// don't run the app) and the image public/og-image.jpg, which the deployed API must serve without signing in.
/// </summary>
public class SocialPreviewTests : IAsyncLifetime
{
    private static readonly string Frontend = FindFrontend();
    private readonly string _webRoot = Directory.CreateTempSubdirectory("devpath-og-").FullName;
    private HostingTests.WebRootFactory _factory = null!;

    public async Task InitializeAsync()
    {
        File.Copy(Path.Combine(Frontend, "src", "index.html"), Path.Combine(_webRoot, "index.html"));
        File.Copy(Path.Combine(Frontend, "public", "og-image.jpg"), Path.Combine(_webRoot, "og-image.jpg"));
        File.Copy(Path.Combine(Frontend, "public", "og-image-en.jpg"), Path.Combine(_webRoot, "og-image-en.jpg"));
        File.Copy(Path.Combine(Frontend, "public", "robots.txt"), Path.Combine(_webRoot, "robots.txt"));
        File.Copy(Path.Combine(Frontend, "public", "sitemap.xml"), Path.Combine(_webRoot, "sitemap.xml"));
        _factory = new HostingTests.WebRootFactory(_webRoot);
        await _factory.InitializeAsync();
    }

    public async Task DisposeAsync()
    {
        await ((IAsyncLifetime)_factory).DisposeAsync();
        Directory.Delete(_webRoot, recursive: true);
    }

    [Theory]
    [InlineData("/og-image.jpg")]
    [InlineData("/og-image-en.jpg")]
    public async Task The_preview_image_is_public_jpeg_1200_by_630_and_small(string image)
    {
        var response = await _factory.CreateClient().GetAsync(image);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("image/jpeg", response.Content.Headers.ContentType?.MediaType);

        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.True(bytes.Length < 300 * 1024, $"og-image.jpg is {bytes.Length / 1024} KB; keep it under 300 KB");
        Assert.Equal((1200, 630), JpegSize(bytes));
    }

    [Fact]
    public async Task The_home_page_carries_the_open_graph_tags()
    {
        var html = await _factory.CreateClient().GetStringAsync("/");
        string? Meta(string key) =>
            Regex.Match(html, $"<meta (?:property|name)=\"{Regex.Escape(key)}\" content=\"([^\"]*)\"") is { Success: true } m ? m.Groups[1].Value : null;

        foreach (var key in new[] { "og:type", "og:site_name", "og:title", "og:description", "og:url", "og:image", "twitter:card" })
            Assert.False(string.IsNullOrWhiteSpace(Meta(key)), $"missing {key}");
        Assert.Equal("https://dotnetfullstackroadmap.runasp.net/og-image.jpg", Meta("og:image"));
        Assert.Equal("1200", Meta("og:image:width"));
        Assert.Equal("630", Meta("og:image:height"));
        Assert.Equal("ar_EG", Meta("og:locale"));
        Assert.Equal("en_US", Meta("og:locale:alternate"));
        Assert.Equal("summary_large_image", Meta("twitter:card"));
        Assert.Matches(@"[؀-ۿ]", Meta("og:title")!);
        // .NET inside Arabic text needs a left-to-right mark, or the dot shows on the wrong side.
        Assert.Contains("‎.NET", Meta("og:description")!);
        Assert.Equal("مسار المبرمج", Meta("og:site_name"));
    }

    [Fact]
    public async Task The_english_page_uses_one_english_name_and_the_english_image()
    {
        var html = await _factory.CreateClient().GetStringAsync("/?lang=en");
        string? Meta(string key) =>
            Regex.Match(html, $"<meta (?:property|name)=\"{Regex.Escape(key)}\" content=\"([^\"]*)\"") is { Success: true } m ? m.Groups[1].Value : null;
        Assert.Equal("DevPath", Meta("og:site_name"));
        Assert.Equal("https://dotnetfullstackroadmap.runasp.net/og-image-en.jpg", Meta("og:image"));
        Assert.Equal("https://dotnetfullstackroadmap.runasp.net/og-image-en.jpg", Meta("twitter:image"));
        Assert.DoesNotMatch(@"[؀-ۿ]", Meta("og:title")!);
    }

    [Fact]
    public async Task Robots_and_sitemap_are_public_and_list_only_public_pages()
    {
        var client = _factory.CreateClient();
        var robots = await client.GetAsync("/robots.txt");
        Assert.Equal(HttpStatusCode.OK, robots.StatusCode);
        Assert.Equal("text/plain", robots.Content.Headers.ContentType?.MediaType);
        var rules = await robots.Content.ReadAsStringAsync();
        foreach (var allowed in new[] { "Allow: /$", "Allow: /pre-roadmap", "Allow: /roadmap", "Allow: /u/" }) Assert.Contains(allowed, rules);
        foreach (var blocked in new[] { "Disallow: /api/", "Disallow: /topics/", "Disallow: /library", "Disallow: /admin" }) Assert.Contains(blocked, rules);
        // Scripts and styles must stay crawlable, or search engines can't render the public pages.
        Assert.DoesNotContain(rules.Split((char)10), line => line.Trim() == "Disallow: /");
        Assert.Contains("Sitemap: https://dotnetfullstackroadmap.runasp.net/sitemap.xml", rules);

        var sitemap = await client.GetAsync("/sitemap.xml");
        Assert.Equal(HttpStatusCode.OK, sitemap.StatusCode);
        var urls = System.Xml.Linq.XDocument.Parse(await sitemap.Content.ReadAsStringAsync())
            .Descendants(System.Xml.Linq.XName.Get("loc", "http://www.sitemaps.org/schemas/sitemap/0.9")).Select(e => e.Value).ToList();
        Assert.Contains("https://dotnetfullstackroadmap.runasp.net/pre-roadmap", urls);
        // The roadmap itself is public and read-only; lessons (/topics/) still need an account.
        Assert.Contains("https://dotnetfullstackroadmap.runasp.net/roadmap", urls);
        Assert.All(urls, u => Assert.DoesNotContain("/topics/", u));
        Assert.DoesNotContain(rules.Split((char)10), line => line.Trim() == "Disallow: /roadmap");
    }

    private static string? Tag(string html, string key) =>
        Regex.Match(html, $"<meta (?:property|name)=\"{Regex.Escape(key)}\" content=\"([^\"]*)\"") is { Success: true } m ? m.Groups[1].Value : null;

    private async Task<(string Html, HttpResponseMessage Response)> PageAsync(string url, string? acceptLanguage = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (acceptLanguage is not null) request.Headers.TryAddWithoutValidation("Accept-Language", acceptLanguage);
        var response = await _factory.CreateClient().SendAsync(request);
        return (await response.Content.ReadAsStringAsync(), response);
    }

    [Theory]
    [InlineData("/", null, "ar")]                                  // no header: Arabic
    [InlineData("/", "fr-FR,fr;q=0.9", "ar")]                      // neither Arabic nor English: Arabic
    [InlineData("/", "en-US,en;q=0.9", "en")]                      // the browser asks for English
    [InlineData("/", "ar-EG,ar;q=0.9,en;q=0.8", "ar")]
    [InlineData("/", "fr,en;q=0.4,ar;q=0.6", "ar")]                // by quality, not by order
    [InlineData("/?lang=ar", "en-US", "ar")]                      // the link wins over the browser
    [InlineData("/?lang=en", "ar-EG", "en")]
    [InlineData("/pre-roadmap?lang=en", null, "en")]
    [InlineData("/roadmap", null, "ar")]
    [InlineData("/roadmap?lang=en", "ar-EG", "en")]
    [InlineData("/?lang=xx", "en-US", "en")]                       // an unknown value is ignored
    public async Task The_page_and_its_preview_tags_come_in_one_language(string url, string? acceptLanguage, string expected)
    {
        var (html, response) = await PageAsync(url, acceptLanguage);
        Assert.Contains($"<html lang=\"{expected}\" dir=\"{(expected == "ar" ? "rtl" : "ltr")}\">", html);
        Assert.Contains("Accept-Language", response.Headers.Vary);
        var arabic = new Regex("[؀-ۿ]");
        foreach (var key in new[] { "description", "og:title", "og:description", "twitter:title", "twitter:description" })
        {
            var value = Tag(html, key);
            Assert.False(string.IsNullOrEmpty(value), key);
            Assert.Equal(expected == "ar", arabic.IsMatch(value!));
        }
        Assert.Equal(expected == "ar" ? "ar_EG" : "en_US", Tag(html, "og:locale"));
        Assert.Equal(expected == "ar" ? "en_US" : "ar_EG", Tag(html, "og:locale:alternate"));
        var title = Regex.Match(html, "<title>([^<]*)</title>").Groups[1].Value;
        Assert.Equal(expected == "ar", arabic.IsMatch(title));
    }

    [Theory]
    [InlineData("/roadmap", "ar", "14 مرحلة")]
    [InlineData("/roadmap/?lang=en", "en", "14 phases")]
    public async Task The_public_roadmap_has_its_own_title_and_description(string url, string lang, string expected)
    {
        var (html, _) = await PageAsync(url);
        var title = Regex.Match(html, "<title>([^<]*)</title>").Groups[1].Value;
        Assert.Contains(expected, title);
        foreach (var key in new[] { "description", "og:title", "og:description", "twitter:title" })
            Assert.Contains(lang == "ar" ? "مرحلة" : "phases", Tag(html, key)!);
        if (lang == "ar") Assert.Contains("‎.NET", title);

        // The front page keeps its own words.
        var (home, _) = await PageAsync(lang == "ar" ? "/" : "/?lang=en");
        Assert.DoesNotContain(expected, Regex.Match(home, "<title>([^<]*)</title>").Groups[1].Value);
    }

    [Theory]
    [InlineData("/about", "ar", "من نحن")]
    [InlineData("/about?lang=en", "en", "About")]
    [InlineData("/privacy", "ar", "سياسة الخصوصية")]
    [InlineData("/privacy?lang=en", "en", "Privacy policy")]
    [InlineData("/terms", "ar", "شروط الاستخدام")]
    [InlineData("/terms?lang=en", "en", "Terms of use")]
    public async Task The_trust_pages_have_their_own_title(string url, string lang, string expected)
    {
        var (html, _) = await PageAsync(url);
        Assert.Contains($"<html lang=\"{lang}\"", html);
        Assert.Contains(expected, Regex.Match(html, "<title>([^<]*)</title>").Groups[1].Value);
        Assert.Contains(expected, Tag(html, "og:title")!);
    }

    [Fact]
    public async Task Every_page_carries_the_menu_switches()
    {
        var (html, _) = await PageAsync("/roadmap");
        Assert.Contains("id=\"site-features\"", html);
    }

    [Fact]
    public async Task The_numbers_are_counted_from_the_database_and_agree_everywhere()
    {
        var client = _factory.CreateClient();
        var stats = System.Text.Json.Nodes.JsonNode.Parse(await client.GetStringAsync("/api/site-stats"))!;
        int N(string key) => stats[key]!.GetValue<int>();

        // Phases and topics are those of the published roadmap.
        var tracks = System.Text.Json.Nodes.JsonNode.Parse(await client.GetStringAsync("/api/tracks"))!["tracks"]!.AsArray();
        var phaseIds = tracks.First(t => !t!["isDraft"]!.GetValue<bool>())!["phaseIds"]!.AsArray().Select(i => i!.GetValue<int>()).ToHashSet();
        var catalog = System.Text.Json.Nodes.JsonNode.Parse(await client.GetStringAsync("/api/catalog"))!["phases"]!.AsArray();
        Assert.Equal(phaseIds.Count, N("phases"));
        Assert.Equal(catalog.Where(p => phaseIds.Contains(p!["id"]!.GetValue<int>())).Sum(p => p!["topics"]!.AsArray().Count), N("topics"));
        foreach (var key in new[] { "exercises", "challenges", "projects", "interviewQuestions", "videos" }) Assert.True(N(key) > 0, key);
        Assert.True(N("challenges") <= N("exercises"));

        foreach (var url in new[] { "/", "/?lang=en" })
        {
            var (html, _) = await PageAsync(url);
            Assert.Contains("id=\"site-stats\"", html);
            Assert.Contains($"{N("topics")}", Tag(html, "description")!);
            Assert.Contains($"{N("interviewQuestions")}", Tag(html, "og:description")!);
            Assert.Contains($"{N("videos")}", Tag(html, "og:description")!);
            Assert.Contains($"{N("phases")}", Tag(html, "og:image:alt")!);
            foreach (var key in new[] { "description", "og:description", "twitter:description", "og:image:alt", "og:title" })
            {
                Assert.DoesNotContain("{", Tag(html, key)!);
                Assert.DoesNotContain("500", Tag(html, key)!);
                Assert.DoesNotContain("+", Tag(html, key)!);
            }
        }
    }

    [Theory]
    [InlineData("/", "ar")]
    [InlineData("/", "en")]
    [InlineData("/roadmap", "ar")]
    [InlineData("/roadmap", "en")]
    public async Task Without_the_numbers_the_texts_carry_none(string path, string lang)
    {
        var index = await File.ReadAllTextAsync(Path.Combine(_webRoot, "index.html"));
        var html = DevPath.Api.Services.PageLanguage.Apply(index, lang, null, path, stats: null);
        var title = Regex.Match(html, "<title>([^<]*)</title>").Groups[1].Value;
        foreach (var text in new[] { title, Tag(html, "description")!, Tag(html, "og:description")!, Tag(html, "og:title")!, Tag(html, "og:image:alt")! })
        {
            Assert.False(string.IsNullOrWhiteSpace(text));
            Assert.DoesNotMatch(@"[{}0-9]", text);
            Assert.DoesNotContain("  ", text);
        }
    }

    [Fact]
    public void Accept_language_picks_the_first_of_arabic_or_english()
    {
        Assert.Equal("ar", DevPath.Api.Services.PageLanguage.FromAcceptLanguage("ar"));
        Assert.Equal("en", DevPath.Api.Services.PageLanguage.FromAcceptLanguage("de-DE, en-GB;q=0.8, ar;q=0.7"));
        Assert.Equal("ar", DevPath.Api.Services.PageLanguage.FromAcceptLanguage("en;q=0, ar-SA"));
        Assert.Null(DevPath.Api.Services.PageLanguage.FromAcceptLanguage("de, fr"));
        Assert.Null(DevPath.Api.Services.PageLanguage.FromAcceptLanguage(""));
    }

    /// <summary>Width and height from the first start-of-frame marker of a JPEG.</summary>
    private static (int Width, int Height) JpegSize(byte[] b)
    {
        for (var i = 2; i + 8 < b.Length;)
        {
            if (b[i] != 0xFF) { i++; continue; }
            var marker = b[i + 1];
            var length = (b[i + 2] << 8) | b[i + 3];
            if (marker is >= 0xC0 and <= 0xCF and not 0xC4 and not 0xC8 and not 0xCC)
                return ((b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]);
            i += 2 + length;
        }
        throw new InvalidDataException("No JPEG frame header found.");
    }

    private static string FindFrontend()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var candidate = Path.Combine(dir.FullName, "frontend");
            if (File.Exists(Path.Combine(candidate, "src", "index.html"))) return candidate;
        }
        throw new DirectoryNotFoundException("frontend/ not found above the test output folder.");
    }
}
