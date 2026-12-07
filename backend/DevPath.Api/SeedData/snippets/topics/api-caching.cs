// A bounded memory cache, a validated versioned key, and invalidation next to the write.
builder.Services.AddMemoryCache(o => o.SizeLimit = 1_000);

app.MapGet("/api/reports/low-stock", async (int threshold, IMemoryCache cache, ReportService reports) =>
{
    if (threshold is < 1 or > 1000) return Results.BadRequest("threshold must be 1-1000");

    var report = await cache.GetOrCreateAsync($"report:low-stock:v1:{threshold}", entry =>
    {
        entry.Size = 1;                                                 // counts against SizeLimit
        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5);
        return reports.BuildLowStockAsync(threshold);                   // returns DTOs, not entities
    });
    return Results.Ok(report);
});

public sealed class StockService(AppDb db, IMemoryCache cache)
{
    public async Task SetStockAsync(int id, int stock, CancellationToken ct)
    {
        var product = await db.Products.FindAsync([id], ct) ?? throw new KeyNotFoundException();
        product.Stock = stock;
        await db.SaveChangesAsync(ct);
        for (var t = 1; t <= 50; t++) cache.Remove($"report:low-stock:v1:{t}"); // or HybridCache.RemoveByTagAsync("reports")
    }
}
