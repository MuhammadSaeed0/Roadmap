using Microsoft.EntityFrameworkCore;
using Shop.Data;

namespace Shop.Reports;

public record CustomerSales(int CustomerId, string Name, string City, int Orders, decimal Revenue, string? TopProduct);

public record SalesReport(DateOnly Month, IReadOnlyList<CustomerSales> Rows, decimal TotalRevenue);

public class SalesReportService
{
    private readonly ShopDbContext _db;
    private readonly ILogger<SalesReportService> _logger;

    public SalesReportService(ShopDbContext db, ILogger<SalesReportService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<SalesReport> BuildAsync(DateOnly month, CancellationToken ct)
    {
        var from = month.ToDateTime(TimeOnly.MinValue);
        var to = from.AddMonths(1);

        var customers = await _db.Customers
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .ToListAsync(ct);

        var rows = new List<CustomerSales>();
        foreach (var customer in customers)
        {
            var orders = await _db.Orders
                .Where(o => o.CustomerId == customer.Id && o.PlacedAt >= from && o.PlacedAt < to)
                .Include(o => o.Lines)
                .ToListAsync(ct);

            if (orders.Count == 0) continue;

            var revenue = orders.Sum(o => o.Lines.Sum(l => l.Quantity * l.UnitPrice));
            var topProduct = await TopProductAsync(customer.Id, from, to, ct);

            rows.Add(new CustomerSales(customer.Id, customer.Name, customer.Address.City,
                orders.Count, revenue, topProduct));
        }

        _logger.LogInformation("Sales report for {Month}: {Rows} rows", month, rows.Count);
        return new SalesReport(month, rows, rows.Sum(r => r.Revenue));
    }

    private async Task<string?> TopProductAsync(int customerId, DateTime from, DateTime to, CancellationToken ct)
    {
        return await _db.OrderLines
            .Where(l => l.Order.CustomerId == customerId && l.Order.PlacedAt >= from && l.Order.PlacedAt < to)
            .GroupBy(l => l.Product.Name)
            .OrderByDescending(g => g.Sum(l => l.Quantity))
            .Select(g => g.Key)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<string>> TopCustomersAsync(DateOnly month, int count, CancellationToken ct)
    {
        var from = month.ToDateTime(TimeOnly.MinValue);
        var to = from.AddMonths(1);
        return await _db.OrderLines
            .Where(l => l.Order.PlacedAt >= from && l.Order.PlacedAt < to)
            .GroupBy(l => l.Order.Customer.Name)
            .OrderByDescending(g => g.Sum(l => l.Quantity * l.UnitPrice))
            .Select(g => g.Key)
            .Take(count)
            .ToListAsync(ct);
    }

    public async Task<int> CountActiveCustomersAsync(CancellationToken ct) =>
        await _db.Customers.CountAsync(c => c.IsActive, ct);

    public async Task<IReadOnlyList<string>> CitiesAsync(CancellationToken ct) =>
        await _db.Customers
            .Select(c => c.Address.City)
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync(ct);

    public async Task<decimal> RevenueAsync(DateOnly month, CancellationToken ct)
    {
        var from = month.ToDateTime(TimeOnly.MinValue);
        var to = from.AddMonths(1);
        return await _db.OrderLines
            .Where(l => l.Order.PlacedAt >= from && l.Order.PlacedAt < to)
            .SumAsync(l => l.Quantity * l.UnitPrice, ct);
    }
}

// ShopDbContext is configured with lazy-loading proxies:
//   options.UseSqlServer(connection).UseLazyLoadingProxies();
