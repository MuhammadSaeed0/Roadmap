using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using Orders.Api;

namespace Orders.Api.Tests;

/// <summary>A test clock: tests set the time instead of reading the real one.</summary>
public sealed class FixedClock(DateTimeOffset now) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => now;
}

/// <summary>
/// Starts the real API in memory against a real SQLite database file of its own, created fresh for each factory,
/// so unique indexes, constraints and SQL translation behave as they do outside tests.
/// To test against SQL Server instead, start a container with Testcontainers (MsSqlBuilder) and pass its connection string here.
/// </summary>
public sealed class OrdersApiFactory : WebApplicationFactory<Program>
{
    public static readonly DateTimeOffset Now = new(2026, 7, 1, 9, 30, 0, TimeSpan.Zero);
    private readonly string _databasePath = Path.Combine(Path.GetTempPath(), $"orders-tests-{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Orders", $"Data Source={_databasePath}");
        builder.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(new FixedClock(Now)));
    }

    /// <summary>Reads straight from the database with a fresh DbContext, not through the API.</summary>
    public async Task<T> InDatabase<T>(Func<OrdersDb, Task<T>> read)
    {
        using var scope = Services.CreateScope();
        return await read(scope.ServiceProvider.GetRequiredService<OrdersDb>());
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        SqliteConnection.ClearAllPools(); // release the file so it can be deleted
        File.Delete(_databasePath);
    }
}
