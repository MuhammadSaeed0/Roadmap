using System.Net;
using System.Text.RegularExpressions;

namespace DevPath.Api.Services;

/// <summary>
/// The language index.html is sent in, so the page, its meta description and its link preview (Open Graph and X tags)
/// match before any script runs: crawlers from Facebook, WhatsApp and X never run the app.
///
/// Order (the owner's choice, 2026-12-06): ?lang=ar|en, then the devpath.lang cookie (the saved choice: the EN /
/// العربية toggle and ?lang= write it, see core/i18n/i18n.service.ts and public/boot.js), then the browser's
/// Accept-Language (the first of Arabic or English it asks for, by quality), then Arabic. The answer varies by Cookie
/// and Accept-Language, so caches keep one copy per language. In the browser, boot.js and the app take the saved choice
/// and otherwise keep the language this page was sent in, so the two never disagree.
/// </summary>
public static partial class PageLanguage
{
    public const string Arabic = "ar";
    public const string English = "en";

    /// <summary>The cookie that carries the saved choice to the server ("ar" or "en").</summary>
    public const string CookieName = "devpath.lang";

    /// <summary>What the page's language depends on, for the Vary header.</summary>
    public const string VaryHeaders = "Cookie, Accept-Language";

    public static string Resolve(HttpRequest request)
    {
        if (Known(request.Query["lang"].ToString()) is { } query) return query;
        if (Known(request.Cookies[CookieName]) is { } saved) return saved;
        return FromAcceptLanguage(request) ?? Arabic;
    }

    private static string? Known(string? value)
    {
        var v = value?.Trim().ToLowerInvariant();
        return v is Arabic or English ? v : null;
    }

    /// <summary>The first of Arabic or English the browser asks for, best quality first (ties keep the header's order).</summary>
    private static string? FromAcceptLanguage(HttpRequest request)
    {
        IList<Microsoft.Net.Http.Headers.StringWithQualityHeaderValue> ranges;
        try { ranges = request.GetTypedHeaders().AcceptLanguage; }
        catch (FormatException) { return null; }
        return ranges
            .Select((r, i) => (Tag: r.Value.Value ?? "", Quality: r.Quality ?? 1, Index: i))
            .Where(r => r.Quality > 0)
            .OrderByDescending(r => r.Quality).ThenBy(r => r.Index)
            .Select(r => r.Tag.Split('-')[0].ToLowerInvariant())
            .FirstOrDefault(tag => tag is Arabic or English);
    }

    /// <summary>
    /// A page's words. Numbers are placeholders ({phases}, {topics}, {exercises}, {challenges}, {projects}, {interviews},
    /// {videos}) filled from the database by <see cref="SiteStatsDto.Fill"/>; when the numbers can't be read, the
    /// NoNumbers description is used instead.
    /// </summary>
    private sealed record Texts(string Title, string Description, string PreviewTitle, string PreviewDescription, string Locale, string AlternateLocale,
        string ImageAlt, string NoNumbers);

    // The front page's own words (landing.tabTitle and landing.metaDescription in the app's dictionaries) and the
    // link-preview text that was in index.html.
    private static readonly Texts ArabicTexts = new(
        "مسار المبرمج: تعلّم ‎.NET و Angular خطوة بخطوة",
        "تعلّم البرمجة من الصفر لحد أول شغل مع خارطة طريق مجانية لـ ‎.NET و Angular بالعربي والإنجليزي: {phases} مرحلة و{topics} موضوعًا، و{exercises} تمرينًا، و{projects} مشروعًا، و{interviews} سؤالًا للمقابلات.",
        "مسار المبرمج: من أول سطر كود لحد أول شغل كمطوّر",
        "خارطة طريق مجانية بالعربي والإنجليزي لتصبح مطوّر ‎.NET و Angular: {topics} موضوعًا بشرح مكتوب، و{videos} فيديو، و{exercises} تمرينًا، و{projects} مشروعًا، و{interviews} سؤالًا للمقابلات.",
        "ar_EG", "en_US",
        "مسار المبرمج: خارطة طريق ‎.NET و Angular بالعربي في {phases} مرحلة، مجانًا",
        "خارطة طريق مجانية بالعربي والإنجليزي لتصبح مطوّر ‎.NET و Angular، بدروس وفيديوهات وتمارين ومشاريع وأسئلة مقابلات.");
    private static readonly Texts EnglishTexts = new(
        "DevPath: learn .NET and Angular step by step",
        "Learn to code from zero to your first developer job with a free .NET and Angular roadmap in English and Arabic: {phases} phases, {topics} topics, {exercises} exercises, {projects} projects and {interviews} interview questions.",
        "DevPath: from your first line of code to your first developer job",
        "A free roadmap in English and Arabic to become a .NET and Angular developer: {topics} topics with written lessons, {videos} videos, {exercises} exercises, {projects} projects and {interviews} interview questions.",
        "en_US", "ar_EG",
        "DevPath: a {phases}-phase .NET and Angular roadmap in Arabic and English, free",
        "A free roadmap in English and Arabic to become a .NET and Angular developer, with lessons, videos, exercises, projects and interview questions.");

