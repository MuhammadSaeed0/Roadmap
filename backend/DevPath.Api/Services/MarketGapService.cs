using System.Text.Json;
using DevPath.Api.Data;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

public record JobAdImportRejection(int Index, string? SourceUrl, IReadOnlyList<string> Errors);
public record JobAdImportResult(int Imported, IReadOnlyList<JobAdImportRejection> Rejected);

public record MarketGapTopicDto(int Id, string TitleEn, string TitleAr, bool IsDone);
public record MarketGapPhaseDto(int Id, int Order, string TitleEn, string TitleAr);
public record MarketGapSkillDto(
    string Tag, string NameEn, string NameAr, int AdCount, int Share,
    IReadOnlyList<MarketGapTopicDto> Topics, MarketGapPhaseDto? Phase);
/// <summary>The report for one filter: the ads counted, the dates of the oldest and newest, and every skill they ask for.</summary>
public record MarketGapDto(int Total, DateTime? OldestPostedAt, DateTime? NewestPostedAt, IReadOnlyList<MarketGapSkillDto> Skills);
/// <summary>The learner's gaps: the most-asked skills with a topic not yet done, and the first such topic to open.</summary>
public record MarketGapMineItemDto(MarketGapSkillDto Skill, MarketGapTopicDto NextTopic);
public record MarketGapMineDto(int Total, IReadOnlyList<MarketGapMineItemDto> Items);

/// <summary>
/// The job-market gap report: imports real junior job ads (administrators) and counts, per skill tag, how many of the ads
/// in the last <see cref="WindowDays"/> days ask for it. Every tag counts once per ad; shares are whole percentages of the
/// filtered ads, and the ad count is always sent with them. Company names and ad links never leave the server.
/// </summary>
public class MarketGapService(AppDbContext db, TimeProvider clock)
{
    public const int WindowDays = 120;
    public const int MinSkills = 2;
    public const int MineCount = 5;

    // ---------- Import ----------

    public async Task<JobAdImportResult> ImportAsync(JsonElement[] rows, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var tags = await TagLookupAsync(ct);
        var known = (await db.JobAds.Select(a => a.SourceUrl).ToListAsync(ct)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var rejected = new List<JobAdImportRejection>();
        var imported = 0;

        for (var i = 0; i < rows.Length; i++)
        {
            var row = rows[i];
            var errors = new List<string>();
            if (row.ValueKind != JsonValueKind.Object)
            {
                rejected.Add(new(i, null, ["الصف لازم يكون object."]));
                continue;
            }

            var url = Text(row, "sourceUrl");
            if (url is null) errors.Add("sourceUrl مطلوب.");
            else if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme is not ("https" or "http")) errors.Add("sourceUrl لازم يكون لينك http أو https.");
            else if (url.Length > 450) errors.Add("sourceUrl أطول من 450 حرف.");
            else if (known.Contains(url)) errors.Add("sourceUrl متكرر: الإعلان ده موجود قبل كده.");

            var title = Text(row, "title");
            if (title is null) errors.Add("title مطلوب.");
            else if (title.Length > 200) errors.Add("title أطول من 200 حرف.");

            var posted = Date(row, "postedAt");
            if (posted is null) errors.Add("postedAt مطلوب بتاريخ صحيح، زي 2026-11-20.");
            else if (posted > now) errors.Add("postedAt في المستقبل.");
            else if (posted < now.AddDays(-WindowDays)) errors.Add($"postedAt أقدم من {WindowDays} يوم.");

            var country = EnumOf<JobCountry>(row, "country", JobCountry.Other, errors);
            var source = EnumOf<JobSource>(row, "source", null, errors);
            var role = EnumOf<JobRoleType>(row, "roleType", JobRoleType.Other, errors);

            var skills = new List<string>();
            if (row.TryGetProperty("skills", out var list) && list.ValueKind == JsonValueKind.Array)
            {
                foreach (var s in list.EnumerateArray())
                {
                    var name = s.ValueKind == JsonValueKind.String ? s.GetString()!.Trim() : "";
                    if (name.Length == 0) continue;
                    if (tags.TryGetValue(name, out var key)) { if (!skills.Contains(key)) skills.Add(key); }
                    else errors.Add($"مهارة مش معروفة: «{name}». ضيفها في skill-tags.json أو استخدم اسم معروف.");
                }
            }
            if (skills.Count < MinSkills) errors.Add($"لازم مهارتين مختلفتين على الأقل، الموجود {skills.Count}.");

            if (errors.Count > 0)
            {
                rejected.Add(new(i, url, errors));
                continue;
            }

            known.Add(url!);
            db.JobAds.Add(new JobAd
            {
                Title = title!, CompanyName = Limit(Text(row, "companyName"), 200), Country = country, City = Limit(Text(row, "city"), 100),
                Source = source, SourceUrl = url!, PostedAt = posted!.Value, RoleType = role,
                Seniority = Limit(Text(row, "seniority"), 50), Skills = skills,
                CollectedAt = Date(row, "collectedAt") ?? now,
            });
            imported++;
        }

        await db.SaveChangesAsync(ct);
        return new JobAdImportResult(imported, rejected);
    }

