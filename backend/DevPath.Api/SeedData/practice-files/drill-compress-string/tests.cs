public static class Tests
{
    [Test("Runs and a single letter")]
    public static void T1()
    {
        Assert.Equal("a3bc2", Drills.Compress("aaabcc"));
    }

    [Test("No repeats")]
    public static void T2()
    {
        Assert.Equal("abc", Drills.Compress("abc"));
    }

    [Test("Empty text")]
    public static void T3()
    {
        Assert.Equal("", Drills.Compress(""));
    }

    [Test("One long run")]
    public static void T4()
    {
        Assert.Equal("z12", Drills.Compress("zzzzzzzzzzzz"));
    }

    [Test("Case matters")]
    public static void T5()
    {
        Assert.Equal("a2A2", Drills.Compress("aaAA"));
    }

    [Test("Run at the end")]
    public static void T6()
    {
        Assert.Equal("abc3", Drills.Compress("abccc"));
    }
}
