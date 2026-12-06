using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using DevPath.Api.Data;
using DevPath.Api.DTOs;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>
/// Anonymous interview experiences: the public form, moderation, the public list, and the links between the questions
/// people were asked and the question bank. The submitter is never stored, and the text is never written to the logs.
/// </summary>
public partial class InterviewExperienceService(AppDbContext db, TimeProvider clock)
{
    public const int MinQuestions = 3;
    public const int MaxQuestions = 30;
    public const int MaxStages = 10;
    public const int MaxText = 500;
    public const int MaxRoleTitle = 100;
    /// <summary>Character-trigram similarity from which a bank question is suggested to the administrator.</summary>
    public const double MatchThreshold = 0.5;
    private const int SuggestionsPerQuestion = 3;
    private const int PublicListLimit = 200;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    // ---------- Personal data ----------

    [GeneratedRegex(@"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")]
    private static partial Regex EmailPattern();

    /// <summary>
    /// A link: a scheme, "www.", or a lower-case host with a common ending. Lower case only, so code such as System.IO
    /// or ASP.NET is not taken for a link.
    /// </summary>
    [GeneratedRegex(@"(?i:https?://|www\.)|\b[a-z0-9\-]{2,}\.(?:com|org|io|dev|app|me|info|biz|eg|sa|ae|kw|qa|ly|link)(?:/|\b)")]
    private static partial Regex UrlPattern();

    /// <summary>A run of digits (Western or Arabic-Indic) with spaces, dashes, dots or brackets between them.</summary>
    [GeneratedRegex(@"\+?[0-9٠-٩۰-۹][0-9٠-٩۰-۹\s\-.()]{6,}[0-9٠-٩۰-۹]")]
    private static partial Regex DigitRunPattern();

    /// <summary>The kind of personal data found in the text ("email", "url" or "phone"), or null when there is none.</summary>
    public static string? PersonalDataIn(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        if (EmailPattern().IsMatch(text)) return "email";
        if (UrlPattern().IsMatch(text)) return "url";
        foreach (Match m in DigitRunPattern().Matches(text))
            if (m.Value.Count(char.IsDigit) >= 8) return "phone";
        return null;
    }

    private static string CheckText(string field, string? text, int max, bool required)
    {
        var value = (text ?? "").Trim();
        if (required && value.Length == 0)
            throw new RequestValidationException(field, "required", "This field is required.");
        if (value.Length > max)
            throw new RequestValidationException(field, "too_long", $"Keep it under {max} characters.");
        if (PersonalDataIn(value) is { } kind)
            throw new RequestValidationException(field, "personal_data",
                $"Remove the {kind}: no links, email addresses or phone numbers.");
        return value;
    }

    // ---------- Submitting ----------