    /// <summary>Tag key, English name and every alias, case-insensitive, to the tag key.</summary>
    private async Task<Dictionary<string, string>> TagLookupAsync(CancellationToken ct)
    {
        var lookup = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var t in await db.SkillTags.AsNoTracking().ToListAsync(ct))
            foreach (var name in new[] { t.Key, t.NameEn }.Concat(t.Aliases))
                lookup.TryAdd(name.Trim(), t.Key);
        return lookup;
    }

    private static string? Text(JsonElement row, string name) =>
        row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && v.GetString()!.Trim() is { Length: > 0 } s ? s : null;

    private static string? Limit(string? s, int max) => s is null ? null : s.Length <= max ? s : s[..max];

    private static DateTime? Date(JsonElement row, string name) =>
        Text(row, name) is { } s && DateTime.TryParse(s, System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d) ? d : null;

    private static T EnumOf<T>(JsonElement row, string name, T? fallback, List<string> errors) where T : struct, Enum
    {
        var s = Text(row, name);
        if (s is null)
        {
            if (fallback is { } f) return f;
            errors.Add($"{name} مطلوب: {string.Join(" | ", Enum.GetNames<T>())}.");
            return default;
        }
        if (Enum.TryParse<T>(s, ignoreCase: true, out var value) && Enum.IsDefined(value)) return value;
        errors.Add($"{name} مش معروف: «{s}». المسموح: {string.Join(" | ", Enum.GetNames<T>())}.");
        return default;
    }

    // ---------- Report ----------

    public async Task<MarketGapDto> ReportAsync(JobCountry? country, JobRoleType? role, CancellationToken ct)
    {
        var from = clock.GetUtcNow().UtcDateTime.AddDays(-WindowDays);
        var query = db.JobAds.AsNoTracking().Where(a => a.PostedAt >= from);
        if (country is { } c) query = query.Where(a => a.Country == c);
        if (role is { } r) query = query.Where(a => a.RoleType == r);
        var ads = await query.Select(a => new { a.PostedAt, a.Skills }).ToListAsync(ct);
        if (ads.Count == 0) return new MarketGapDto(0, null, null, []);

        var done = await DoneTopicIdsAsync(ct);
        var tags = await db.SkillTags.AsNoTracking()
            .Include(t => t.Topics.OrderBy(l => l.Order)).ThenInclude(l => l.Topic).ThenInclude(t => t.Phase)
            .AsSplitQuery().ToDictionaryAsync(t => t.Key, ct);

        var skills = ads.SelectMany(a => a.Skills.Distinct()).Where(tags.ContainsKey)
            .GroupBy(k => k)
            .Select(g => Skill(tags[g.Key], g.Count(), ads.Count, done))
            .OrderByDescending(s => s.AdCount).ThenBy(s => s.NameEn, StringComparer.OrdinalIgnoreCase)
            .ToList();
        return new MarketGapDto(ads.Count, ads.Min(a => a.PostedAt), ads.Max(a => a.PostedAt), skills);
    }

    /// <summary>The top <see cref="MineCount"/> skills of all ads in the window that still have a topic the learner hasn't done.</summary>
    public async Task<MarketGapMineDto> MineAsync(CancellationToken ct)
    {
        var report = await ReportAsync(null, null, ct);
        var items = report.Skills
            .Select(s => (Skill: s, Next: s.Topics.FirstOrDefault(t => !t.IsDone)))
            .Where(x => x.Next is not null)
            .Take(MineCount)
            .Select(x => new MarketGapMineItemDto(x.Skill, x.Next!))
            .ToList();
        return new MarketGapMineDto(report.Total, items);
    }

    /// <summary>Topics the signed-in learner completed or skipped (the dashboard's "done"); empty for a visitor.</summary>
    private async Task<HashSet<int>> DoneTopicIdsAsync(CancellationToken ct) =>
        (await db.TopicProgress.AsNoTracking()
            .Where(p => p.Status == TopicStatus.Completed || p.Status == TopicStatus.Skipped)
            .Select(p => p.TopicId).ToListAsync(ct)).ToHashSet();

    /// <summary>
    /// One skill row. Its phase is the earliest phase (lowest order) among the topics that teach it; a tag whose topics
    /// are all hidden drafts, or that no topic teaches, has none.
    /// </summary>
    private static MarketGapSkillDto Skill(SkillTag tag, int count, int total, HashSet<int> done)
    {
        var topics = tag.Topics.Where(l => l.Topic is not null).OrderBy(l => l.Order).Select(l => l.Topic).ToList();
        var phase = topics.Select(t => t.Phase).Where(p => p is not null).OrderBy(p => p.Order).FirstOrDefault();
        return new MarketGapSkillDto(
            tag.Key, tag.NameEn, tag.NameAr, count, (int)Math.Round(100.0 * count / total, MidpointRounding.AwayFromZero),
            topics.Select(t => new MarketGapTopicDto(t.Id, t.TitleEn, t.TitleAr, done.Contains(t.Id))).ToList(),
            phase is null ? null : new MarketGapPhaseDto(phase.Id, phase.Order, phase.TitleEn, phase.TitleAr));
    }
}
