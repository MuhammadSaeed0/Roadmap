using DevPath.Api.Services;
using Microsoft.Extensions.Configuration;

namespace DevPath.Api.Tests;

/// <summary>The menu switches for optional pages: off unless the configuration turns them on.</summary>
public class SiteFeaturesTests
{
    private static IConfiguration Config(params (string Key, string Value)[] values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values.ToDictionary(v => v.Key, v => (string?)v.Value)).Build();

    private const string Page = "<html><head><title>x</title></head><body></body></html>";

    [Fact]
    public void Both_pages_are_off_by_default()
    {
        var html = SiteFeatures.Render(Page, Config());
        Assert.Contains("<script type=\"application/json\" id=\"site-features\">{\"discussions\":false,\"reviews\":false}</script></head>", html);
    }

    [Fact]
    public void Configuration_turns_a_page_back_on()
    {
        var html = SiteFeatures.Render(Page, Config(("Features:Discussions", "true")));
        Assert.Contains("{\"discussions\":true,\"reviews\":false}", html);
    }

    [Fact]
    public void The_shipped_settings_keep_both_pages_off()
    {
        var settings = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
        var flags = SiteFeatures.From(new ConfigurationBuilder().AddJsonFile(settings).Build());
        Assert.Equal(new SiteFeatures.Flags(false, false), flags);
    }
}
