using DevPath.Api.Services;
using Microsoft.Extensions.Configuration;

namespace DevPath.Api.Tests;

/// <summary>The menu switches for optional pages: off unless the configuration turns them on.</summary>
public class SiteFeaturesTests
{
    private static IConfiguration Config(params (string Key, string Value)[] values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values.ToDictionary(v => v.Key, v => (string?)v.Value)).Build();

    private static IConfiguration Links(params string[] links) =>
        Config(links.Select((link, i) => ($"Community:Links:{i}", link)).ToArray());

    private const string Page = "<html><head><title>x</title></head><body></body></html>";

    [Fact]
    public void Both_pages_are_off_by_default()
    {
        var html = SiteFeatures.Render(Page, Config());
        Assert.Contains("<script type=\"application/json\" id=\"site-features\">{\"discussions\":false,\"reviews\":false,\"communityLinks\":[],\"marketGap\":false}</script></head>", html);
    }

    [Fact]
    public void Configuration_turns_a_page_back_on()
    {
        var html = SiteFeatures.Render(Page, Config(("Features:Discussions", "true")));
        Assert.Contains("{\"discussions\":true,\"reviews\":false,\"communityLinks\":[],\"marketGap\":false}", html);
    }

    [Fact]
    public void The_shipped_settings_keep_discussions_off_turn_reviews_on_and_list_the_whatsapp_then_the_telegram_group()
    {
        var settings = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
        var flags = SiteFeatures.From(new ConfigurationBuilder().AddJsonFile(settings).Build());
        Assert.False(flags.Discussions);
        Assert.True(flags.Reviews);
        Assert.False(flags.MarketGap);
        Assert.Collection(flags.CommunityLinks,
            link => Assert.StartsWith("https://chat.whatsapp.com/", link),
            link => Assert.StartsWith("https://t.me/", link));
    }

    [Theory]
    [InlineData("https://t.me/+AbCdEf123", "https://t.me/+AbCdEf123")]
    [InlineData(" https://chat.whatsapp.com/AbC123 ", "https://chat.whatsapp.com/AbC123")]
    [InlineData("http://t.me/+AbCdEf123", "https://t.me/+AbCdEf123")]
    [InlineData("https://chat.whatsapp.com/AbC123?s=cl&p=a&iam=2", "https://chat.whatsapp.com/AbC123")]
    [InlineData("https://t.me/+AbC#join", "https://t.me/+AbC")]
    [InlineData("https://user:secret@t.me/x", null)]
    [InlineData("javascript:alert(1)", null)]
    [InlineData("ftp://t.me/x", null)]
    [InlineData("t.me/x", null)]
    [InlineData("", null)]
    public void A_group_link_is_kept_as_an_https_address_without_tracking(string setting, string? expected) =>
        Assert.Equal(expected, SiteFeatures.GroupLink(setting));

    [Fact]
    public void Links_keep_their_order_and_drop_bad_and_repeated_ones()
    {
        var flags = SiteFeatures.From(Links(
            "https://chat.whatsapp.com/A?s=cl", "javascript:alert(1)", "http://t.me/+B", "https://chat.whatsapp.com/A"));
        Assert.Equal(["https://chat.whatsapp.com/A", "https://t.me/+B"], flags.CommunityLinks);
    }

    [Fact]
    public void At_most_four_links_are_shown()
    {
        var flags = SiteFeatures.From(Links(Enumerable.Range(1, 6).Select(i => $"https://t.me/g{i}").ToArray()));
        Assert.Equal(SiteFeatures.MaxLinks, flags.CommunityLinks.Count);
    }

    [Fact]
    public void A_group_link_cannot_break_out_of_the_script_tag()
    {
        var html = SiteFeatures.Render(Page, Links("https://t.me/x</script><script>alert(1)</script>"));
        Assert.DoesNotContain("<script>alert", html);
        Assert.Equal(2, html.Split("</script>").Length); // the features script is the only one, and it ends once
    }
}
