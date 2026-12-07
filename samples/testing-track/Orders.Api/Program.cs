using Microsoft.EntityFrameworkCore;
using Orders.Api;

var builder = WebApplication.CreateBuilder(args);

// The connection string is read when the DbContext is created, so tests can point it at their own database.
builder.Services.AddDbContext<OrdersDb>((services, options) =>
    options.UseSqlite(services.GetRequiredService<IConfiguration>().GetConnectionString("Orders")));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddProblemDetails();

var app = builder.Build();

// A sample keeps it simple; a real app applies migrations in its deployment step.
using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<OrdersDb>().Database.EnsureCreated();

app.UseDefaultFiles();
app.UseStaticFiles();

var orders = app.MapGroup("/api/orders");

orders.MapGet("/", async (OrdersDb db) =>
    (await db.Orders.AsNoTracking().OrderBy(o => o.Id).ToListAsync()).Select(OrderDto.From));

orders.MapGet("/{id:int}", async (int id, OrdersDb db) =>
    await db.Orders.FindAsync(id) is { } order ? Results.Ok(OrderDto.From(order)) : Results.NotFound());

orders.MapPost("/", async (NewOrder input, OrdersDb db, TimeProvider clock) =>
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(input.Customer)) errors["customer"] = ["Customer is required."];
    if (string.IsNullOrWhiteSpace(input.Reference)) errors["reference"] = ["Reference is required."];
    if (input.Total <= 0) errors["total"] = ["Total must be more than zero."];
    if (errors.Count > 0) return Results.ValidationProblem(errors);

    var order = new Order
    {
        Reference = input.Reference!.Trim().ToUpperInvariant(),
        Customer = input.Customer!.Trim(),
        Total = input.Total,
        CreatedAt = clock.GetUtcNow(),
    };
    db.Orders.Add(order);
    try
    {
        await db.SaveChangesAsync();
    }
    catch (DbUpdateException)
    {
        return Results.Problem($"An order with reference {order.Reference} already exists.", statusCode: StatusCodes.Status409Conflict);
    }
    return Results.Created($"/api/orders/{order.Id}", OrderDto.From(order));
});

app.Run();

// Lets WebApplicationFactory<Program> in the test project find this app.
public partial class Program;
