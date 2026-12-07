public static class ShippingCalculator
{
    public const decimal FreeFrom = 500m;
    public const decimal StandardFee = 30m;
    public const decimal ExpressFee = 50m;

    public static decimal Fee(decimal orderTotal, bool express)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(orderTotal);
        if (orderTotal == 0) throw new ArgumentException("An empty cart has nothing to ship.", nameof(orderTotal));

        var standard = orderTotal >= FreeFrom ? 0 : StandardFee;
        return express ? standard + ExpressFee : standard;
    }
}
