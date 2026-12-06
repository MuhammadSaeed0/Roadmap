using System.Text.Json;
using DevPath.Api.Data;
using DevPath.Api.DTOs;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>Interview-English progress, saved with the account so it follows the learner to every device.</summary>
public class InterviewEnglishService(AppDbContext db, TimeProvider clock)
{
    /// <summary>The nine exercises (ids from frontend/src/app/features/interviews/interview-english.data.ts).</summary>
    public static readonly IReadOnlyList<string> ExerciseIds =
    [
        "about-yourself", "project-one-minute", "bug-you-fixed", "why-this-role", "teammate-disagreement",
        "non-technical-concept", "when-stuck", "two-years", "questions-for-us",
    ];

    public static readonly IReadOnlyList<string> CriterionKeys = ["structure", "clarity", "accuracy", "length"];

    public async Task<IReadOnlyList<InterviewEnglishProgressDto>> ListAsync(CancellationToken ct) =>
        (await db.InterviewEnglishAttempts.AsNoTracking().ToListAsync(ct))
            .Where(a => ExerciseIds.Contains(a.ExerciseId))
            .OrderBy(a => ExerciseIds.ToList().IndexOf(a.ExerciseId))
            .Select(ToDto).ToList();

    /// <summary>
    /// Records an attempt now, or at <paramref name="at"/> when moving progress kept in the browser before (the later
    /// time wins, never one in the future). Criteria sent with it are merged in.
    /// </summary>
    public async Task<InterviewEnglishProgressDto> RecordAttemptAsync(string exerciseId, DateTime? at,
        IReadOnlyDictionary<string, bool>? criteria, CancellationToken ct)
    {
        Check(exerciseId);
        var now = clock.GetUtcNow().UtcDateTime;
        var when = at is { } t && t.ToUniversalTime() <= now ? t.ToUniversalTime() : now;
        var row = await db.InterviewEnglishAttempts.SingleOrDefaultAsync(a => a.ExerciseId == exerciseId, ct);
        if (row is null)
        {
            row = new InterviewEnglishAttempt { ExerciseId = exerciseId, LastAttemptAt = when };
            db.InterviewEnglishAttempts.Add(row);
        }
        else if (when > row.LastAttemptAt) row.LastAttemptAt = when;
        if (criteria is not null) row.Criteria = Merge(row.Criteria, criteria);
        await db.SaveChangesAsync(ct);
        return ToDto(row);
    }

    /// <summary>The self-rating opens with the model answer, after the first recording.</summary>
    public async Task<InterviewEnglishProgressDto> SetCriteriaAsync(string exerciseId, IReadOnlyDictionary<string, bool> criteria, CancellationToken ct)
    {
        Check(exerciseId);
        var row = await db.InterviewEnglishAttempts.SingleOrDefaultAsync(a => a.ExerciseId == exerciseId, ct)
            ?? throw new BusinessRuleException("attempt_required", "Record the exercise once before rating it.");
        row.Criteria = Merge(row.Criteria, criteria);
        await db.SaveChangesAsync(ct);
        return ToDto(row);
    }

    /// <summary>How many of the nine exercises the account has recorded.</summary>
    public Task<int> PractisedCountAsync(CancellationToken ct) =>
        db.InterviewEnglishAttempts.CountAsync(a => ExerciseIds.Contains(a.ExerciseId), ct);

    private static void Check(string exerciseId)
    {
        if (!ExerciseIds.Contains(exerciseId)) throw new NotFoundException("InterviewEnglishExercise", exerciseId);
    }

    private static string Merge(string stored, IReadOnlyDictionary<string, bool> changes)
    {
        var current = Read(stored);
        foreach (var (key, value) in changes)
        {
            if (!CriterionKeys.Contains(key))
                throw new RequestValidationException("criteria", "invalid_criterion", $"Unknown criterion '{key}'.");
            current[key] = value;
        }
        return JsonSerializer.Serialize(current);
    }

    private static Dictionary<string, bool> Read(string json)
    {
        try { return JsonSerializer.Deserialize<Dictionary<string, bool>>(json) ?? []; }
        catch (JsonException) { return []; }
    }

    private static InterviewEnglishProgressDto ToDto(InterviewEnglishAttempt a) => new(a.ExerciseId, a.LastAttemptAt, Read(a.Criteria));
}
