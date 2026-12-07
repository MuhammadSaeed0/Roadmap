public static class Tests
{
    [Test("Two flips")]
    public static void T1()
    {
        Assert.Equal(6, Drills.LongestOnes([1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2));
    }

    [Test("No flips allowed")]
    public static void T2()
    {
        Assert.Equal(2, Drills.LongestOnes([0, 0, 1, 1], 0));
    }

    [Test("Flip everything")]
    public static void T3()
    {
        Assert.Equal(3, Drills.LongestOnes([0, 0, 0], 3));
    }

    [Test("All ones")]
    public static void T4()
    {
        Assert.Equal(4, Drills.LongestOnes([1, 1, 1, 1], 1));
    }

    [Test("Joins two runs")]
    public static void T5()
    {
        Assert.Equal(7, Drills.LongestOnes([1, 1, 0, 1, 1, 1, 1, 0], 1));
    }

    [Test("Only zeros, no flips")]
    public static void T6()
    {
        Assert.Equal(0, Drills.LongestOnes([0, 0], 0));
    }
}
