public static class Tests
{
    static string Show(List<int[]> triplets) => string.Join(" | ", triplets.Select(t => string.Join(",", t)));

    [Test("Two triplets")]
    public static void T1()
    {
        Assert.Equal("-1,-1,2 | -1,0,1", Show(Drills.ThreeSum([-1, 0, 1, 2, -1, -4])));
    }

    [Test("No triplet")]
    public static void T2()
    {
        Assert.Equal("", Show(Drills.ThreeSum([0, 1, 1])));
    }

    [Test("Three zeroes")]
    public static void T3()
    {
        Assert.Equal("0,0,0", Show(Drills.ThreeSum([0, 0, 0])));
    }

    [Test("Many zeroes once")]
    public static void T4()
    {
        Assert.Equal("0,0,0", Show(Drills.ThreeSum([0, 0, 0, 0, 0])));
    }

    [Test("Duplicates removed")]
    public static void T5()
    {
        Assert.Equal("-2,0,2 | -2,1,1", Show(Drills.ThreeSum([-2, 0, 0, 2, 2, 1, 1])));
    }

    [Test("Input is not changed")]
    public static void T6()
    {
        int[] a = [3, -3, 0]; Drills.ThreeSum(a);
        Assert.SequenceEqual(new[] { 3, -3, 0 }, a);
    }
}