    public async Task<SubmitExperienceResult> SubmitAsync(SubmitExperienceRequest r, CancellationToken ct)
    {
        if (!r.PublishConsent)
            throw new RequestValidationException("publishConsent", "consent_required", "Agree to publish the experience anonymously.");
        if (r.Country is not { } country || r.CompanySize is not { } size || r.RoleType is not { } role || r.Outcome is not { } outcome)
            throw new RequestValidationException("country", "required", "Choose the country, company size, role type and outcome.");
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        if (r.InterviewedAt is not { } date || date > today || date < new DateOnly(2015, 1, 1))
            throw new RequestValidationException("interviewedAt", "invalid_date", "Choose when the interview happened.");

        var title = CheckText("roleTitle", r.RoleTitle, MaxRoleTitle, required: true);

        var stages = r.Stages ?? [];
        if (stages.Count is 0 or > MaxStages)
            throw new RequestValidationException("stages", "stages_count", $"Add between 1 and {MaxStages} stages.");
        var cleanStages = stages.Select((s, i) =>
        {
            if (s.DurationMinutes is < 0 or > 1440)
                throw new RequestValidationException($"stages[{i}].durationMinutes", "invalid_duration", "Use minutes between 0 and 1440.");
            var notes = CheckText($"stages[{i}].notes", s.Notes, MaxText, required: false);
            return new ExperienceStageDto(CheckText($"stages[{i}].name", s.Name, MaxRoleTitle, required: true), s.Kind,
                s.DurationMinutes, notes.Length == 0 ? null : notes);
        }).ToList();

        var questions = (r.Questions ?? []).Select(q => (q ?? "").Trim()).Where(q => q.Length > 0).ToList();
        if (questions.Count < MinQuestions)
            throw new RequestValidationException("questions", "too_few_questions", $"Write at least {MinQuestions} questions.");
        if (questions.Count > MaxQuestions)
            throw new RequestValidationException("questions", "too_many_questions", $"Write at most {MaxQuestions} questions.");
        questions = questions.Select((q, i) => CheckText($"questions[{i}]", q, MaxText, required: true)).ToList();

        ExperienceTakeHomeDto? takeHome = null;
        if (r.TakeHome is { } th && !string.IsNullOrWhiteSpace(th.Description))
        {
            if (th.Hours is < 0 or > 200)
                throw new RequestValidationException("takeHome.hours", "invalid_hours", "Use hours between 0 and 200.");
            takeHome = new ExperienceTakeHomeDto(CheckText("takeHome.description", th.Description, 1000, required: true), th.Hours);
        }

        var row = new InterviewExperience
        {
            Country = country, CompanySize = size, RoleType = role, RoleTitle = title,
            Stages = JsonSerializer.Serialize(cleanStages, Json),
            Questions = JsonSerializer.Serialize(questions, Json),
            TakeHome = takeHome is null ? null : JsonSerializer.Serialize(takeHome, Json),
            Outcome = outcome, InterviewedAt = date, PublishConsent = true,
            Status = ExperienceStatus.Pending, CreatedAt = clock.GetUtcNow().UtcDateTime,
        };
        db.InterviewExperiences.Add(row);
        await db.SaveChangesAsync(ct);
        return new SubmitExperienceResult(row.Id, row.Status);
    }

    // ---------- Public ----------

    public async Task<InterviewExperienceListDto> ListAsync(string? q, JobRoleType? roleType, JobCountry? country,
        InterviewStageKind? stageKind, InterviewOutcome? outcome, int? questionId, CancellationToken ct)
    {
        var approved = await db.InterviewExperiences.AsNoTracking()
            .Where(e => e.Status == ExperienceStatus.Approved)
            .Include(e => e.Matches.Where(m => m.Status == ExperienceMatchStatus.Confirmed))
            .OrderByDescending(e => e.InterviewedAt).ThenByDescending(e => e.Id)
            .ToListAsync(ct);
        var term = Normalize(q ?? "");
        var items = approved
            .Where(e => roleType == null || e.RoleType == roleType)
            .Where(e => country == null || e.Country == country)
            .Where(e => outcome == null || e.Outcome == outcome)
            .Select(ToPublic)
            .Where(e => stageKind == null || e.Stages.Any(s => s.Kind == stageKind))
            .Where(e => questionId == null || e.Questions.Any(x => x.QuestionId == questionId))
            .Where(e => term.Length == 0 || new[] { e.RoleTitle }.Concat(e.Questions.Select(x => x.Text)).Concat(e.Stages.Select(s => s.Name))
                .Any(text => Normalize(text).Contains(term, StringComparison.Ordinal)))
            .Take(PublicListLimit)
            .ToList();
        return new InterviewExperienceListDto(items, approved.Count,
            approved.Count == 0 ? null : approved.Min(e => e.InterviewedAt),
            approved.Count == 0 ? null : approved.Max(e => e.InterviewedAt));
    }

    /// <summary>How many approved experiences asked each bank question (confirmed pairs only).</summary>
    public async Task<IReadOnlyList<ExperienceQuestionCountDto>> QuestionCountsAsync(CancellationToken ct) =>
        await db.ExperienceQuestionMatches.AsNoTracking()
            .Where(m => m.Status == ExperienceMatchStatus.Confirmed && m.Experience.Status == ExperienceStatus.Approved)
            .GroupBy(m => m.InterviewQuestionId)
            .Select(g => new ExperienceQuestionCountDto(g.Key, g.Select(m => m.ExperienceId).Distinct().Count()))
            .ToListAsync(ct);

    /// <summary>The bank questions with at least one confirmed pair, for the "From the market" chip on /interviews.</summary>
    public async Task<HashSet<int>> ConfirmedQuestionIdsAsync(CancellationToken ct) =>
        (await db.ExperienceQuestionMatches.AsNoTracking()
            .Where(m => m.Status == ExperienceMatchStatus.Confirmed && m.Experience.Status == ExperienceStatus.Approved)
            .Select(m => m.InterviewQuestionId).Distinct().ToListAsync(ct)).ToHashSet();

