using DevPath.Api.Data;
using DevPath.Api.DTOs;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DevPath.Api.Services;

public class DashboardService(
    AppDbContext db, LearningStateLoader stateLoader, RecommendationService recommendations,
    ProjectService projects, ReviewService reviews, PreferenceService preferences,
    IOptions<ProgressOptions> options, TimeProvider clock)
{
    public async Task<DashboardDto> GetAsync(CancellationToken ct)
    {
        var state = await stateLoader.LoadAsync(ct);
        var pref = await preferences.GetEntityAsync(ct);
        var ranked = await recommendations.RankAsync(state, null, ct);
        // "Continue learning" points at the topic the learner touched last and hasn't finished (the owner's choice,
        // 2026-12-06); only when no topic is in progress does it fall back to the best-ranked one.
        var resume = await ResumeAsync(state, ct);
        var next = (resume is null ? null : ranked.FirstOrDefault(r => r.Topic.Id == resume.TopicId))
            ?? (resume is not null && state.ById.TryGetValue(resume.TopicId, out var started) ? new ScoredTopic(started, 0, []) : null)
            ?? ranked.FirstOrDefault();
        var top = next is not null ? (await recommendations.ToDtosAsync(state, [next], ct))[0] : null;

        var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
        var weekStart = PreferenceService.WeekStart(today, pref.WeekStartsOn);
        var sessionDays = await db.StudySessions.AsNoTracking()
            .Where(s => s.SessionDate >= today.AddDays(-400))
            .GroupBy(s => s.SessionDate)
            .Select(g => new { Date = g.Key, Minutes = g.Sum(s => s.ActualMinutes) })
            .ToListAsync(ct);

        return new DashboardDto(
            ProgressCalculator.Overall(state, options.Value),
            top,
            await projects.GetSummariesAsync(ct),
            ProgressCalculator.BySkill(state, options.Value),
            await RecentActivityAsync(ct),
            await reviews.CountDueAsync(ct),
            sessionDays.Where(d => d.Date >= weekStart && d.Date <= today).Sum(d => d.Minutes),
            Streak(sessionDays.Select(d => d.Date).ToHashSet(), today),
            pref.DailyGoalMinutes,
            sessionDays.Where(d => d.Date == today).Sum(d => d.Minutes),
            resume,
            WeekPlan(state, ranked.Select(r => r.Topic), pref.DailyGoalMinutes));
    }

    /// <summary>The in-progress topic of this roadmap the learner touched last, or null.</summary>
    private async Task<ResumeTopicDto?> ResumeAsync(LearningState state, CancellationToken ct)
    {
        var rows = await db.TopicProgress.AsNoTracking()
            .Where(p => p.Status == TopicStatus.InProgress)
            .OrderByDescending(p => p.UpdatedAt).Take(10)
            .Select(p => new { p.TopicId, p.UpdatedAt })
            .ToListAsync(ct);
        var row = rows.FirstOrDefault(r => state.ById.ContainsKey(r.TopicId));
        if (row is null) return null;
        var topic = state.ById[row.TopicId];
        return new ResumeTopicDto(topic.Id, topic.TitleEn, topic.TitleAr, row.UpdatedAt);
    }

    /// <summary>
    /// The week ahead: the next unfinished topics in the order the recommendations rank them, until they fill seven days
    /// of the daily goal (at least one topic, at most twelve).
    /// </summary>
    public static IReadOnlyList<WeekPlanTopicDto> WeekPlan(LearningState state, IEnumerable<TopicState> rankedTopics, int dailyGoalMinutes)
    {
        var budget = Math.Max(30, dailyGoalMinutes) * 7;
        var phases = state.Phases.ToDictionary(p => p.Id);
        var plan = new List<WeekPlanTopicDto>();
        var used = 0;
        foreach (var t in rankedTopics.Where(t => !t.IsDone))
        {
            if (plan.Count >= 12 || (plan.Count > 0 && used + t.Minutes > budget)) break;
            phases.TryGetValue(t.PhaseId, out var phase);
            plan.Add(new WeekPlanTopicDto(t.Id, t.TitleEn, t.TitleAr, t.Minutes, phase?.TitleEn ?? "", phase?.TitleAr ?? ""));
            used += t.Minutes;
        }
        return plan;
    }

    /// <summary>Consecutive days with at least one study session, ending today (or yesterday).</summary>
    public static int Streak(IReadOnlySet<DateOnly> days, DateOnly today)
    {
        var day = days.Contains(today) ? today : today.AddDays(-1);
        var streak = 0;
        while (days.Contains(day)) { streak++; day = day.AddDays(-1); }
        return streak;
    }

    private async Task<IReadOnlyList<ActivityDto>> RecentActivityAsync(CancellationToken ct)
    {
        const int take = 8;
        var topics = await db.TopicProgress.AsNoTracking()
            .Where(p => p.CompletedAt != null)
            .OrderByDescending(p => p.CompletedAt).Take(take)
            .Select(p => new ActivityDto(p.Status == TopicStatus.Skipped ? "topicSkipped" : "topicCompleted",
                p.Topic.TitleEn, p.Topic.TitleAr, p.CompletedAt!.Value, p.TopicId, null, null))
            .ToListAsync(ct);

        var notes = await db.Notes.AsNoTracking()
            .OrderByDescending(n => n.UpdatedAt).Take(take)
            .Select(n => new ActivityDto(n.CreatedAt == n.UpdatedAt ? "noteCreated" : "noteUpdated",
                n.Title, n.Title, n.UpdatedAt, n.Id, null, null))
            .ToListAsync(ct);

        var exercises = await db.PracticeProgress.AsNoTracking()
            .Where(p => p.CompletedAt != null)
            .OrderByDescending(p => p.CompletedAt).Take(take)
            .Select(p => new ActivityDto("exerciseCompleted", p.Exercise.TitleEn, p.Exercise.TitleAr, p.CompletedAt!.Value, p.ExerciseId, null, null))
            .ToListAsync(ct);

        var tasks = await db.ProjectTaskProgress.AsNoTracking()
            .Where(p => p.CompletedAt != null)
            .OrderByDescending(p => p.CompletedAt).Take(take)
            .Select(p => new ActivityDto("taskCompleted", p.ProjectTask.TitleEn, p.ProjectTask.TitleAr, p.CompletedAt!.Value,
                p.ProjectTaskId, p.ProjectTask.Milestone.ProjectId, null))
            .ToListAsync(ct);

        var sessions = await db.StudySessions.AsNoTracking()
            .OrderByDescending(s => s.CreatedAt).Take(take)
            .Select(s => new ActivityDto("studySession",
                s.Topic != null ? s.Topic.TitleEn : s.ProjectTask != null ? s.ProjectTask.TitleEn : "",
                s.Topic != null ? s.Topic.TitleAr : s.ProjectTask != null ? s.ProjectTask.TitleAr : "",
                s.CreatedAt, s.TopicId, null, s.ActualMinutes))
            .ToListAsync(ct);

        return topics.Concat(notes).Concat(exercises).Concat(tasks).Concat(sessions)
            .OrderByDescending(a => a.At).Take(10).ToList();
    }
}
