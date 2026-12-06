using System.Net;
using System.Text;

namespace DevPath.Api.Services;

/// <summary>
/// The pages anyone can read without an account, and the only ones search engines are pointed at: /sitemap.xml lists
/// them, and their index.html gets a canonical link and hreflang alternates. Pages behind sign-in are left out (the
/// owner's choice, 2026-12-05: list only what is really public). Keep in step with the routes that have no guard in
/// frontend/src/app/app.routes.ts and with public/robots.txt.
///
/// Languages are told apart by ?lang=: ?lang=ar is the Arabic page, ?lang=en the English one, and the address without
/// it (which opens in Arabic, see <see cref="PageLanguage"/>) is x-default. Each address is its own canonical, so
/// ?lang=ar stays ?lang=ar: the app reads the parameter on load and the language toggle keeps it in step
/// (core/i18n/i18n.service.ts), and sign-in's returnUrl carries it back unchanged.
/// </summary>
public static class PublicPages
{
    public sealed record Page(string Path, string ChangeFrequency, string Priority);

    public static readonly IReadOnlyList<Page> All =
    [
        new("/", "weekly", "1.0"),
        new("/pre-roadmap", "monthly", "0.9"),
        new("/roadmap", "monthly", "0.9"),
        new("/faq", "monthly", "0.7"),
        new("/jobs", "monthly", "0.7"),
        // "/market-gap" comes back here when Features:MarketGap is switched on again (SiteFeatures.cs).
        new("/deploy", "monthly", "0.6"),
        new("/showcase", "weekly", "0.5"),
        new("/interview-experiences", "weekly", "0.6"),
        new("/sign-up", "yearly", "0.5"),
        new("/about", "yearly", "0.4"),
        new("/privacy", "yearly", "0.2"),
        new("/terms", "yearly", "0.2"),
    ];

    private static readonly HashSet<string> Paths = All.Select(p => p.Path).ToHashSet(StringComparer.OrdinalIgnoreCase);

    /// <summary>The page's path in the list's spelling ("/faq/" → "/faq"), or null when it isn't a public page.</summary>
    public static string? Find(string? path)
    {
        if (string.IsNullOrEmpty(path)) return null;
        var trimmed = path.Length > 1 ? path.TrimEnd('/') : path;
        return Paths.TryGetValue(trimmed, out var known) ? known : null;
    }

    /// <summary>The address of a page in a language; null: the address without ?lang= (x-default).</summary>
    public static string Url(string baseUrl, string path, string? lang) => lang is null ? $"{baseUrl}{path}" : $"{baseUrl}{path}?lang={lang}";

    /// <summary>
    /// The canonical link and the hreflang alternates for a public page, written before &lt;/head&gt;. The canonical is
    /// the address asked for: with ?lang=ar|en when the request had it, without when it didn't.
    /// </summary>
    public static string Render(string html, string baseUrl, string path, string? requestedLang)
    {
        string E(string s) => WebUtility.HtmlEncode(s);
        var links = new StringBuilder()
            .Append($"<link rel=\"canonical\" href=\"{E(Url(baseUrl, path, requestedLang))}\">\n")
            .Append($"  <link rel=\"alternate\" hreflang=\"ar\" href=\"{E(Url(baseUrl, path, PageLanguage.Arabic))}\">\n")
            .Append($"  <link rel=\"alternate\" hreflang=\"en\" href=\"{E(Url(baseUrl, path, PageLanguage.English))}\">\n")
            .Append($"  <link rel=\"alternate\" hreflang=\"x-default\" href=\"{E(Url(baseUrl, path, null))}\">\n");
        var at = html.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return at < 0 ? html : html.Insert(at, "  " + links);
    }

    /// <summary>The sitemap: each public page in Arabic and in English, each entry naming both and x-default.</summary>
    public static string Sitemap(string baseUrl)
    {
        string E(string s) => WebUtility.HtmlEncode(s);
        var xml = new StringBuilder()
            .Append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
            .Append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n");
        foreach (var page in All)
        {
            foreach (var lang in new[] { PageLanguage.Arabic, PageLanguage.English })
            {
                xml.Append("  <url>\n")
                    .Append($"    <loc>{E(Url(baseUrl, page.Path, lang))}</loc>\n")
                    .Append($"    <xhtml:link rel=\"alternate\" hreflang=\"ar\" href=\"{E(Url(baseUrl, page.Path, PageLanguage.Arabic))}\"/>\n")
                    .Append($"    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"{E(Url(baseUrl, page.Path, PageLanguage.English))}\"/>\n")
                    .Append($"    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"{E(Url(baseUrl, page.Path, null))}\"/>\n")
                    .Append($"    <changefreq>{page.ChangeFrequency}</changefreq>\n")
                    .Append($"    <priority>{page.Priority}</priority>\n")
                    .Append("  </url>\n");
            }
        }
        return xml.Append("</urlset>\n").ToString();
    }
}
