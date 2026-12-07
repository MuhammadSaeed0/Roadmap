public static class Tests
{
    [Test("Same shape")]
    public static void T1()
    {
        Assert.True(Drills.AreIsomorphic("egg", "add"), "e→a, g→d");
    }

    [Test("o maps to two letters")]
    public static void T2()
    {
        Assert.False(Drills.AreIsomorphic("foo", "bar"), "o cannot map to both a and r");
    }

    [Test("Two letters map to one")]
    public static void T3()
    {
        Assert.False(Drills.AreIsomorphic("badc", "baba"), "b and d cannot both map to b");
    }

    [Test("Longer example")]
    public static void T4()
    {
        Assert.True(Drills.AreIsomorphic("paper", "title"), "p→t, a→i, e→l, r→e");
    }

    [Test("Different lengths")]
    public static void T5()
    {
        Assert.False(Drills.AreIsomorphic("ab", "abc"), "Lengths differ");
    }

    [Test("Empty strings")]
    public static void T6()
    {
        Assert.True(Drills.AreIsomorphic("", ""), "Two empty strings are isomorphic");
    }

    [Test("Digits and symbols")]
    public static void T7()
    {
        Assert.True(Drills.AreIsomorphic("1+1", "x-x"), "1→x, +→-");
    }
}
