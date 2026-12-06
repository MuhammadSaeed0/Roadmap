using System.Text.Json;

namespace DevPath.Api.Services;

/// <summary>
/// Optional pages that the app's menus list only when they are switched on, from the "Features" section of the
/// configuration (appsettings.json, or an environment variable such as Features__Discussions=true).
/// The routes stay reachable either way; only the menu entries follow these switches.
/// The values are written into index.html, so the app knows them before its first request
/// (read by frontend/src/app/core/features.service.ts).
/// Community:Links lists the invitation links of the learners' WhatsApp and Telegram groups, shown in that order on
/// /discussions while Discussions is off (empty: the page says the group opens soon).
/// MarketGap is the job-market gap report (/market-gap, the career-tab card, the shares on /jobs): parked on 2026-12-07,
/// its code and API kept for later; while it is off the app hides it everywhere and its route does not open.
/// </summary>
public static class SiteFeatures
{
    /// <summary>The most group links the page shows.</summary>
    public const int MaxLinks = 4;

    public sealed record Flags(bool Discussions, bool Reviews, IReadOnlyList<string> CommunityLinks, bool MarketGap = false);

    public static Flags From(IConfiguration configuration) => new(
        configuration.GetValue("Features:Discussions", false),
        configuration.GetValue("Features:Reviews", false),
        GroupLinks(configuration.GetSection("Community:Links").GetChildren().Select(c => c.Value)),
        configuration.GetValue("Features:MarketGap", false));

    private static IReadOnlyList<string> GroupLinks(IEnumerable<string?> values) =>
        values.Select(GroupLink).OfType<string>().Distinct().Take(MaxLinks).ToList();

    /// <summary>
    /// A group link as the page shows it: always https (an http link is upgraded), without the query string and
    /// fragment, which in a copied invitation only carry tracking (?s=cl&amp;p=a). Anything else is dropped.
    /// </summary>
    public static string? GroupLink(string? value)
    {
        if (!Uri.TryCreate(value?.Trim(), UriKind.Absolute, out var uri)) return null;
        if (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp) return null;
        if (uri.UserInfo.Length > 0) return null;
        return new UriBuilder(uri) { Scheme = Uri.UriSchemeHttps, Port = -1, Query = "", Fragment = "" }.Uri.AbsoluteUri;
    }

    public static string Render(string indexHtml, IConfiguration configuration)
    {
        var flags = From(configuration);
        var json = JsonSerializer.Serialize(new
        {
            discussions = flags.Discussions,
            reviews = flags.Reviews,
            communityLinks = flags.CommunityLinks,
            marketGap = flags.MarketGap,
        });
        var script = $"<script type=\"application/json\" id=\"site-features\">{json}</script>";
        var headEnd = indexHtml.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return headEnd >= 0 ? indexHtml.Insert(headEnd, script) : indexHtml;
    }
}
