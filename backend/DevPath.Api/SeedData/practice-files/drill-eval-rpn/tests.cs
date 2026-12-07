public static class Tests
{
    [Test("Add then multiply")]
    public static void T1()
    {
        Assert.Equal(9, Drills.EvalRpn(["2", "1", "+", "3", "*"]));
    }

    [Test("Division truncates")]
    public static void T2()
    {
        Assert.Equal(6, Drills.EvalRpn(["4", "13", "5", "/", "+"]));
    }

    [Test("Negative division")]
    public static void T3()
    {
        Assert.Equal(-3, Drills.EvalRpn(["7", "-2", "/"]));
    }

    [Test("Order of subtraction")]
    public static void T4()
    {
        Assert.Equal(6, Drills.EvalRpn(["10", "4", "-"]));
    }

    [Test("Single number")]
    public static void T5()
    {
        Assert.Equal(42, Drills.EvalRpn(["42"]));
    }

    [Test("Longer expression")]
    public static void T6()
    {
        Assert.Equal(22, Drills.EvalRpn(["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"]));
    }
}
