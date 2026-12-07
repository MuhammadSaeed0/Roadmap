public static class Tests
{
    static ListNode? Build(params int[] values)
    {
        ListNode? head = null;
        for (int i = values.Length - 1; i >= 0; i--) head = new ListNode(values[i], head);
        return head;
    }

    static string Show(ListNode? head)
    {
        var parts = new List<int>();
        for (var n = head; n != null && parts.Count < 10000; n = n.Next) parts.Add(n.Value);
        return string.Join("->", parts);
    }

    [Test("Five nodes")]
    public static void T1()
    {
        Assert.Equal("5->4->3->2->1", Show(Drills.Reverse(Build(1, 2, 3, 4, 5))));
    }

    [Test("Two nodes")]
    public static void T2()
    {
        Assert.Equal("2->1", Show(Drills.Reverse(Build(1, 2))));
    }

    [Test("Empty list")]
    public static void T3()
    {
        Assert.True(Drills.Reverse(null) == null, "Reversing null returns null");
    }

    [Test("Single node")]
    public static void T4()
    {
        Assert.Equal("7", Show(Drills.Reverse(Build(7))));
    }

    [Test("Reuses the nodes")]
    public static void T5()
    {
        var head = Build(1, 2, 3);
        var tail = head!.Next!.Next;
        Assert.True(ReferenceEquals(tail, Drills.Reverse(head)), "The old tail node is the new head");
    }

    [Test("Old head becomes the tail")]
    public static void T6()
    {
        var head = Build(1, 2, 3);
        Drills.Reverse(head);
        Assert.True(head!.Next == null, "The old head must point to null");
    }
}
