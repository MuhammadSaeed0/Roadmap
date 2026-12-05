using System.Text.Json;

namespace DevPath.Api.Services;

/// <summary>
/// Optional pages that the app's menus list only when they are switched on, from the "Features" section of the
/// configuration (appsettings.json, or an environment variable such as Features__Discussions=true).
/// The routes stay reachable either way; only the menu entries follow these switches.
/// The values are written into index.html, so the app knows them before its first request
/// (read by frontend/src/app/core/features.service.ts).
/// Community:GroupUrl is the invitation link of the learners' Telegram or WhatsApp group, shown on /discussions while
/// Discussions is off (https only; empty: the page says the group opens soon).
/// </summary>
public static class SiteFeatures
{
    public sealed record Flags(bool Discussions, bool Reviews, string? CommunityUrl = null);

    public static Flags From(IConfiguration configuration) => new(
        configuration.GetValue("Features:Discussions", false),
        configuration.GetValue("Features:Reviews", false),
        GroupUrl(configuration["Community:GroupUrl"]));

    /// <summary>The group's link when it is an https address, else null.</summary>
    private static string? GroupUrl(string? value) =>
        Uri.TryCreate(value?.Trim(), UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps ? uri.AbsoluteUri : null;

    public static string Render(string indexHtml, IConfiguration configuration)
    {
        var flags = From(configuration);
        var json = JsonSerializer.Serialize(new { discussions = flags.Discussions, reviews = flags.Reviews, communityUrl = flags.CommunityUrl });
        var script = $"<script type=\"application/json\" id=\"site-features\">{json}</script>";
        var headEnd = indexHtml.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return headEnd >= 0 ? indexHtml.Insert(headEnd, script) : indexHtml;
    }
}
