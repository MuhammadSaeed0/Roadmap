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

    private const string ComebackPrefix = "comeback:";

    /// <summary>A signed token naming the account, for the unsubscribe link. It can't be forged or changed.</summary>
    public string UnsubscribeToken(string userId) => _protector.Protect(userId);

    /// <summary>The same, for the comeback email: the link turns that email off instead of the weekly one.</summary>
    public string ComebackUnsubscribeToken(string userId) => _protector.Protect(ComebackPrefix + userId);

    /// <summary>Turns the weekly email off for the account the token names. False when the token is not one of ours.</summary>
    public async Task<bool> UnsubscribeAsync(string token, CancellationToken ct)
    {
        string payload;
        try { payload = _protector.Unprotect(token); }
        catch (System.Security.Cryptography.CryptographicException) { return false; }
        var comeback = payload.StartsWith(ComebackPrefix, StringComparison.Ordinal);
        var userId = comeback ? payload[ComebackPrefix.Length..] : payload;
        var pref = await db.LearningPreferences.IgnoreQueryFilters().SingleOrDefaultAsync(p => p.UserId == userId, ct);
        if (pref is null)
        {
            if (!comeback) return true;   // the weekly email is off without a row; the comeback one is on, so keep a row saying off
            if (!await db.Users.AnyAsync(u => u.Id == userId, ct)) return true;
            pref = new LearningPreference { UserId = userId };
            db.LearningPreferences.Add(pref);
        }
        if (comeback) pref.ComebackReminder = false; else pref.WeeklyDigest = false;
        pref.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>Sends the emails that are due now. Returns how many went out.</summary>
    public async Task<int> SendDueAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var maxPerDay = Math.Max(0, config.GetValue("Digest:MaxPerDay", 250));
        var sentLastDay = await SentLastDayAsync(now, ct);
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

    /// <summary>Emails of both kinds sent in the last 24 hours, for the provider's daily limit.</summary>
    private Task<int> SentLastDayAsync(DateTime now, CancellationToken ct) =>
        db.LearningPreferences.IgnoreQueryFilters().CountAsync(p => p.LastDigestSentAt > now.AddDays(-1) || p.LastComebackSentAt > now.AddDays(-1), ct);

    /// <summary>Days away before the first comeback email, and the longest absence it is still sent for.</summary>
    public const int ComebackAfterDays = 1, ComebackUntilDays = 30;

    /// <summary>
    /// The comeback email, once per absence (changed 2026-12-15 from one a day, which reached the same learners daily):
    /// learners who studied before (a topic touched or a study session logged) and haven't opened the site for a day get
    /// one email pointing at where they left off. No other goes out until they come back and then go away again, and none
    /// after 30 days away. Opening the app counts as coming back (AppUser.LastSeenAt, from /api/auth/me), as do signing in
    /// and studying. Not on the day a weekly email went out, and only to approved accounts with a confirmed email that
    /// didn't turn it off. Returns how many went out.
    /// </summary>
    public async Task<int> SendComebackDueAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var maxPerDay = Math.Max(0, config.GetValue("Digest:MaxPerDay", 250));
        var budget = maxPerDay - await SentLastDayAsync(now, ct);
        if (budget <= 0) return 0;

        var lastTopic = await db.TopicProgress.IgnoreQueryFilters()
            .GroupBy(p => p.UserId).Select(g => new { UserId = g.Key, At = g.Max(p => p.UpdatedAt) }).ToListAsync(ct);
        var lastSession = await db.StudySessions.IgnoreQueryFilters()
            .GroupBy(s => s.UserId).Select(g => new { UserId = g.Key, At = g.Max(s => s.CreatedAt) }).ToListAsync(ct);
        var lastActive = new Dictionary<string, DateTime>();
        foreach (var row in lastTopic.Concat(lastSession))
            if (!lastActive.TryGetValue(row.UserId, out var at) || row.At > at) lastActive[row.UserId] = row.At;

        var from = now.AddDays(-ComebackUntilDays);
        var until = now.AddDays(-ComebackAfterDays);
        var away = lastActive.Where(kv => kv.Value >= from && kv.Value <= until).ToDictionary(kv => kv.Key, kv => kv.Value);
        if (away.Count == 0) return 0;
        var ids = away.Keys.ToList();
        var users = await db.Users.Where(u => ids.Contains(u.Id) && u.Status == AccountStatus.Approved && u.EmailConfirmed && u.Email != null)
            .Select(u => new { u.Id, Email = u.Email!, u.FullName, u.LastSignInAt, u.LastSeenAt }).ToListAsync(ct);
        var prefs = await db.LearningPreferences.IgnoreQueryFilters().Where(p => ids.Contains(p.UserId)).ToDictionaryAsync(p => p.UserId, ct);

        // "A day" is 23 hours, so the hourly run doesn't drift an hour later every day.
        var dayAgo = now.AddHours(-23);
        var due = users
            .Select(u => new { User = u, Away = Max(Max(away[u.Id], u.LastSignInAt), u.LastSeenAt), Pref = prefs.GetValueOrDefault(u.Id) })
            .Where(x => x.Away <= until
                && (x.Pref is null || (x.Pref.ComebackReminder
                    // Once per absence: a learner who got one and hasn't been back since doesn't get another.
                    && (x.Pref.LastComebackSentAt is null || x.Pref.LastComebackSentAt < x.Away)
                    && (x.Pref.LastDigestSentAt is null || x.Pref.LastDigestSentAt < dayAgo))))
            .OrderBy(x => x.Away).Take(budget).ToList();

        var sent = 0;
        foreach (var x in due)
        {
            var message = await BuildComebackAsync(x.User.Id, x.User.Email, x.User.FullName, away[x.User.Id], now, ct);
            try { await sender.SendAsync(message, ct); }
            catch (EmailDeliveryException e)
            {
                logger.LogWarning("Comeback email stopped after {Sent}: {Reason}", sent, e.Message);
                break;
            }
            var pref = x.Pref ?? await db.LearningPreferences.IgnoreQueryFilters().SingleOrDefaultAsync(p => p.UserId == x.User.Id, ct);
            if (pref is null)
            {
                pref = new LearningPreference { UserId = x.User.Id, UpdatedAt = now };
                db.LearningPreferences.Add(pref);
            }
            pref.LastComebackSentAt = now;
            await db.SaveChangesAsync(ct);
            sent++;
        }
        if (sent > 0) logger.LogInformation("Sent {Count} comeback emails", sent);
        return sent;
    }

    private static DateTime Max(DateTime a, DateTime? b) => b is { } v && v > a ? v : a;

    private async Task<EmailMessage> BuildComebackAsync(string userId, string email, string name, DateTime away, DateTime now, CancellationToken ct)
    {
        var days = Math.Max(ComebackAfterDays, (int)(now - away).TotalDays);
        var (agoAr, agoEn) = days switch
        {
            1 => ("من يوم", "a day ago"),
            2 => ("من يومين", "2 days ago"),
            <= 10 => ($"من {days} أيام", $"{days} days ago"),
            _ => ($"من {days} يومًا", $"{days} days ago"),
        };
        var current = await db.TopicProgress.IgnoreQueryFilters()
            .Where(p => p.UserId == userId && p.Status == TopicStatus.InProgress && !p.Topic.IsDraft)
            .OrderByDescending(p => p.UpdatedAt)
            .Select(p => new { p.TopicId, p.Topic.TitleEn, p.Topic.TitleAr }).FirstOrDefaultAsync(ct);
        var ar = new List<string> { $"آخر مرة ذاكرت كانت {agoAr}. ربع ساعة النهارده كفاية ترجعك للمسار." };
        var en = new List<string> { $"Your last study was {agoEn}. Fifteen minutes today is enough to get back on track." };
        if (current is not null)
        {
            ar.Add($"كنت واقف عند: {(string.IsNullOrWhiteSpace(current.TitleAr) ? current.TitleEn : current.TitleAr)}.");
            en.Add($"You stopped at: {current.TitleEn}.");
        }
        var link = current is not null ? emails.Link($"/topics/{current.TopicId}") : emails.Link("/");
        return emails.Comeback(email, name, [.. ar], [.. en], "كمّل من مكان ما وقفت", "Pick up where you left off", link,
            emails.Link("/unsubscribe", ComebackUnsubscribeToken(userId)) + "&kind=comeback");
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
                var digest = scope.ServiceProvider.GetRequiredService<WeeklyDigestSender>();
                await digest.SendDueAsync(stoppingToken);
                await digest.SendComebackDueAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception e)
            {
                logger.LogError(e, "Weekly email run failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
