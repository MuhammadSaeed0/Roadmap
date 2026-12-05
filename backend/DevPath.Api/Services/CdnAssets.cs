using System.Text.RegularExpressions;

namespace DevPath.Api.Services;

/// <summary>
/// The app's code (main-*.js, chunk-*.js, styles-*.css and the fonts under media/) can come from Cloudflare Pages:
/// this host sends about 20 KB/s, the CDN 50 times more. Only index.html changes: its stylesheet, its module preloads
/// and its main script point at Frontend:CdnOrigin. The lazy pages and the fonts follow by themselves, because the
/// bundles import them with addresses relative to their own (./chunk-…, ./media/…). The page itself, the API and the
/// sign-in cookie stay on this site; Monaco and the code runners too (they resolve against the page's address), except
/// that the app downloads the C#, Python and SQL engines' large files from the CDN's copy (core/runners/runner-assets.ts).
///
/// deploy/publish.ps1 uploads the bundles and sets Frontend:CdnOrigin to that upload's own address
/// (https://&lt;id&gt;.&lt;project&gt;.pages.dev), which never changes, so a tab opened before a deploy still finds its files.
/// Empty: everything comes from this site, as before. A browser that couldn't reach the CDN gets the devpath_cdn=off
/// cookie from public/boot.js (or from core/missing-code.ts) and then this site's own copies, for a day.
/// </summary>
public static partial class CdnAssets
{
    public const string OffCookie = "devpath_cdn";

    /// <summary>The CDN's origin (https only), or null when none is set.</summary>
    public static string? Origin(IConfiguration config) =>
        Uri.TryCreate(config["Frontend:CdnOrigin"], UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
            ? uri.GetLeftPart(UriPartial.Authority)
            : null;

    /// <summary>True when this browser couldn't load the bundles from the CDN and asked for this site's copies.</summary>
    public static bool TurnedOff(HttpRequest request) => request.Cookies[OffCookie] == "off";

    /// <summary>Points the hashed bundles named in index.html at the CDN; every other address stays as it is.</summary>
    public static string Render(string html, string origin) => BundleAddress().Replace(html, m => $"{m.Groups[1].Value}{origin}/{m.Groups[2].Value}");

    [GeneratedRegex("""(<(?:link|script)\b[^>]*?\b(?:href|src)=")((?:main|chunk|styles|polyfills)-[\w-]+\.(?:js|css)")""")]
    private static partial Regex BundleAddress();
}
