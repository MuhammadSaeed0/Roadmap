using System.Net;
using System.Text.RegularExpressions;

namespace DevPath.Api.Services;

/// <summary>
/// The language index.html is sent in, so the page, its meta description and its link preview (Open Graph and X tags)
/// match before any script runs: crawlers from Facebook, WhatsApp and X never run the app.
///
/// Order: ?lang=ar|en, then the browser's Accept-Language (the first of Arabic or English it lists), then Arabic.
/// The saved choice in localStorage can't reach the server; public/boot.js applies it before the first paint, and
/// core/i18n/i18n.service.ts follows the same order in the app.
/// </summary>
public static partial class PageLanguage
{
    public const string Arabic = "ar";
    public const string English = "en";

    public static string Resolve(HttpRequest request)
    {
        var query = request.Query["lang"].ToString().Trim().ToLowerInvariant();
        if (query is Arabic or English) return query;
        return FromAcceptLanguage(request.Headers.AcceptLanguage.ToString()) ?? Arabic;
    }

    /// <summary>The first of Arabic or English in the header, by quality then order; null when it names neither.</summary>
    public static string? FromAcceptLanguage(string header)
    {
        if (string.IsNullOrWhiteSpace(header)) return null;
        var tags = header.Split(',')
            .Select((part, index) =>
            {
                var pieces = part.Split(';');
                var q = 1.0;
                foreach (var p in pieces.Skip(1))
                    if (p.Trim().StartsWith("q=", StringComparison.OrdinalIgnoreCase) &&
                        double.TryParse(p.Trim()[2..], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var v))
                        q = v;
                return (Tag: pieces[0].Trim().ToLowerInvariant(), Q: q, Index: index);
            })
            .Where(t => t.Q > 0)
            .OrderByDescending(t => t.Q).ThenBy(t => t.Index);
        foreach (var t in tags)
        {
            if (t.Tag == Arabic || t.Tag.StartsWith("ar-", StringComparison.Ordinal)) return Arabic;
            if (t.Tag == English || t.Tag.StartsWith("en-", StringComparison.Ordinal)) return English;
        }
        return null;
    }

    private sealed record Texts(string Title, string Description, string PreviewTitle, string PreviewDescription, string Locale, string AlternateLocale);

    // The front page's own words (landing.tabTitle and landing.metaDescription in the app's dictionaries) and the
    // link-preview text that was in index.html.
    private static readonly Texts ArabicTexts = new(
        "مسار المبرمج: تعلّم ‎.NET و Angular خطوة بخطوة",
        "تعلّم البرمجة من الصفر لحد أول شغل مع خارطة طريق مجانية لـ ‎.NET و Angular بالعربي والإنجليزي: 166 موضوعًا، وأكثر من 500 درس، وأكثر من 250 تمرينًا، و66 مشروعًا موجّهًا.",
        "مسار المبرمج: من أول سطر كود لحد أول شغل كمطوّر",
        "خارطة طريق مجانية بالعربي والإنجليزي لتصبح مطوّر ‎.NET و Angular: 166 موضوعًا بشرح مكتوب، وفيديوهات، وأكثر من 250 تمرينًا، و66 مشروعًا، وأكثر من 900 سؤال مقابلات.",
        "ar_EG", "en_US");
    private static readonly Texts EnglishTexts = new(
        "DevPath: learn .NET and Angular step by step",
        "Learn to code from zero to your first developer job with a free .NET and Angular roadmap in English and Arabic: 166 topics, 500+ lessons, 250+ exercises and 66 guided projects.",
        "DevPath: from your first line of code to your first developer job",
        "A free roadmap in English and Arabic to become a .NET and Angular developer: 166 topics with written lessons, videos, 250+ exercises, 66 projects and 900+ interview questions.",
        "en_US", "ar_EG");

