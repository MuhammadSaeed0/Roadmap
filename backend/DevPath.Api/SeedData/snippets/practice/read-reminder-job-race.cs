using Microsoft.EntityFrameworkCore;
using Clinic.Data;
using Clinic.Notifications;

namespace Clinic.Jobs;

public class ReminderJob : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(1);
    private static readonly List<int> SentThisRun = new();

    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<ReminderJob> _logger;
    private readonly TimeProvider _clock;

    public ReminderJob(IServiceScopeFactory scopes, ILogger<ReminderJob> logger, TimeProvider clock)
    {
        _scopes = scopes;
        _logger = logger;
        _clock = clock;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                _logger.LogError(e, "Reminder run failed");
            }
        }
    }

    public async Task RunOnceAsync(CancellationToken ct)
    {
        using var scope = _scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ClinicDbContext>();
        var sms = scope.ServiceProvider.GetRequiredService<ISmsSender>();

        var now = _clock.GetUtcNow().UtcDateTime;
        var windowEnd = now.AddHours(24);

        var due = await db.Appointments
            .Where(a => !a.ReminderSent && a.StartsAt > now && a.StartsAt <= windowEnd)
            .Include(a => a.Patient)
            .ToListAsync(ct);

        SentThisRun.Clear();

        await Parallel.ForEachAsync(due, new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct },
            async (appointment, token) =>
            {
                var text = $"Reminder: your appointment with Dr. {appointment.DoctorName} " +
                           $"is on {appointment.StartsAt:dd MMM HH:mm}.";
                await sms.SendAsync(appointment.Patient.Phone, text, token);
                SentThisRun.Add(appointment.Id);
            });

        foreach (var appointment in due)
        {
            appointment.ReminderSent = true;
        }
        await db.SaveChangesAsync(ct);

        _logger.LogInformation("Sent {Count} reminders", SentThisRun.Count);
    }

    public async Task<int> PurgeOldRemindersAsync(CancellationToken ct)
    {
        using var scope = _scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ClinicDbContext>();
        var cutoff = _clock.GetUtcNow().UtcDateTime.AddDays(-90);
        return await db.Appointments
            .Where(a => a.StartsAt < cutoff && a.ReminderSent)
            .ExecuteDeleteAsync(ct);
    }

    public async Task<IReadOnlyList<int>> PendingIdsAsync(CancellationToken ct)
    {
        using var scope = _scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ClinicDbContext>();
        var now = _clock.GetUtcNow().UtcDateTime;
        return await db.Appointments
            .Where(a => !a.ReminderSent && a.StartsAt > now)
            .OrderBy(a => a.StartsAt)
            .Select(a => a.Id)
            .ToListAsync(ct);
    }

    private static string Shorten(string text, int max = 160) =>
        text.Length <= max ? text : text[..(max - 1)] + "…";

    public static IReadOnlyList<int> LastRun() => SentThisRun.ToList();
}

// Program.cs (both instances run the same code)
//   builder.Services.AddHostedService<ReminderJob>();
//   builder.Services.AddSingleton(TimeProvider.System);
//
// Appointment entity
//   public class Appointment
//   {
//       public int Id { get; set; }
//       public DateTime StartsAt { get; set; }
//       public string DoctorName { get; set; } = "";
//       public bool ReminderSent { get; set; }
//       public Patient Patient { get; set; } = null!;
//   }
//
// Patient entity
//   public class Patient
//   {
//       public int Id { get; set; }
//       public string FullName { get; set; } = "";
//       public string Phone { get; set; } = "";
//       public bool OptedOutOfSms { get; set; }
//   }
//
// ISmsSender calls an external SMS provider over HTTP; one call takes 300 to 800 ms.
