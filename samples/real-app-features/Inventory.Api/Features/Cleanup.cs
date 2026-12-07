using Inventory.Api.Models;
using Microsoft.Extensions.Options;

namespace Inventory.Api.Features;

/// <summary>Deletes stored files that no product points to and that are older than a day.</summary>
public sealed class OrphanFileCleaner(InventoryStore store, IOptions<StorageOptions> storage, TimeProvider clock, ILogger<OrphanFileCleaner> log)
{
    public static readonly TimeSpan MinAge = TimeSpan.FromDays(1); // a file being uploaded right now is not an orphan yet

    public Task<int> RunAsync(CancellationToken ct = default)
    {
        var root = storage.Value.Root;
        if (!Directory.Exists(root)) return Task.FromResult(0);

        var referenced = store.Read(products => products.Where(p => p.ImageFile != null).Select(p => p.ImageFile!).ToHashSet());
        var cutoff = clock.GetUtcNow() - MinAge;
        var deleted = 0;
        foreach (var path in Directory.EnumerateFiles(root))
        {
            ct.ThrowIfCancellationRequested();
            if (referenced.Contains(Path.GetFileName(path))) continue;
            if (File.GetLastWriteTimeUtc(path) > cutoff.UtcDateTime) continue;
            File.Delete(path); // running again finds nothing left to delete: the job is idempotent
            deleted++;
        }
        log.LogInformation("Cleanup deleted {Count} orphan files", deleted);
        return Task.FromResult(deleted);
    }
}

/// <summary>Runs the cleaner once a night, in its own scope, and stops cleanly on shutdown.</summary>
public sealed class NightlyCleanup(IServiceScopeFactory scopes, IConfiguration config, ILogger<NightlyCleanup> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(config.GetValue("Cleanup:IntervalHours", 24.0)));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<OrphanFileCleaner>().RunAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Cleanup failed; trying again on the next run");
            }
        }
    }
}