    private static InterviewExperienceDto ToPublic(InterviewExperience e)
    {
        var confirmed = e.Matches.Where(m => m.Status == ExperienceMatchStatus.Confirmed)
            .GroupBy(m => m.QuestionIndex).ToDictionary(g => g.Key, g => g.OrderByDescending(m => m.Score).First().InterviewQuestionId);
        var questions = ReadQuestions(e).Select((text, i) => new ExperienceQuestionDto(text, confirmed.TryGetValue(i, out var id) ? id : null)).ToList();
        return new InterviewExperienceDto(e.Id, e.Country, e.CompanySize, e.RoleType, e.RoleTitle, ReadStages(e), questions,
            ReadTakeHome(e), e.Outcome, e.InterviewedAt);
    }

    private static List<ExperienceStageDto> ReadStages(InterviewExperience e) =>
        JsonSerializer.Deserialize<List<ExperienceStageDto>>(e.Stages, Json) ?? [];
    private static List<string> ReadQuestions(InterviewExperience e) =>
        JsonSerializer.Deserialize<List<string>>(e.Questions, Json) ?? [];
    private static ExperienceTakeHomeDto? ReadTakeHome(InterviewExperience e) =>
        e.TakeHome is null ? null : JsonSerializer.Deserialize<ExperienceTakeHomeDto>(e.TakeHome, Json);

    // ---------- Administration ----------

    public async Task<IReadOnlyList<AdminExperienceDto>> AdminListAsync(ExperienceStatus? status, CancellationToken ct)
    {
        var rows = await db.InterviewExperiences.AsNoTracking()
            .Where(e => status == null || e.Status == status)
            .OrderBy(e => e.Status == ExperienceStatus.Pending ? 0 : 1).ThenByDescending(e => e.CreatedAt)
            .Take(200)
            .Include(e => e.Matches).ThenInclude(m => m.InterviewQuestion)
            .ToListAsync(ct);
        return rows.Select(ToAdmin).ToList();
    }

    private static AdminExperienceDto ToAdmin(InterviewExperience e) => new(
        e.Id, e.Country, e.CompanySize, e.RoleType, e.RoleTitle, ReadStages(e), ReadQuestions(e), ReadTakeHome(e),
        e.Outcome, e.InterviewedAt, e.Status, e.ReviewReason, e.CreatedAt,
        e.Matches.OrderBy(m => m.QuestionIndex).ThenByDescending(m => m.Score)
            .Select(m => new ExperienceMatchDto(m.Id, m.QuestionIndex, m.InterviewQuestionId, m.InterviewQuestion.QuestionEn,
                m.InterviewQuestion.QuestionAr, Math.Round(m.Score, 2), m.Status)).ToList());

    private async Task<AdminExperienceDto> AdminGetAsync(int id, CancellationToken ct)
    {
        var row = await db.InterviewExperiences.AsNoTracking()
            .Include(e => e.Matches).ThenInclude(m => m.InterviewQuestion)
            .SingleOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("InterviewExperience", id);
        return ToAdmin(row);
    }

    /// <summary>Approve (which also looks for matching bank questions) or reject, with an optional reason.</summary>
    public async Task<AdminExperienceDto> ReviewAsync(int id, ReviewExperienceRequest r, CancellationToken ct)
    {
        var row = await db.InterviewExperiences.SingleOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("InterviewExperience", id);
        row.Status = (r.Decision ?? "").ToLowerInvariant() switch
        {
            "approve" => ExperienceStatus.Approved,
            "reject" => ExperienceStatus.Rejected,
            _ => throw new RequestValidationException("decision", "invalid_decision", "Use approve or reject."),
        };
        var reason = (r.Reason ?? "").Trim();
        if (reason.Length > 500) throw new RequestValidationException("reason", "too_long", "Keep the reason under 500 characters.");
        row.ReviewReason = reason.Length == 0 ? null : reason;
        row.ReviewedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        if (row.Status == ExperienceStatus.Approved) await MatchAsync(id, ct);
        return await AdminGetAsync(id, ct);
    }

