using System.Net;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;

namespace DevPath.Api.Tests;

/// <summary>
/// With Frontend:CdnOrigin set, index.html names the CDN's copies of the bundles and the content security policy allows
/// that origin; a browser that couldn't reach it (cookie devpath_cdn=off) gets this site's own copies (Services/CdnAssets.cs).
/// </summary>
public class CdnTests : IAsyncLifetime
{
    private const string Cdn = "https://abc123.devpath-cdn.pages.dev";
    private const string Index =
        """
        <!doctype html><html><head><link rel="icon" type="image/svg+xml" href="favicon.svg"><script src="boot.js"></script>
        <link rel="stylesheet" href="styles-Y6SZIKPP.css"></head><body><app-root></app-root>
        <link rel="modulepreload" href="chunk-Da4-SChG.js"><script src="main-RCZ7K45X.js" type="module"></script></body></html>
        """;

    private readonly string _webRoot = Directory.CreateTempSubdirectory("devpath-cdn-").FullName;
    private CdnFactory _factory = null!;

    public async Task InitializeAsync()
    {
        await File.WriteAllTextAsync(Path.Combine(_webRoot, "index.html"), Index);
        _factory = new CdnFactory(_webRoot, Cdn + "/");
        await _factory.InitializeAsync();
    }

    public async Task DisposeAsync()
    {
        await ((IAsyncLifetime)_factory).DisposeAsync();
        Directory.Delete(_webRoot, recursive: true);
    }

    [Fact]
    public async Task The_bundles_come_from_the_cdn_and_everything_else_from_this_site()
    {
        var response = await _factory.CreateClient().GetAsync("/roadmap");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var html = await response.Content.ReadAsStringAsync();
        Assert.Contains($"""href="{Cdn}/styles-Y6SZIKPP.css" """.TrimEnd(), html);
        Assert.Contains($"""href="{Cdn}/chunk-Da4-SChG.js" """.TrimEnd(), html);
        Assert.Contains($"""src="{Cdn}/main-RCZ7K45X.js" """.TrimEnd(), html);
        Assert.Contains("""src="boot.js" """.TrimEnd(), html);       // the early script stays here: it is the fallback
        Assert.Contains("""href="favicon.svg" """.TrimEnd(), html);

        var csp = response.Headers.GetValues("Content-Security-Policy").Single();
        Assert.Contains($"script-src 'self' {Cdn};", csp);
        Assert.Contains($"font-src 'self' data: {Cdn};", csp);
        Assert.Contains($"connect-src 'self' {Cdn};", csp);         // the C# engine's files (core/runners/runner-assets.ts)
    }

    [Fact]
    public async Task A_browser_that_could_not_reach_the_cdn_gets_this_sites_copies()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/roadmap");
        request.Headers.Add("Cookie", $"{CdnAssets.OffCookie}=off");
        var html = await (await _factory.CreateClient().SendAsync(request)).Content.ReadAsStringAsync();
        Assert.DoesNotContain(Cdn, html);
        Assert.Contains("""src="main-RCZ7K45X.js" """.TrimEnd(), html);
    }

    [Theory]
    [InlineData("")]
    [InlineData("http://insecure.example")]
    [InlineData("not a url")]
    public void Without_an_https_cdn_nothing_changes(string setting)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Frontend:CdnOrigin"] = setting }).Build();
        Assert.Null(CdnAssets.Origin(config));
    }

    internal sealed class CdnFactory(string webRoot, string cdn) : ApiFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseWebRoot(webRoot);
            builder.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(new Dictionary<string, string?> { ["Frontend:CdnOrigin"] = cdn }));
        }
    }
}
