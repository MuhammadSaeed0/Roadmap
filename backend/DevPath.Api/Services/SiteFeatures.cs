using System.Text.Json;

namespace DevPath.Api.Services;

/// <summary>
/// Optional pages that the app's menus list only when they are switched on, from the "Features" section of the
/// configuration (appsettings.json, or an environment variable such as Features__Discussions=true).
/// The routes stay reachable either way; only the menu entries follow these switches.
/// The values are written into index.html, so the app knows them before its first request
/// (read by frontend/src/app/core/features.service.ts).
/// </summary>
public static class SiteFeatures
{
    public sealed record Flags(bool Discussions, bool Reviews);

    public static Flags From(IConfiguration configuration) => new(
        configuration.GetValue("Features:Discussions", false),
        configuration.GetValue("Features:Reviews", false));

    public static string Render(string indexHtml, IConfiguration configuration)
    {
        var flags = From(configuration);
        var json = JsonSerializer.Serialize(new { discussions = flags.Discussions, reviews = flags.Reviews });
        var script = $"<script type=\"application/json\" id=\"site-features\">{json}</script>";
        var headEnd = indexHtml.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return headEnd >= 0 ? indexHtml.Insert(headEnd, script) : indexHtml;
    }
}
