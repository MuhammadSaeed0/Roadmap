// A queue between the request and a background worker, with a scope per job.
builder.Services.AddSingleton(Channel.CreateBounded<StockChanged>(1000));
builder.Services.AddHostedService<LowStockWorker>();

public sealed record StockChanged(int ProductId, int Stock);

public sealed class LowStockWorker(Channel<StockChanged> queue, IServiceScopeFactory scopes, ILogger<LowStockWorker> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var change in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();          // a fresh DbContext per job
                var alerts = scope.ServiceProvider.GetRequiredService<LowStockAlerts>();
                await alerts.HandleAsync(change, stoppingToken);            // idempotent: once per product per day
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Low-stock job for product {ProductId} failed", change.ProductId);
            }
        }
    }
}
