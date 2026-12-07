public static class Tests
{
    [Test("Enough letters")]
    public static void T1()
    {
        Assert.True(Drills.CanBuild("aa", "aab"), "Two a letters are available");
    }

    [Test("One letter short")]
    public static void T2()
    {
        Assert.False(Drills.CanBuild("aa", "ab"), "Only one a is available");
    }

    [Test("Empty note")]
    public static void T3()
    {
        Assert.True(Drills.CanBuild("", "xyz"), "An empty note needs nothing");
    }

    [Test("Missing letter")]
    public static void T4()
    {
        Assert.False(Drills.CanBuild("abc", "aabb"), "There is no c");
    }

    [Test("Order does not matter")]
    public static void T5()
    {
        Assert.True(Drills.CanBuild("hello", "ollehxyz"), "All letters exist in any order");
    }

    [Test("Note longer than magazine")]
    public static void T6()
    {
        Assert.False(Drills.CanBuild("abcd", "abc"), "The note is longer");
    }
}