    // Public pages with their own words, so a shared link previews that page and not the front page. They match the
    // page's tabTitle and metaDescription in the app's dictionaries. Keys are paths without a trailing slash.
    private static readonly Dictionary<string, (Texts Arabic, Texts English)> PageTexts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["/roadmap"] = (
            new Texts(
                "خارطة طريق ‎.NET و Angular: {phases} مرحلة من الصفر لأول شغل",
                "شوف خارطة الطريق كاملة قبل ما تسجّل: {phases} مرحلة و{topics} موضوعًا لتصبح مطوّر ‎.NET و Angular، مع الساعات المتوقعة والأدوات اللي هتستخدمها في كل مرحلة. مجانًا بالعربي والإنجليزي.",
                "خارطة طريق ‎.NET و Angular: {phases} مرحلة من الصفر لأول شغل",
                "{phases} مرحلة و{topics} موضوعًا بالترتيب، مع الساعات المتوقعة والأدوات في كل مرحلة. شوفها كاملة قبل ما تعمل حساب مجاني.",
                "ar_EG", "en_US",
                "مسار المبرمج: خارطة طريق ‎.NET و Angular بالعربي في {phases} مرحلة، مجانًا",
                "شوف خارطة طريق ‎.NET و Angular كاملة قبل ما تسجّل، مع الساعات المتوقعة والأدوات في كل مرحلة."),
            new Texts(
                "The .NET and Angular roadmap: {phases} phases from zero to your first job",
                "See the whole roadmap before you sign up: {phases} phases and {topics} topics to become a .NET and Angular developer, with estimated hours and the tools you use in each phase. Free, in English and Arabic.",
                "The .NET and Angular roadmap: {phases} phases from zero to your first job",
                "{phases} phases and {topics} topics in order, with estimated hours and the tools for each phase. See all of it before you create a free account.",
                "en_US", "ar_EG",
                "DevPath: a {phases}-phase .NET and Angular roadmap in Arabic and English, free",
                "See the whole .NET and Angular roadmap before you sign up, with estimated hours and the tools for each phase.")),
        // FAQ and the first-job guide: faq.* and jobs.* tabTitle and metaDescription in the app's dictionaries.
        ["/faq"] = (
            new Texts("أسئلة شائعة · مسار المبرمج", "الموقع مجاني؟ لازم إنجليزي؟ أبدأ منين؟ ‎.NET الأول ولا Angular؟ إجابات قصيرة على أسئلة المبتدئين قبل ما يبدأوا.", "أسئلة شائعة · مسار المبرمج", "الموقع مجاني؟ لازم إنجليزي؟ أبدأ منين؟ ‎.NET الأول ولا Angular؟ إجابات قصيرة على أسئلة المبتدئين قبل ما يبدأوا.", "ar_EG", "en_US", "أسئلة شائعة · مسار المبرمج", "الموقع مجاني؟ لازم إنجليزي؟ أبدأ منين؟ ‎.NET الأول ولا Angular؟ إجابات قصيرة على أسئلة المبتدئين قبل ما يبدأوا."),
            new Texts("FAQ · DevPath", "Is it free? Do I need English? Where do I start? .NET or Angular first? Short answers to the questions beginners ask before they start.", "FAQ · DevPath", "Is it free? Do I need English? Where do I start? .NET or Angular first? Short answers to the questions beginners ask before they start.", "en_US", "ar_EG", "FAQ · DevPath", "Is it free? Do I need English? Where do I start? .NET or Angular first? Short answers to the questions beginners ask before they start.")),
        ["/jobs"] = (
            new Texts("أول شغل كمطوّر ‎.NET أو Angular · مسار المبرمج", "دليل للمبتدئ في مصر والخليج: الوظايف اللي تتقدّم عليها، المهارات المطلوبة، الإعلانات فين، مثال CV من غير خبرة، وإزاي تتكلم عن مشاريعك.", "أول شغل كمطوّر ‎.NET أو Angular · مسار المبرمج", "دليل للمبتدئ في مصر والخليج: الوظايف اللي تتقدّم عليها، المهارات المطلوبة، الإعلانات فين، مثال CV من غير خبرة، وإزاي تتكلم عن مشاريعك.", "ar_EG", "en_US", "أول شغل كمطوّر ‎.NET أو Angular · مسار المبرمج", "دليل للمبتدئ في مصر والخليج: الوظايف اللي تتقدّم عليها، المهارات المطلوبة، الإعلانات فين، مثال CV من غير خبرة، وإزاي تتكلم عن مشاريعك."),
            new Texts("Your first .NET or Angular job · DevPath", "A beginner’s guide for Egypt and the Gulf: the jobs to apply for, the skills they ask for, where the ads are, a CV with no experience, and how to talk about your projects.", "Your first .NET or Angular job · DevPath", "A beginner’s guide for Egypt and the Gulf: the jobs to apply for, the skills they ask for, where the ads are, a CV with no experience, and how to talk about your projects.", "en_US", "ar_EG", "Your first .NET or Angular job · DevPath", "A beginner’s guide for Egypt and the Gulf: the jobs to apply for, the skills they ask for, where the ads are, a CV with no experience, and how to talk about your projects.")),
        // The job-market gap report: marketGap.tabTitle and marketGap.metaDescription in the app's dictionaries.
        ["/market-gap"] = (
            new Texts("فجوة السوق: المهارات اللي إعلانات المبتدئين بتطلبها · مسار المبرمج", "المهارات اللي إعلانات شغل المبتدئين في مصر والخليج بتطلبها، ونسبة كل مهارة، والموضوع اللي بيعلّمها في الخريطة.", "فجوة السوق: المهارات اللي إعلانات المبتدئين بتطلبها · مسار المبرمج", "المهارات اللي إعلانات شغل المبتدئين في مصر والخليج بتطلبها، ونسبة كل مهارة، والموضوع اللي بيعلّمها في الخريطة.", "ar_EG", "en_US", "فجوة السوق: المهارات اللي إعلانات المبتدئين بتطلبها · مسار المبرمج", "المهارات اللي إعلانات شغل المبتدئين في مصر والخليج بتطلبها، ونسبة كل مهارة، والموضوع اللي بيعلّمها في الخريطة."),
            new Texts("Market gap: the skills junior job ads ask for · DevPath", "The skills junior job ads in Egypt and the Gulf ask for, how often, and the roadmap topic that teaches each.", "Market gap: the skills junior job ads ask for · DevPath", "The skills junior job ads in Egypt and the Gulf ask for, how often, and the roadmap topic that teaches each.", "en_US", "ar_EG", "Market gap: the skills junior job ads ask for · DevPath", "The skills junior job ads in Egypt and the Gulf ask for, how often, and the roadmap topic that teaches each.")),
        // About, privacy and terms: legal.*Title and legal.*Description in the app's dictionaries.
        ["/about"] = (
            new Texts("من نحن · مسار المبرمج", "مين بيعمل «مسار المبرمج»، خارطة الطريق المجانية بالعربي والإنجليزي من الصفر لحد أول شغل، وليه هو مجاني.", "من نحن · مسار المبرمج", "مين بيعمل «مسار المبرمج»، خارطة الطريق المجانية بالعربي والإنجليزي من الصفر لحد أول شغل، وليه هو مجاني.", "ar_EG", "en_US", "من نحن · مسار المبرمج", "مين بيعمل «مسار المبرمج»، خارطة الطريق المجانية بالعربي والإنجليزي من الصفر لحد أول شغل، وليه هو مجاني."),
            new Texts("About · DevPath", "Who builds DevPath, the free Arabic and English roadmap from zero to your first .NET and Angular job, and why it is free.", "About · DevPath", "Who builds DevPath, the free Arabic and English roadmap from zero to your first .NET and Angular job, and why it is free.", "en_US", "ar_EG", "About · DevPath", "Who builds DevPath, the free Arabic and English roadmap from zero to your first .NET and Angular job, and why it is free.")),
        ["/privacy"] = (
            new Texts("سياسة الخصوصية · مسار المبرمج", "بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه.", "سياسة الخصوصية · مسار المبرمج", "بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه.", "ar_EG", "en_US", "سياسة الخصوصية · مسار المبرمج", "بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه."),
            new Texts("Privacy policy · DevPath", "What DevPath keeps when you use it, why, and who can see it.", "Privacy policy · DevPath", "What DevPath keeps when you use it, why, and who can see it.", "en_US", "ar_EG", "Privacy policy · DevPath", "What DevPath keeps when you use it, why, and who can see it.")),
        ["/terms"] = (
            new Texts("شروط الاستخدام · مسار المبرمج", "قواعد استخدام «مسار المبرمج»، موقع تعلّم البرمجة المجاني.", "شروط الاستخدام · مسار المبرمج", "قواعد استخدام «مسار المبرمج»، موقع تعلّم البرمجة المجاني.", "ar_EG", "en_US", "شروط الاستخدام · مسار المبرمج", "قواعد استخدام «مسار المبرمج»، موقع تعلّم البرمجة المجاني."),
            new Texts("Terms of use · DevPath", "The rules for using DevPath, the free .NET and Angular learning site.", "Terms of use · DevPath", "The rules for using DevPath, the free .NET and Angular learning site.", "en_US", "ar_EG", "Terms of use · DevPath", "The rules for using DevPath, the free .NET and Angular learning site.")),
    };

    /// <summary>Writes the language into index.html: html lang/dir, title, description, and the preview tags.</summary>
    /// <param name="path">The request path; a public page listed in PageTexts gets its own title and description.</param>
    /// <param name="stats">The site's numbers (Services/SiteStats.cs); null: wording without numbers.</param>
    public static string Apply(string html, string lang, string? pageUrl = null, string? path = null, SiteStatsDto? stats = null)
    {
        var page = path is null ? null : path.TrimEnd('/');
        var words = page is not null && PageTexts.TryGetValue(page, out var own)
            ? (lang == English ? own.English : own.Arabic)
            : (lang == English ? EnglishTexts : ArabicTexts);
        var t = stats is not null
            ? words with
            {
                Title = stats.Fill(words.Title), Description = stats.Fill(words.Description), PreviewTitle = stats.Fill(words.PreviewTitle),
                PreviewDescription = stats.Fill(words.PreviewDescription), ImageAlt = stats.Fill(words.ImageAlt),
            }
            : words with
            {
                // Without numbers: titles and the image text drop the number-bearing phrase.
                Title = NoNumber(words.Title), Description = words.NoNumbers, PreviewTitle = NoNumber(words.PreviewTitle),
                PreviewDescription = words.NoNumbers, ImageAlt = NoNumber(words.ImageAlt),
            };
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
        html = Meta(html, "property", "og:image:alt", t.ImageAlt);
        // One name per language (the same pair as the app's header and titles): never the two together.
        html = Meta(html, "property", "og:site_name", lang == English ? "DevPath" : "مسار المبرمج");
        // The English page previews with the English image (public/og-image-en.jpg, made by scripts/og-image).
        if (lang == English) html = PreviewImage().Replace(html, "$1og-image-en.jpg\"");
        if (pageUrl is not null) html = Meta(html, "property", "og:url", pageUrl);
        return html;

        string Meta(string page, string attr, string key, string value) =>
            Regex.Replace(page, $"<meta {attr}=\"{Regex.Escape(key)}\" content=\"[^\"]*\">",
                $"<meta {attr}=\"{key}\" content=\"{E(value)}\">", RegexOptions.None, TimeSpan.FromSeconds(1));
    }

    /// <summary>A title or image text without its "{phases} …" part, for when the numbers can't be read.</summary>
    private static string NoNumber(string text) => NumberPhrase().Replace(text, "").Replace("  ", " ").Replace(" ،", "،").Replace(" ,", ",").Trim();

    [GeneratedRegex(@": \{phases\} (phases|مرحلة) (from zero to your first job|من الصفر لأول شغل)|(في |a )\{phases\}[- ](phase|مرحلة)")]
    private static partial Regex NumberPhrase();

    [GeneratedRegex("(<meta (?:property=\"og:image\"|name=\"twitter:image\") content=\"[^\"]*/)og-image\\.jpg\"")]
    private static partial Regex PreviewImage();

    [GeneratedRegex("<html[^>]*>")]
    private static partial Regex HtmlTag();

    [GeneratedRegex("<title>[^<]*</title>")]
    private static partial Regex TitleTag();
}
