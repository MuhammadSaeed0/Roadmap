public static class Tests
{
    [Test("Mixed signs")]
    public static void T1()
    {
        Assert.SequenceEqual(new[] { 0, 1, 9, 16, 100 }, Drills.SortedSquares([-4, -1, 0, 3, 10]));
    }

    [Test("Equal squares")]
    public static void T2()
    {
        Assert.SequenceEqual(new[] { 4, 9, 9, 49, 121 }, Drills.SortedSquares([-7, -3, 2, 3, 11]));
    }

    [Test("All negative")]
    public static void T3()
    {
        Assert.SequenceEqual(new[] { 1, 4, 9 }, Drills.SortedSquares([-3, -2, -1]));
    }

    [Test("All positive")]
    public static void T4()
    {
        Assert.SequenceEqual(new[] { 1, 4, 9 }, Drills.SortedSquares([1, 2, 3]));
    }

    [Test("Single value")]
    public static void T5()
    {
        Assert.SequenceEqual(new[] { 25 }, Drills.SortedSquares([-5]));
    }

    [Test("Input is not changed")]
    public static void T6()
    {
        int[] a = [-2, 0, 1]; Drills.SortedSquares(a);
        Assert.SequenceEqual(new[] { -2, 0, 1 }, a);
    }
}
