public class ListNode(int value, ListNode? next = null)
{
    public int Value { get; } = value;
    public ListNode? Next { get; set; } = next;
}

public static class Drills
{
    public static ListNode? Reverse(ListNode? head)
    {
        ListNode? previous = null, current = head;
        while (current != null)
        {
            var next = current.Next;
            current.Next = previous;
            previous = current;
            current = next;
        }
        return previous;
    }
}
