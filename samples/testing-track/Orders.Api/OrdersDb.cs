using Microsoft.EntityFrameworkCore;

namespace Orders.Api;

public sealed class Order
{
    public int Id { get; set; }
    public required string Reference { get; set; }
    public required string Customer { get; set; }
    public decimal Total { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class OrdersDb(DbContextOptions<OrdersDb> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        var order = model.Entity<Order>();
        order.Property(o => o.Reference).HasMaxLength(30);
        order.Property(o => o.Customer).HasMaxLength(100);
        order.HasIndex(o => o.Reference).IsUnique(); // only a real database enforces this
    }
}

public sealed record NewOrder(string? Reference, string? Customer, decimal Total);

public sealed record OrderDto(int Id, string Reference, string Customer, decimal Total, DateTimeOffset CreatedAt)
{
    public static OrderDto From(Order o) => new(o.Id, o.Reference, o.Customer, o.Total, o.CreatedAt);
}
