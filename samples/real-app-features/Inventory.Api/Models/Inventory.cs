namespace Inventory.Api.Models;

public sealed class Product
{
    public required int Id { get; init; }
    public required string Name { get; set; }
    public int Stock { get; set; }
    public int ReorderLevel { get; set; }
    /// <summary>The stored file name (a GUID), never the name the client sent.</summary>
    public string? ImageFile { get; set; }
    public string? ImageContentType { get; set; }
}

public enum OutboxStatus { Pending, Sent, Failed }

public sealed class OutboxMessage
{
    public Guid Id { get; } = Guid.NewGuid();
    public required string To { get; init; }
    public required string Subject { get; init; }
    public required string HtmlBody { get; init; }
    public OutboxStatus Status { get; set; } = OutboxStatus.Pending;
    public int Attempts { get; set; }
    public DateTimeOffset NextAttemptAt { get; set; }
    public string? LastError { get; set; }
}

public sealed record StockUpdate(int Stock);

public sealed record LowStockLine(int Id, string Name, int Stock, int ReorderLevel);

/// <summary>
/// A stand-in for the database. One lock plays the part of a transaction: a stock change and its outbox
/// message are written together or not at all, exactly like one SaveChanges with EF Core.
/// </summary>
public sealed class InventoryStore
{
    private readonly object _gate = new();
    private readonly List<Product> _products =
    [
        new() { Id = 1, Name = "Keyboard", Stock = 20, ReorderLevel = 5 },
        new() { Id = 2, Name = "Mouse", Stock = 3, ReorderLevel = 5 },
        new() { Id = 3, Name = "Monitor", Stock = 8, ReorderLevel = 2 },
    ];
    private readonly List<OutboxMessage> _outbox = [];

    public T Read<T>(Func<IReadOnlyList<Product>, T> read) { lock (_gate) return read(_products); }

    public T Write<T>(Func<List<Product>, List<OutboxMessage>, T> write) { lock (_gate) return write(_products, _outbox); }

    public IReadOnlyList<OutboxMessage> Outbox { get { lock (_gate) return [.. _outbox]; } }
}
