public static class Tests
{
    [Test("Overlapping pairs")]
    public static void T1()
    {
        Assert.Equal(2, Drills.CountSubarrays([1, 1, 1], 2));
    }

    [Test("Single value and a pair")]
    public static void T2()
    {
        Assert.Equal(2, Drills.CountSubarrays([1, 2, 3], 3));
    }

    [Test("Zero sum with negatives")]
    public static void T3()
    {
        Assert.Equal(3, Drills.CountSubarrays([1, -1, 0], 0));
    }

    [Test("No match")]
    public static void T4()
    {
        Assert.Equal(0, Drills.CountSubarrays([1, 2, 3], 7));
    }

    [Test("Whole array")]
    public static void T5()
    {
        Assert.Equal(1, Drills.CountSubarrays([2, 4, -1], 5));
    }

    [Test("All zeros")]
    public static void T6()
    {
        Assert.Equal(6, Drills.CountSubarrays([0, 0, 0], 0));
    }

    [Test("Negative k")]
    public static void T7()
    {
        Assert.Equal(3, Drills.CountSubarrays([-2, 1, -3, 2], -2));
    }
}
