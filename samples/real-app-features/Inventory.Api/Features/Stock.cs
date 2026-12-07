using Inventory.Api.Models;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Options;

namespace Inventory.Api.Features;

/// <summary>Builds the low-stock report. Counting the builds lets the tests prove the cache works.</summary>
public sealed class ReportService(InventoryStore store)
{
    private int _builds;
    public int Builds => _builds;

    public async Task<List<LowStockLine>> BuildLowStockAsync(int threshold, CancellationToken ct)
    {
        Interlocked.Increment(ref _builds);
        await Task.Delay(50, ct); // stands in for a heavy query
        return store.Read(products => products
            .Where(p => p.Stock < threshold)
            .OrderBy(p => p.Stock).ThenBy(p => p.Id)
            .Select(p => new LowStockLine(p.Id, p.Name, p.Stock, p.ReorderLevel))
            .ToList());
    }
}

public static class StockEndpoints
{
    public const string ReportsTag = "reports";
    public const string ProductsTag = "products";

    public static void MapStock(this IEndpointRouteBuilder app)
    {
        // Output caching: the whole response, shared by everyone, evicted by tag after a write.
        app.MapGet("/api/products", (InventoryStore store) =>
                store.Read(products => products.Select(p => new { p.Id, p.Name, p.Stock, p.ReorderLevel, hasImage = p.ImageFile != null }).ToList()))
            .CacheOutput(p => p.Expire(TimeSpan.FromMinutes(1)).Tag(ProductsTag));

        app.MapPut("/api/products/{id:int}/stock", SetStock).RequireAuthorization();

        app.MapGet("/api/reports/low-stock", LowStock);
    }

    private static async Task<IResult> SetStock(int id, StockUpdate body, InventoryStore store, IOptions<EmailOptions> email,
        HybridCache cache, IOutputCacheStore outputCache, CancellationToken ct)
    {
        if (body.Stock < 0) return Results.BadRequest(new { error = "stock cannot be negative" });

        // The change and its email are one write, like one SaveChanges: both happen or neither does.
        var found = store.Write((products, outbox) =>
        {
            var product = products.FirstOrDefault(p => p.Id == id);
            if (product is null) return false;
            var wasLow = product.Stock < product.ReorderLevel;
            product.Stock = body.Stock;
            if (!wasLow && product.Stock < product.ReorderLevel)
                outbox.Add(new OutboxMessage
                {
                    To = email.Value.PurchasingTo,
                    Subject = $"Low stock: {product.Name}",
                    HtmlBody = EmailTemplates.Render(EmailTemplates.LowStock, new Dictionary<string, string>
                    {
                        ["name"] = product.Name, ["stock"] = $"{product.Stock}", ["level"] = $"{product.ReorderLevel}",
                    }),
                });
            return true;
        });
        if (!found) return Results.NotFound();

        // Invalidate next to the write, so no path can change stock and leave old reports behind.
        await cache.RemoveByTagAsync(ReportsTag, ct);
        await outputCache.EvictByTagAsync(ProductsTag, ct);
        return Results.Ok(); // the email is sent later by OutboxSender; this request never waits for it
    }

    private static async Task<IResult> LowStock(int? threshold, HybridCache cache, ReportService reports, CancellationToken ct)
    {
        var t = threshold ?? 10;
        if (t is < 1 or > 1000) return Results.BadRequest(new { error = "threshold must be between 1 and 1000" });

        // A versioned key from a validated value: a small, known set of keys.
        var report = await cache.GetOrCreateAsync(
            $"report:low-stock:v1:{t}",
            async token => await reports.BuildLowStockAsync(t, token),
            new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(5), LocalCacheExpiration = TimeSpan.FromMinutes(5) },
            tags: [ReportsTag],
            cancellationToken: ct);
        return Results.Ok(report);
    }
}
