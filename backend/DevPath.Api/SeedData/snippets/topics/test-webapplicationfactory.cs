// The real API in memory, with its own SQLite file and a fixed clock.
public sealed class OrdersApiFactory : WebApplicationFactory<Program>
{
    private readonly string _db = Path.Combine(Path.GetTempPath(), $"orders-{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Orders", $"Data Source={_db}");
        builder.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(new FixedClock(Now)));
    }
}

[Fact]
public async Task A_duplicate_reference_returns_409()
{
    await _client.PostAsJsonAsync("/api/orders", new { reference = "A-1", customer = "Sara", total = 10m });

    var second = await _client.PostAsJsonAsync("/api/orders", new { reference = "a-1", customer = "Mona", total = 20m });

    Assert.Equal(HttpStatusCode.Conflict, second.StatusCode); // the unique index refused it
}
