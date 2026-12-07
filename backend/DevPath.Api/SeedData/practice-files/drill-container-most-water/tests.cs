public static class Tests
{
    [Test("Classic example")]
    public static void T1()
    {
        Assert.Equal(49, Drills.MaxArea([1, 8, 6, 2, 5, 4, 8, 3, 7]));
    }

    [Test("Two lines")]
    public static void T2()
    {
        Assert.Equal(1, Drills.MaxArea([1, 1]));
    }

    [Test("Tall ends")]
    public static void T3()
    {
        Assert.Equal(16, Drills.MaxArea([4, 3, 2, 1, 4]));
    }

    [Test("Increasing heights")]
    public static void T4()
    {
        Assert.Equal(6, Drills.MaxArea([1, 2, 3, 4, 5]));
    }

    [Test("A zero height")]
    public static void T5()
    {
        Assert.Equal(0, Drills.MaxArea([0, 5]));
    }

    [Test("Large input is fast")]
    public static void T6()
    {
        var h = Enumerable.Repeat(10000, 100000).ToArray();
        Assert.Equal(999990000, Drills.MaxArea(h));
    }
}
