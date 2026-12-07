public static class Tests
{
    [Test("Run of four")]
    public static void T1()
    {
        Assert.Equal(4, Drills.LongestConsecutive([100, 4, 200, 1, 3, 2]));
    }

    [Test("Run with a duplicate")]
    public static void T2()
    {
        Assert.Equal(9, Drills.LongestConsecutive([0, 3, 7, 2, 5, 8, 4, 6, 0, 1]));
    }

    [Test("Empty array")]
    public static void T3()
    {
        Assert.Equal(0, Drills.LongestConsecutive([]));
    }

    [Test("Negative values")]
    public static void T4()
    {
        Assert.Equal(3, Drills.LongestConsecutive([-1, -3, -2, 10]));
    }

    [Test("All the same")]
    public static void T5()
    {
        Assert.Equal(1, Drills.LongestConsecutive([5, 5, 5]));
    }

    [Test("Large run is fast")]
    public static void T6()
    {
        var a = Enumerable.Range(0, 50000).Reverse().ToArray();
        Assert.Equal(50000, Drills.LongestConsecutive(a));
    }
}
