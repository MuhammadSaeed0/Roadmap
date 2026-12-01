using System.Text.RegularExpressions;

namespace DevPath.Api.Middleware;

/// <summary>
/// One Cache-Control rule for every static file, whether it is sent as is or as its Brotli copy.
/// </summary>
public static partial class StaticCaching
{
    public const string Immutable = "public, max-age=31536000, immutable";

    /// <summary>
    /// HTML names the current bundles, so the browser checks it on every visit or it keeps running an old release.
    /// Bundles, fonts, the runtimes under _framework and Monaco's files carry a content hash in their name, so a
    /// browser may keep them for a year; anything else is kept for an hour. Returns null for "no header".
    /// </summary>
    public static string? For(string path, string? otherwise = null)
    {
        if (path.EndsWith(".html", StringComparison.OrdinalIgnoreCase)) return "no-cache";
        if (path.Contains("/_framework/", StringComparison.Ordinal) || path.Contains("/monaco/vs/assets/", StringComparison.Ordinal)
            || HashedName().IsMatch(path))
            return Immutable;
        return otherwise;
    }

    // main-XXXXXXXX.js, chunk-XXXXXXXX.js, styles-XXXXXXXX.css, media/font-XXXXXXXX.woff2 …
    [GeneratedRegex(@"-[A-Za-z0-9_-]{8}\.(js|css|woff2?|ttf)$")]
    private static partial Regex HashedName();
}
