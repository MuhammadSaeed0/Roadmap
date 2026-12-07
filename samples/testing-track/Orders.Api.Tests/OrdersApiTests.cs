using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Orders.Api.Tests;

/// <summary>Each test gets its own app and its own database, so tests never see each other's data.</summary>
public sealed class OrdersApiTests : IDisposable
{
    private readonly OrdersApiFactory _app = new();
    private readonly HttpClient _client;

    public OrdersApiTests() => _client = _app.CreateClient();

    public void Dispose() => _app.Dispose();

    [Fact]
    public async Task Posting_an_order_returns_201_and_the_list_shows_it()
    {
        var response = await _client.PostAsJsonAsync("/api/orders", new { reference = "a-100", customer = " Sara ", total = 250.5m });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal("/api/orders/1", response.Headers.Location?.ToString());
        var list = await _client.GetFromJsonAsync<JsonArray>("/api/orders");
        var order = Assert.Single(list!)!;
        Assert.Equal("A-100", order["reference"]!.GetValue<string>());
        Assert.Equal("Sara", order["customer"]!.GetValue<string>());
        Assert.Equal(250.5m, order["total"]!.GetValue<decimal>());
    }

    [Fact]
    public async Task The_order_is_really_in_the_database_with_the_test_clock_time()
    {
        await _client.PostAsJsonAsync("/api/orders", new { reference = "A-101", customer = "Omar", total = 99m });

        var saved = await _app.InDatabase(db => db.Orders.SingleAsync());
        Assert.Equal("Omar", saved.Customer);
        Assert.Equal(OrdersApiFactory.Now, saved.CreatedAt);
    }

    [Fact]
    public async Task Invalid_input_returns_400_with_an_error_per_field()
    {
        var response = await _client.PostAsJsonAsync("/api/orders", new { reference = "", customer = "", total = 0 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.Equal(["customer", "reference", "total"], problem!.Errors.Keys.Order());
        Assert.Equal(0, await _app.InDatabase(db => db.Orders.CountAsync()));
    }

    [Fact]
    public async Task A_duplicate_reference_returns_409_because_the_database_refuses_it()
    {
        await _client.PostAsJsonAsync("/api/orders", new { reference = "A-102", customer = "Sara", total = 10m });

        var second = await _client.PostAsJsonAsync("/api/orders", new { reference = "a-102", customer = "Mona", total = 20m });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal(1, await _app.InDatabase(db => db.Orders.CountAsync()));
    }

    [Fact]
    public async Task An_unknown_order_returns_404()
    {
        var response = await _client.GetAsync("/api/orders/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
