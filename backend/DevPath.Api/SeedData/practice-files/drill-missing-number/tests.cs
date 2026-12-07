public static class Tests
{
    [Test("Missing in the middle")]
    public static void T1()
    {
        Assert.Equal(2, Drills.MissingNumber([3, 0, 1]));
    }

    [Test("Missing the largest")]
    public static void T2()
    {
        Assert.Equal(2, Drills.MissingNumber([0, 1]));
    }

    [Test("Missing zero")]
    public static void T3()
    {
        Assert.Equal(0, Drills.MissingNumber([1]));
    }

    [Test("Single zero")]
    public static void T4()
    {
        Assert.Equal(1, Drills.MissingNumber([0]));
    }

    [Test("Longer array")]
    public static void T5()
    {
        Assert.Equal(8, Drills.MissingNumber([9, 6, 4, 2, 3, 5, 7, 0, 1]));
    }

    [Test("Large range")]
    public static void T6()
    {
        var list = new List<int>(); for (int i = 0; i <= 1000; i++) if (i != 777) list.Add(i);
        Assert.Equal(777, Drills.MissingNumber(list.ToArray()));
    }
}
