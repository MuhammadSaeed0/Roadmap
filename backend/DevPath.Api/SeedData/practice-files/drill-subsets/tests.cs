public static class Tests
{
    static string Show(List<List<int>> subsets) => string.Join(" ", subsets.Select(s => "[" + string.Join(",", s) + "]"));

    [Test("Two values")]
    public static void T1()
    {
        Assert.Equal("[] [2] [1] [1,2]", Show(Drills.Subsets([1, 2])));
    }

    [Test("Empty input")]
    public static void T2()
    {
        Assert.Equal("[]", Show(Drills.Subsets([])));
    }

    [Test("One value")]
    public static void T3()
    {
        Assert.Equal("[] [5]", Show(Drills.Subsets([5])));
    }

    [Test("Three values")]
    public static void T4()
    {
        Assert.Equal("[] [3] [2] [2,3] [1] [1,3] [1,2] [1,2,3]", Show(Drills.Subsets([1, 2, 3])));
    }

    [Test("Count is 2 to the n")]
    public static void T5()
    {
        Assert.Equal(1024, Drills.Subsets(Enumerable.Range(1, 10).ToArray()).Count);
    }

    [Test("Subsets are separate lists")]
    public static void T6()
    {
        var s = Drills.Subsets([1, 2]);
        Assert.False(ReferenceEquals(s[1], s[2]), "Each subset must be its own list");
    }
}
