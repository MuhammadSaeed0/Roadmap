public static class Tests
{
    [Test("Two values reach 7")]
    public static void T1()
    {
        Assert.Equal(2, Drills.MinLength(7, [2, 3, 1, 2, 4, 3]));
    }

    [Test("One value is enough")]
    public static void T2()
    {
        Assert.Equal(1, Drills.MinLength(4, [1, 4, 4]));
    }

    [Test("Never reaches the target")]
    public static void T3()
    {
        Assert.Equal(0, Drills.MinLength(11, [1, 1, 1, 1]));
    }

    [Test("Needs the whole array")]
    public static void T4()
    {
        Assert.Equal(5, Drills.MinLength(15, [1, 2, 3, 4, 5]));
    }

    [Test("Shrinks from the left")]
    public static void T5()
    {
        Assert.Equal(3, Drills.MinLength(11, [1, 2, 3, 4, 5]));
    }

    [Test("Large input is fast")]
    public static void T6()
    {
        var a = Enumerable.Repeat(1, 100000).ToArray();
        Assert.Equal(50000, Drills.MinLength(50000, a));
    }
}
