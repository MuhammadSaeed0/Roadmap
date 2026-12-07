using System.Net;
using System.Net.Http.Json;
using Inventory.Api.Features;
using Inventory.Api.Models;
using Microsoft.Extensions.DependencyInjection;

namespace Inventory.Api.Tests;

public class CacheTests
{
    [Fact]
    public async Task The_report_is_built_once_and_rebuilt_after_a_stock_change()
    {
        using var app = new TestApp();
        var client = app.SignedIn();
        var reports = app.Services.GetRequiredService<ReportService>();

        var first = await client.GetFromJsonAsync<List<LowStockLine>>("/api/reports/low-stock?threshold=5");
        var second = await client.GetFromJsonAsync<List<LowStockLine>>("/api/reports/low-stock?threshold=5");
        Assert.Equal(1, reports.Builds);
        Assert.Equal(["Mouse"], first!.Select(l => l.Name));
        Assert.Equal(first!.Select(l => l.Name), second!.Select(l => l.Name));

        await client.PutAsJsonAsync("/api/products/1/stock", new StockUpdate(1));
        var third = await client.GetFromJsonAsync<List<LowStockLine>>("/api/reports/low-stock?threshold=5");
        Assert.Equal(2, reports.Builds);
        Assert.Equal(["Keyboard", "Mouse"], third!.Select(l => l.Name));
    }

    [Fact]
    public async Task Concurrent_misses_build_the_report_once()
    {
        using var app = new TestApp();
        var client = app.SignedIn();
        await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => client.GetAsync("/api/reports/low-stock?threshold=7")));
        Assert.Equal(1, app.Services.GetRequiredService<ReportService>().Builds);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("1001")]
    public async Task A_threshold_outside_1_to_1000_is_400(string threshold)
    {
        using var app = new TestApp();
        var response = await app.SignedIn().GetAsync($"/api/reports/low-stock?threshold={threshold}");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task The_cached_product_list_shows_the_new_stock_after_a_write()
    {
        using var app = new TestApp();
        var client = app.SignedIn();
        Assert.Contains("\"stock\":20", await client.GetStringAsync("/api/products"));

        await client.PutAsJsonAsync("/api/products/1/stock", new StockUpdate(15));

        Assert.Contains("\"stock\":15", await client.GetStringAsync("/api/products"));
    }
}

public class CleanupTests
{
    [Fact]
    public async Task Cleanup_deletes_only_old_files_no_product_uses_and_running_twice_is_safe()
    {
        using var app = new TestApp();
        Directory.CreateDirectory(app.StorageRoot);
        var store = app.Services.GetRequiredService<InventoryStore>();
        store.Write((products, _) => products[0].ImageFile = "in-use.png");

        var old = app.Clock.GetUtcNow().UtcDateTime.AddDays(-2);
        foreach (var name in new[] { "in-use.png", "orphan.png", "fresh-orphan.png" })
            await File.WriteAllBytesAsync(Path.Combine(app.StorageRoot, name), [1]);
        File.SetLastWriteTimeUtc(Path.Combine(app.StorageRoot, "in-use.png"), old);
        File.SetLastWriteTimeUtc(Path.Combine(app.StorageRoot, "orphan.png"), old);
        File.SetLastWriteTimeUtc(Path.Combine(app.StorageRoot, "fresh-orphan.png"), app.Clock.GetUtcNow().UtcDateTime);

        Assert.Equal(1, await app.InScope(sp => sp.GetRequiredService<OrphanFileCleaner>().RunAsync()));
        Assert.Equal(0, await app.InScope(sp => sp.GetRequiredService<OrphanFileCleaner>().RunAsync()));

        var left = Directory.GetFiles(app.StorageRoot).Select(Path.GetFileName).Order();
        Assert.Equal(["fresh-orphan.png", "in-use.png"], left);
    }
}
