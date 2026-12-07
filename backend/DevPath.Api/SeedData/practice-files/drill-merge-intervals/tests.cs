public static class Tests
{
    static string Show(int[][] intervals) => string.Join(" ", intervals.Select(i => $"[{i[0]},{i[1]}]"));

    [Test("One overlap")]
    public static void T1()
    {
        Assert.Equal("[1,6] [8,10] [15,18]", Show(Drills.Merge([[1, 3], [2, 6], [8, 10], [15, 18]])));
    }

    [Test("Touching intervals merge")]
    public static void T2()
    {
        Assert.Equal("[1,5]", Show(Drills.Merge([[1, 4], [4, 5]])));
    }

    [Test("Unsorted input")]
    public static void T3()
    {
        Assert.Equal("[1,2] [5,7]", Show(Drills.Merge([[5, 7], [1, 2]])));
    }

    [Test("Interval inside another")]
    public static void T4()
    {
        Assert.Equal("[1,10]", Show(Drills.Merge([[1, 10], [2, 3], [4, 5]])));
    }

    [Test("Single interval")]
    public static void T5()
    {
        Assert.Equal("[3,3]", Show(Drills.Merge([[3, 3]])));
    }

    [Test("Chain of overlaps")]
    public static void T6()
    {
        Assert.Equal("[0,9]", Show(Drills.Merge([[6, 9], [0, 2], [2, 4], [3, 7]])));
    }
}
