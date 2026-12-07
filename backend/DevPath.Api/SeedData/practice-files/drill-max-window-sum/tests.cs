public static class Tests
{
    [Test("Window of three")]
    public static void T1()
    {
        Assert.Equal(9, Drills.MaxWindowSum([2, 1, 5, 1, 3, 2], 3));
    }

    [Test("Single value")]
    public static void T2()
    {
        Assert.Equal(5, Drills.MaxWindowSum([5], 1));
    }

    [Test("All negative")]
    public static void T3()
    {
        Assert.Equal(-3, Drills.MaxWindowSum([-1, -2, -3], 2));
    }

    [Test("Window is the whole array")]
    public static void T4()
    {
        Assert.Equal(6, Drills.MaxWindowSum([1, 2, 3], 3));
    }

    [Test("Best window at the end")]
    public static void T5()
    {
        Assert.Equal(17, Drills.MaxWindowSum([1, 1, 1, 8, 9], 2));
    }

    [Test("Large input is fast")]
    public static void T6()
    {
        var a = Enumerable.Range(1, 100000).ToArray();
        Assert.Equal(1999810, Drills.MaxWindowSum(a, 20));
    }
}
