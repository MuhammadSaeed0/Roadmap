namespace Checkout.Tests;

// The test list, one cycle each:
// 1. The total is the sum of price × quantity.
// 2. Orders of 1000 or more get 10% off.
// 3. A quantity of zero or less is refused.
public class PriceCalculatorTests
{
    [Fact]
    public void Total_is_the_sum_of_price_times_quantity()
    {
        var lines = new[] { new CartLine("MOUSE", 150m, 1), new CartLine("CABLE", 50m, 2) };

        var total = PriceCalculator.Total(lines);

        Assert.Equal(250m, total);
    }

    [Fact]
    public void Orders_of_1000_or_more_get_10_percent_off()
    {
        var lines = new[] { new CartLine("SCREEN", 1200m, 1) };

        var total = PriceCalculator.Total(lines);

        Assert.Equal(1080m, total);
    }

    [Fact]
    public void Orders_below_1000_pay_full_price()
    {
        Assert.Equal(999m, PriceCalculator.Total([new CartLine("DESK", 999m, 1)]));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_quantity_of_zero_or_less_is_refused(int quantity)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new CartLine("MOUSE", 150m, quantity));
    }
}
