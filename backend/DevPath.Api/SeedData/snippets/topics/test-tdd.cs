// Red: the test is written first and fails ("Expected: 1080, Actual: 1200").
[Fact]
public void Orders_of_1000_or_more_get_10_percent_off() =>
    Assert.Equal(1080m, PriceCalculator.Total([new CartLine("SCREEN", 1200m, 1)]));

// Green: the least code that passes, with the rule named once.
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

// Refactor: rename and tidy while every test stays green, then commit.