    public async Task<AdminExperienceDto> UpdateMatchAsync(int matchId, UpdateExperienceMatchRequest r, CancellationToken ct)
    {
        var match = await db.ExperienceQuestionMatches.SingleOrDefaultAsync(m => m.Id == matchId, ct)
            ?? throw new NotFoundException("ExperienceQuestionMatch", matchId);
        match.Status = r.Status ?? throw new RequestValidationException("status", "required", "Choose confirmed, dismissed or suggested.");
        await db.SaveChangesAsync(ct);
        return await AdminGetAsync(match.ExperienceId, ct);
    }

    /// <summary>
    /// The matching job: compares each question of the experience with every bank question (normalised text, character
    /// trigrams, both languages) and stores the best pairs above <see cref="MatchThreshold"/> as suggestions. Pairs an
    /// administrator already confirmed or dismissed are kept as they are.
    /// </summary>
    public async Task<AdminExperienceDto> MatchAsync(int id, CancellationToken ct)
    {
        var row = await db.InterviewExperiences.Include(e => e.Matches).SingleOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("InterviewExperience", id);
        var bank = (await db.InterviewQuestions.AsNoTracking().Select(q => new { q.Id, q.QuestionEn, q.QuestionAr }).ToListAsync(ct))
            .Select(q => (q.Id, En: Trigrams(q.QuestionEn), Ar: Trigrams(q.QuestionAr))).ToList();

        db.ExperienceQuestionMatches.RemoveRange(row.Matches.Where(m => m.Status == ExperienceMatchStatus.Suggested));
        var decided = row.Matches.Where(m => m.Status != ExperienceMatchStatus.Suggested)
            .Select(m => (m.QuestionIndex, m.InterviewQuestionId)).ToHashSet();
        var questions = ReadQuestions(row);
        for (var i = 0; i < questions.Count; i++)
        {
            var grams = Trigrams(questions[i]);
            if (grams.Count < 4) continue;
            foreach (var (qid, score) in bank
                .Select(b => (b.Id, Score: Math.Max(Dice(grams, b.En), Dice(grams, b.Ar))))
                .Where(x => x.Score >= MatchThreshold && !decided.Contains((i, x.Id)))
                .OrderByDescending(x => x.Score).Take(SuggestionsPerQuestion))
            {
                db.ExperienceQuestionMatches.Add(new ExperienceQuestionMatch
                {
                    ExperienceId = row.Id, QuestionIndex = i, InterviewQuestionId = qid, Score = score,
                    Status = ExperienceMatchStatus.Suggested,
                });
            }
        }
        await db.SaveChangesAsync(ct);
        return await AdminGetAsync(id, ct);
    }

    // ---------- Text similarity ----------

    /// <summary>
    /// Lower case, no diacritics or tatweel, one form of alef/yeh/teh marbuta, letters and digits only (plus # and + so
    /// C# and C++ survive), single spaces.
    /// </summary>
    public static string Normalize(string text)
    {
        var sb = new StringBuilder(text.Length);
        foreach (var raw in text.Normalize(NormalizationForm.FormD))
        {
            var c = char.ToLowerInvariant(raw);
            var cat = CharUnicodeInfo.GetUnicodeCategory(c);
            if (cat == UnicodeCategory.NonSpacingMark || c == 'ـ') continue;
            c = c switch { 'أ' or 'إ' or 'آ' => 'ا', 'ى' => 'ي', 'ة' => 'ه', _ => c };
            sb.Append(char.IsLetterOrDigit(c) || c is '#' or '+' ? c : ' ');
        }
        return MultiSpace().Replace(sb.ToString(), " ").Trim();
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpace();

    private static HashSet<string> Trigrams(string text)
    {
        var s = " " + Normalize(text) + " ";
        var set = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i + 3 <= s.Length; i++) set.Add(s.Substring(i, 3));
        return set;
    }

    public static double Similarity(string a, string b) => Dice(Trigrams(a), Trigrams(b));

    private static double Dice(HashSet<string> a, HashSet<string> b)
    {
        if (a.Count == 0 || b.Count == 0) return 0;
        var (small, large) = a.Count <= b.Count ? (a, b) : (b, a);
        var common = small.Count(large.Contains);
        return 2.0 * common / (a.Count + b.Count);
    }
}
