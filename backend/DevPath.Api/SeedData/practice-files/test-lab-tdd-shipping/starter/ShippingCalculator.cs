public static class ShippingCalculator
{
    // Build this one TDD cycle at a time:
    // 1. Below 500 costs 30.
    // 2. From exactly 500, standard shipping is free.
    // 3. Express adds 50, even when standard shipping is free.
    // 4. A negative total throws ArgumentOutOfRangeException.
    // 5. A total of 0 throws ArgumentException.
    public static decimal Fee(decimal orderTotal, bool express) => 0;
}
