public static class Tests
{
    [Test("Target after the rotation point")]
    public static void T1()
    {
        Assert.Equal(4, Drills.SearchRotated([4, 5, 6, 7, 0, 1, 2], 0));
    }

    [Test("Target before the rotation point")]
    public static void T2()
    {
        Assert.Equal(1, Drills.SearchRotated([4, 5, 6, 7, 0, 1, 2], 5));
    }

    [Test("Missing target")]
    public static void T3()
    {
        Assert.Equal(-1, Drills.SearchRotated([4, 5, 6, 7, 0, 1, 2], 3));
    }

    [Test("Single value")]
    public static void T4()
    {
        Assert.Equal(0, Drills.SearchRotated([1], 1));
    }

    [Test("Not rotated")]
    public static void T5()
    {
        Assert.Equal(3, Drills.SearchRotated([1, 2, 3, 4, 5], 4));
    }

    [Test("Rotated by one")]
    public static void T6()
    {
        Assert.Equal(0, Drills.SearchRotated([5, 1, 2, 3, 4], 5));
    }

    [Test("Every value is found")]
    public static void T7()
    {
        int[] a = [15, 18, 22, 30, 2, 5, 9, 11];
        for (int i = 0; i < a.Length; i++) Assert.Equal(i, Drills.SearchRotated(a, a[i]));
    }
}
