using System.Collections.Concurrent;

namespace Products.Api.Models;

/// <summary>
/// The in-memory list both the controller and the minimal endpoints use, so they answer the same.
/// A real app would use EF Core here; the endpoints would not change.
/// </summary>
public class ProductStore
{
    private readonly ConcurrentDictionary<int, ProductDto> products = new();
    private int nextId;

    public ProductStore()
    {
        Create(new SaveProductRequest { Name = "Mechanical keyboard", Price = 1499.99m, Stock = 12 });
        Create(new SaveProductRequest { Name = "Wireless mouse", Price = 549m, Stock = 30 });
    }

    public IReadOnlyList<ProductDto> List(string? search) =>
        products.Values
            .Where(p => string.IsNullOrWhiteSpace(search) || p.Name.Contains(search, StringComparison.OrdinalIgnoreCase))
            .OrderBy(p => p.Id)
            .ToList();

    public ProductDto? Find(int id) => products.GetValueOrDefault(id);

    public ProductDto Create(SaveProductRequest request)
    {
        var product = Map(Interlocked.Increment(ref nextId), request);
        products[product.Id] = product;
        return product;
    }

    public bool Update(int id, SaveProductRequest request)
    {
        if (!products.ContainsKey(id)) return false;
        products[id] = Map(id, request);
        return true;
    }

    public bool Delete(int id) => products.TryRemove(id, out _);

    private static ProductDto Map(int id, SaveProductRequest r) =>
        new() { Id = id, Name = r.Name.Trim(), Price = r.Price, Stock = r.Stock };
}
