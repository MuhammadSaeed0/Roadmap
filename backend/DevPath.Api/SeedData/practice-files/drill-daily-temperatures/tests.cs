public static class Tests
{
    [Test("Mixed week")]
    public static void T1()
    {
        Assert.SequenceEqual(new[] { 1, 1, 4, 2, 1, 1, 0, 0 }, Drills.DaysUntilWarmer([73, 74, 75, 71, 69, 72, 76, 73]));
    }

    [Test("Always warmer")]
    public static void T2()
    {
        Assert.SequenceEqual(new[] { 1, 1, 1, 0 }, Drills.DaysUntilWarmer([30, 40, 50, 60]));
    }

    [Test("Always colder")]
    public static void T3()
    {
        Assert.SequenceEqual(new[] { 0, 0, 0 }, Drills.DaysUntilWarmer([30, 20, 10]));
    }

    [Test("Equal is not warmer")]
    public static void T4()
    {
        Assert.SequenceEqual(new[] { 2, 1, 0 }, Drills.DaysUntilWarmer([50, 50, 60]));
    }

    [Test("Single day")]
    public static void T5()
    {
        Assert.SequenceEqual(new[] { 0 }, Drills.DaysUntilWarmer([70]));
    }

    [Test("Long fall then a peak is fast")]
    public static void T6()
    {
        var t = Enumerable.Range(0, 50000).Select(i => 100 - i % 70).ToArray();
        var r = Drills.DaysUntilWarmer(t);
        Assert.Equal(0, r[0]); Assert.Equal(1, r[69]);
    }
}
