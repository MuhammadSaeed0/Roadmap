public static class Tests
{
    [Test("Has a repeat")]
    public static void T1()
    {
        Assert.True(Drills.ContainsDuplicate([1, 2, 3, 1]), "1 appears twice");
    }

    [Test("All distinct")]
    public static void T2()
    {
        Assert.False(Drills.ContainsDuplicate([1, 2, 3, 4]), "All values are distinct");
    }

    [Test("Empty array")]
    public static void T3()
    {
        Assert.False(Drills.ContainsDuplicate([]), "An empty array has no duplicates");
    }

    [Test("Single value")]
    public static void T4()
    {
        Assert.False(Drills.ContainsDuplicate([7]), "One value cannot repeat");
    }

    [Test("Negative repeat")]
    public static void T5()
    {
        Assert.True(Drills.ContainsDuplicate([-5, 3, -5]), "-5 appears twice");
    }

    [Test("Repeat at the far end")]
    public static void T6()
    {
        var a = Enumerable.Range(0, 5000).Append(4999).ToArray();
        Assert.True(Drills.ContainsDuplicate(a), "4999 appears twice");
    }
}
