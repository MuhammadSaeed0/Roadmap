public static class Tests
{
    [Test("Cycle 1: an order below 500 pays 30")]
    public static void BelowThreshold()
    {
        Assert.Equal(30m, ShippingCalculator.Fee(100m, false));
        Assert.Equal(30m, ShippingCalculator.Fee(499.99m, false), "499.99 is still below 500");
    }

    [Test("Cycle 2: from exactly 500 standard shipping is free")]
    public static void FreeFromThreshold()
    {
        Assert.Equal(0m, ShippingCalculator.Fee(500m, false), "500 is the edge: free");
        Assert.Equal(0m, ShippingCalculator.Fee(2000m, false));
    }

    [Test("Cycle 3: express adds 50, even when standard is free")]
    public static void Express()
    {
        Assert.Equal(80m, ShippingCalculator.Fee(100m, true));
        Assert.Equal(50m, ShippingCalculator.Fee(500m, true));
    }

    [Test("Cycle 4: a negative total throws ArgumentOutOfRangeException")]
    public static void Negative()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => ShippingCalculator.Fee(-1m, false));
    }

    [Test("Cycle 5: an empty cart (0) throws ArgumentException")]
    public static void Empty()
    {
        var error = Assert.Throws<ArgumentException>(() => ShippingCalculator.Fee(0m, true));
        Assert.False(error is ArgumentOutOfRangeException, "0 is not out of range; it is an empty cart");
    }
}
