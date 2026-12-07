public static class Tests
{
    [Test("Zeroes in the middle")]
    public static void T1()
    {
        int[] a = [0, 1, 0, 3, 12]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { 1, 3, 12, 0, 0 }, a);
    }

    [Test("Single zero")]
    public static void T2()
    {
        int[] a = [0]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { 0 }, a);
    }

    [Test("Already in place")]
    public static void T3()
    {
        int[] a = [4, 2, 0]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { 4, 2, 0 }, a);
    }

    [Test("No zeroes")]
    public static void T4()
    {
        int[] a = [3, 1, 2]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { 3, 1, 2 }, a);
    }

    [Test("All zeroes")]
    public static void T5()
    {
        int[] a = [0, 0, 0]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { 0, 0, 0 }, a);
    }

    [Test("Negative values keep order")]
    public static void T6()
    {
        int[] a = [0, -1, 0, -2, 5]; Drills.MoveZeroes(a);
        Assert.SequenceEqual(new[] { -1, -2, 5, 0, 0 }, a);
    }
}
