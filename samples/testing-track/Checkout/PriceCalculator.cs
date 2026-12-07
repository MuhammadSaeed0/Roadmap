namespace Checkout;

/// <summary>One line of a cart. The quantity rule lives here, so no other code can build a bad line.</summary>
public sealed record CartLine
{
    public CartLine(string sku, decimal unitPrice, int quantity)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity);
        ArgumentOutOfRangeException.ThrowIfNegative(unitPrice);
        Sku = sku;
        UnitPrice = unitPrice;
        Quantity = quantity;
    }

    public string Sku { get; }
    public decimal UnitPrice { get; }
    public int Quantity { get; }
    public decimal Subtotal => UnitPrice * Quantity;
}

/// <summary>Built test first, in three red-green-refactor cycles (see the Phase 10 TDD lessons).</summary>
public static class PriceCalculator
{
    public const decimal DiscountThreshold = 1000m;
    public const decimal DiscountRate = 0.10m;

    public static decimal Total(IEnumerable<CartLine> lines)
    {
        var subtotal = lines.Sum(line => line.Subtotal);
        return subtotal >= DiscountThreshold ? subtotal * (1 - DiscountRate) : subtotal;
    }
}
