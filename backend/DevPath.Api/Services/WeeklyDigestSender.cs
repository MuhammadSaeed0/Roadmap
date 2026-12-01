using DevPath.Api.Data;
using DevPath.Api.Models;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>
/// The opt-in weekly email (approved by the owner on 2026-12-01): the week's study time and completed topics, the
/// topics due for review, and where the learner left off, with one button to the right page. Only approved accounts
/// with a confirmed email that turned it on in Settings get it, at most once a week, and every email carries a one-click
/// unsubscribe link that works without signing in.
///
/// It runs outside any request, so every query ignores the per-user filters and names the user explicitly.
/// The email provider limits how many emails go out a day (Brevo's free plan), so at most Digest:MaxPerDay are sent
/// in any 24 hours; whoever is left waits for the next run.
/// </summary>
public class WeeklyDigestSender(AppDbContext db, IAccountEmailSender sender, AccountEmails emails, IDataProtectionProvider protection,
    TimeProvider clock, IConfiguration config, ILogger<WeeklyDigestSender> logger)
{
    private const string Purpose = "devpath.weekly-digest.unsubscribe";
    private readonly IDataProtector _protector = protection.CreateProtector(Purpose);

    /// <summary>A signed token naming the account, for the unsubscribe link. It can't be forged or changed.</summary>
    public string UnsubscribeToken(string userId) => _protector.Protect(userId);

    /// <summary>Turns the weekly email off for the account the token names. False when the token is not one of ours.</summary>
    public async Task<bool> UnsubscribeAsync(string token, CancellationToken ct)
    {
        string userId;
        try { userId = _protector.Unprotect(token); }
        catch (System.Security.Cryptography.CryptographicException) { return false; }
        var pref = await db.LearningPreferences.IgnoreQueryFilters().SingleOrDefaultAsync(p => p.UserId == userId, ct);
        if (pref is null) return true;   // nothing to turn off
        pref.WeeklyDigest = false;
        pref.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>Sends the emails that are due now. Returns how many went out.</summary>
    public async Task<int> SendDueAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var maxPerDay = Math.Max(0, config.GetValue("Digest:MaxPerDay", 250));
        var sentLastDay = await db.LearningPreferences.IgnoreQueryFilters().CountAsync(p => p.LastDigestSentAt > now.AddDays(-1), ct);
        var budget = maxPerDay - sentLastDay;
        if (budget <= 0) return 0;

        // A week since the last one; an hour's slack so the hourly run doesn't push it a day later each week.
        var dueBefore = now.AddDays(-7).AddHours(1);
        var due = await (
            from p in db.LearningPreferences.IgnoreQueryFilters()
            join u in db.Users on p.UserId equals u.Id
            where p.WeeklyDigest && (p.LastDigestSentAt == null || p.LastDigestSentAt <= dueBefore)
                  && u.Status == AccountStatus.Approved && u.EmailConfirmed && u.Email != null
            orderby p.LastDigestSentAt
            select new { p.UserId, Email = u.Email!, u.FullName })
            .Take(budget).ToListAsync(ct);

        var sent = 0;
        foreach (var user in due)
        {
            var message = await BuildAsync(user.UserId, user.Email, user.FullName, now, ct);
            try
            {
                await sender.SendAsync(message, ct);
            }
            catch (EmailDeliveryException e)
            {
                // The provider is refusing (limit reached, outage): stop here and try the rest on the next run.
                logger.LogWarning("Weekly email stopped after {Sent}: {Reason}", sent, e.Message);
                break;
            }
            var pref = await db.LearningPreferences.IgnoreQueryFilters().SingleAsync(p => p.UserId == user.UserId, ct);
            pref.LastDigestSentAt = now;
            await db.SaveChangesAsync(ct);
            sent++;
        }
        if (sent > 0) logger.LogInformation("Sent {Count} weekly emails", sent);
        return sent;
    }

    private async Task<EmailMessage> BuildAsync(string userId, string email, string name, DateTime now, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(now);
        var weekAgo = today.AddDays(-7);
        var minutes = await db.StudySessions.IgnoreQueryFilters()
            .Where(s => s.UserId == userId && s.SessionDate > weekAgo).SumAsync(s => (int?)s.ActualMinutes, ct) ?? 0;
        var completed = await db.TopicProgress.IgnoreQueryFilters()
            .CountAsync(p => p.UserId == userId && p.CompletedAt > now.AddDays(-7), ct);
        var dueReviews = await db.ReviewSchedules.IgnoreQueryFilters()
            .Where(r => r.UserId == userId && r.NextReviewOn <= today && !r.Topic.IsDraft)
            .OrderBy(r => r.NextReviewOn)
            .Select(r => new { r.Topic.TitleEn, r.Topic.TitleAr }).ToListAsync(ct);
        var current = await db.TopicProgress.IgnoreQueryFilters()
            .Where(p => p.UserId == userId && p.Status == TopicStatus.InProgress && !p.Topic.IsDraft)
            .OrderByDescending(p => p.UpdatedAt)
            .Select(p => new { p.TopicId, p.Topic.TitleEn, p.Topic.TitleAr }).FirstOrDefaultAsync(ct);

        var ar = new List<string> { "هذا ملخص أسبوعك في مسار المبرمج:" };
        var en = new List<string> { "Here is your week on DevPath:" };
        if (minutes > 0 || completed > 0)
        {
            ar.Add($"درست {minutes} دقيقة هذا الأسبوع، وأكملت {completed} موضوعًا.");
            en.Add($"You studied {minutes} minutes this week and completed {completed} topic{(completed == 1 ? "" : "s")}.");
        }
        else
        {
            ar.Add("لم تسجّل دراسة هذا الأسبوع، وخطوة صغيرة اليوم تكفي للعودة.");
            en.Add("You didn't log any study this week. One small step today is enough to get going again.");
        }
        if (dueReviews.Count > 0)
        {
            var listAr = string.Join("، ", dueReviews.Take(3).Select(t => string.IsNullOrWhiteSpace(t.TitleAr) ? t.TitleEn : t.TitleAr));
            var listEn = string.Join(", ", dueReviews.Take(3).Select(t => t.TitleEn));
            var more = dueReviews.Count > 3;
            ar.Add($"مستحق للمراجعة {dueReviews.Count} موضوعًا: {listAr}{(more ? "، وغيرها" : "")}.");
            en.Add($"{dueReviews.Count} topic{(dueReviews.Count == 1 ? " is" : "s are")} due for review: {listEn}{(more ? ", and more" : "")}.");
        }
        if (current is not null)
        {
            ar.Add($"تابع من حيث توقفت: {(string.IsNullOrWhiteSpace(current.TitleAr) ? current.TitleEn : current.TitleAr)}.");
            en.Add($"Pick up where you left off: {current.TitleEn}.");
        }

        var (link, buttonAr, buttonEn) = dueReviews.Count > 0
            ? (emails.Link("/skills?tab=reviews&view=review"), "ابدأ المراجعة", "Start reviewing")
            : current is not null
                ? (emails.Link($"/topics/{current.TopicId}"), "تابع التعلم", "Continue learning")
                : (emails.Link("/roadmap"), "افتح خارطة الطريق", "Open your roadmap");
        var unsubscribe = emails.Link("/unsubscribe", UnsubscribeToken(userId));
        return emails.WeeklyDigest(email, name, [.. ar], [.. en], buttonAr, buttonEn, link, unsubscribe);
    }
}

/// <summary>Runs the weekly email once an hour while the site is running (the host may pause an idle site; it catches up when it wakes).</summary>
public class WeeklyDigestService(IServiceScopeFactory scopes, ILogger<WeeklyDigestService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Let start-up (migrations, seeding) finish first.
        try { await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken); } catch (OperationCanceledException) { return; }
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<WeeklyDigestSender>().SendDueAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception e)
            {
                logger.LogError(e, "Weekly email run failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
