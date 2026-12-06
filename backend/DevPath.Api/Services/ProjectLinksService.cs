using DevPath.Api.Data;
using DevPath.Api.DTOs;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>
/// A learner's links for a main project, kept in one row (<see cref="ProjectRepository"/>): the code repository, the
/// live link and its last check, and the /showcase opt-in. Also builds the public /showcase list.
/// </summary>
public class ProjectLinksService(AppDbContext db, ILiveSiteProber prober, TimeProvider clock, ICurrentUser currentUser)
{
    public const int LiveUrlMaxLength = 300;
    /// <summary>A manual check within this window returns the stored result instead of probing again.</summary>
    public static readonly TimeSpan ManualCheckCooldown = TimeSpan.FromSeconds(30);

    public async Task<ProjectLinksDto> GetAsync(int projectId, CancellationToken ct) =>
        ToDto(await db.ProjectRepositories.AsNoTracking().SingleOrDefaultAsync(r => r.ProjectId == projectId, ct));

    /// <summary>Saves both links in one row; a new or changed live link is checked right away.</summary>
    public async Task<ProjectLinksDto> SaveAsync(int projectId, string? repositoryUrl, string? liveUrl, CancellationToken ct)
    {
        if (!await db.Projects.AnyAsync(p => p.Id == projectId, ct)) throw new NotFoundException("Project", projectId);
        var repo = string.IsNullOrWhiteSpace(repositoryUrl) ? null : repositoryUrl.Trim();
        var live = NormalizeLiveUrl(liveUrl);
        var row = await db.ProjectRepositories.SingleOrDefaultAsync(r => r.ProjectId == projectId, ct);
        var now = clock.GetUtcNow().UtcDateTime;

        if (repo is null && live is null)
        {
            if (row is not null) db.ProjectRepositories.Remove(row);
            await db.SaveChangesAsync(ct);
            return ToDto(null);
        }
        if (row is null)
        {
            row = new ProjectRepository { ProjectId = projectId };
            db.ProjectRepositories.Add(row);
        }
        var liveChanged = !string.Equals(row.LiveUrl, live, StringComparison.Ordinal);
        row.RepositoryUrl = repo;
        row.LiveUrl = live;
        row.UpdatedAt = now;
        if (liveChanged)
        {
            row.LiveStatus = LiveStatus.Unknown;
            row.LiveCheckedAt = null;
        }
        await db.SaveChangesAsync(ct);
        if (liveChanged && live is not null) await ProbeAsync(row, ct);
        return ToDto(row);
    }

    /// <summary>The "check the link" button: probes the saved live link now (at most once per 30 seconds).</summary>
    public async Task<ProjectLinksDto> CheckAsync(int projectId, CancellationToken ct)
    {
        var row = await db.ProjectRepositories.SingleOrDefaultAsync(r => r.ProjectId == projectId, ct);
        if (row?.LiveUrl is null) throw new BusinessRuleException("live_url_required", "Save a live link first.");
        if (row.LiveCheckedAt is { } last && clock.GetUtcNow().UtcDateTime - last < ManualCheckCooldown) return ToDto(row);
        await ProbeAsync(row, ct);
        return ToDto(row);
    }

    public async Task<ProjectLinksDto> SetShowcaseAsync(int projectId, bool show, CancellationToken ct)
    {
        var row = await db.ProjectRepositories.SingleOrDefaultAsync(r => r.ProjectId == projectId, ct);
        if (row is null)
        {
            if (!show) return ToDto(null);
            throw new BusinessRuleException("live_url_required", "Save a live link first.");
        }
        row.ShowInShowcase = show;
        row.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return ToDto(row);
    }

    /// <summary>
    /// The public /showcase list. Only rows whose owner opted in, with a live link and a finished code review of that
    /// project; a link is never returned for a project whose owner did not turn sharing on.
    /// </summary>
    public async Task<IReadOnlyList<ShowcaseProjectDto>> ShowcaseAsync(CancellationToken ct)
    {
        var rows = await db.ProjectRepositories.IgnoreQueryFilters().AsNoTracking()
            .Where(r => r.ShowInShowcase && r.LiveUrl != null
                && db.ProjectReviewRequests.Any(q => q.RequesterId == r.UserId && q.ProjectId == r.ProjectId && q.Status == ReviewRequestStatus.Completed)
                && db.Users.Any(u => u.Id == r.UserId && u.Status == AccountStatus.Approved))
            .OrderByDescending(r => r.UpdatedAt)
            .Select(r => new
            {
                r.ProjectId, r.Project.TitleEn, r.Project.TitleAr, r.Project.TechStack, r.LiveUrl, r.RepositoryUrl, r.LiveStatus, r.LiveCheckedAt,
                Name = db.Users.Where(u => u.Id == r.UserId).Select(u => u.FullName).FirstOrDefault(),
            })
            .Take(200).ToListAsync(ct);
        return rows.Select(r => new ShowcaseProjectDto(r.ProjectId, r.TitleEn, r.TitleAr, r.TechStack, FirstName(r.Name),
            r.LiveUrl!, r.RepositoryUrl, true, Status(r.LiveStatus), r.LiveCheckedAt)).ToList();
    }

    /// <summary>The background job: re-checks opted-in live links not checked within <paramref name="olderThan"/>.</summary>
    public async Task<int> RecheckShowcaseAsync(TimeSpan olderThan, CancellationToken ct)
    {
        var before = clock.GetUtcNow().UtcDateTime - olderThan;
        var due = await db.ProjectRepositories.IgnoreQueryFilters()
            .Where(r => r.ShowInShowcase && r.LiveUrl != null && (r.LiveCheckedAt == null || r.LiveCheckedAt < before))
            .OrderBy(r => r.LiveCheckedAt).Take(50).ToListAsync(ct);
        foreach (var row in due) await ProbeAsync(row, ct);
        return due.Count;
    }

    // ------------------------------------------------------------------ helpers

    private async Task ProbeAsync(ProjectRepository row, CancellationToken ct)
    {
        row.LiveStatus = await prober.ProbeAsync(row.LiveUrl!, ct);
        row.LiveCheckedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Trims the live link and checks it: https only, at most 300 characters. Empty → null.</summary>
    public static string? NormalizeLiveUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        var trimmed = url.Trim();
        if (trimmed.Length > LiveUrlMaxLength)
            throw new RequestValidationException("liveUrl", "too_long", $"The live link can be at most {LiveUrlMaxLength} characters.");
        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps || string.IsNullOrEmpty(uri.Host) || trimmed.Any(char.IsWhiteSpace))
            throw new RequestValidationException("liveUrl", "https_required", "The live link must start with https://.");
        return trimmed;
    }

    public static string Status(LiveStatus s) => s.ToString().ToLowerInvariant();

    private static string FirstName(string? fullName) =>
        (fullName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).FirstOrDefault() ?? "";

    public static ProjectLinksDto ToDto(ProjectRepository? r) =>
        new(r?.RepositoryUrl, r?.LiveUrl, Status(r?.LiveStatus ?? LiveStatus.Unknown), r?.LiveCheckedAt, r?.ShowInShowcase ?? false);
}