    // Public pages with their own words, so a shared link previews that page and not the front page. They match the
    // page's tabTitle and metaDescription in the app's dictionaries. Keys are paths without a trailing slash.
    private static readonly Dictionary<string, (Texts Arabic, Texts English)> PageTexts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["/roadmap"] = (
            new Texts(
                "خارطة طريق ‎.NET و Angular: 14 مرحلة من الصفر لأول شغل",
                "شوف خارطة الطريق كاملة قبل ما تسجّل: 14 مرحلة و166 موضوعًا لتصبح مطوّر ‎.NET و Angular، مع الساعات المتوقعة والأدوات اللي هتستخدمها في كل مرحلة. مجانًا بالعربي والإنجليزي.",
                "خارطة طريق ‎.NET و Angular: 14 مرحلة من الصفر لأول شغل",
                "14 مرحلة و166 موضوعًا بالترتيب، مع الساعات المتوقعة والأدوات في كل مرحلة. شوفها كاملة قبل ما تعمل حساب مجاني.",
                "ar_EG", "en_US"),
            new Texts(
                "The .NET and Angular roadmap: 14 phases from zero to your first job",
                "See the whole roadmap before you sign up: 14 phases and 166 topics to become a .NET and Angular developer, with estimated hours and the tools you use in each phase. Free, in English and Arabic.",
                "The .NET and Angular roadmap: 14 phases from zero to your first job",
                "14 phases and 166 topics in order, with estimated hours and the tools for each phase. See all of it before you create a free account.",
                "en_US", "ar_EG")),
        // About, privacy and terms: legal.*Title and legal.*Description in the app's dictionaries.
        ["/about"] = (
            new Texts("من نحن | مسار المبرمج", "مين بيعمل «مسار المبرمج»، خارطة الطريق المجانية بالعربي والإنجليزي من الصفر لحد أول شغل، وليه هو مجاني.", "من نحن | مسار المبرمج", "مين بيعمل «مسار المبرمج»، خارطة الطريق المجانية بالعربي والإنجليزي من الصفر لحد أول شغل، وليه هو مجاني.", "ar_EG", "en_US"),
            new Texts("About | DevPath", "Who builds DevPath, the free Arabic and English roadmap from zero to your first .NET and Angular job, and why it is free.", "About | DevPath", "Who builds DevPath, the free Arabic and English roadmap from zero to your first .NET and Angular job, and why it is free.", "en_US", "ar_EG")),
        ["/privacy"] = (
            new Texts("سياسة الخصوصية | مسار المبرمج", "بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه.", "سياسة الخصوصية | مسار المبرمج", "بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه.", "ar_EG", "en_US"),
            new Texts("Privacy policy | DevPath", "What DevPath keeps when you use it, why, and who can see it.", "Privacy policy | DevPath", "What DevPath keeps when you use it, why, and who can see it.", "en_US", "ar_EG")),
        ["/terms"] = (
            new Texts("شروط الاستخدام | مسار المبرمج", "قواعد استخدام «مسار المبرمج»، موقع تعلّم البرمجة المجاني.", "شروط الاستخدام | مسار المبرمج", "قواعد استخدام «مسار المبرمج»، موقع تعلّم البرمجة المجاني.", "ar_EG", "en_US"),
            new Texts("Terms of use | DevPath", "The rules for using DevPath, the free .NET and Angular learning site.", "Terms of use | DevPath", "The rules for using DevPath, the free .NET and Angular learning site.", "en_US", "ar_EG")),
    };

    /// <summary>Writes the language into index.html: html lang/dir, title, description, and the preview tags.</summary>
    /// <param name="path">The request path; a public page listed in PageTexts gets its own title and description.</param>
    public static string Apply(string html, string lang, string? pageUrl = null, string? path = null)
    {
        var page = path is null ? null : path.TrimEnd('/');
        var t = page is not null && PageTexts.TryGetValue(page, out var own)
            ? (lang == English ? own.English : own.Arabic)
            : (lang == English ? EnglishTexts : ArabicTexts);
        string E(string s) => WebUtility.HtmlEncode(s);
        html = HtmlTag().Replace(html, $"<html lang=\"{lang}\" dir=\"{(lang == Arabic ? "rtl" : "ltr")}\">", 1);
        html = TitleTag().Replace(html, $"<title>{E(t.Title)}</title>", 1);
        html = Meta(html, "name", "description", t.Description);
        html = Meta(html, "property", "og:title", t.PreviewTitle);
        html = Meta(html, "property", "og:description", t.PreviewDescription);
        html = Meta(html, "property", "og:locale", t.Locale);
        html = Meta(html, "property", "og:locale:alternate", t.AlternateLocale);
        html = Meta(html, "name", "twitter:title", t.PreviewTitle);
        html = Meta(html, "name", "twitter:description", t.PreviewDescription);
        if (pageUrl is not null) html = Meta(html, "property", "og:url", pageUrl);
        return html;

        string Meta(string page, string attr, string key, string value) =>
            Regex.Replace(page, $"<meta {attr}=\"{Regex.Escape(key)}\" content=\"[^\"]*\">",
                $"<meta {attr}=\"{key}\" content=\"{E(value)}\">", RegexOptions.None, TimeSpan.FromSeconds(1));
    }

    [GeneratedRegex("<html[^>]*>")]
    private static partial Regex HtmlTag();

    [GeneratedRegex("<title>[^<]*</title>")]
    private static partial Regex TitleTag();
}
