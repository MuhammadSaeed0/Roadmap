class Node(int value) { public int Value = value; public Node? Next; }

// 1) Stack: O(n) memory
static Node? ReverseStack(Node? head)
{
    if (head == null) return null;
    var stack = new Stack<Node>();
    for (var n = head; n != null; n = n.Next) stack.Push(n);
    var newHead = stack.Pop();
    var tail = newHead;
    while (stack.Count > 0) { tail.Next = stack.Pop(); tail = tail.Next; }
    tail.Next = null;
    return newHead;
}

// 2) Iterative: O(1) memory
static Node? ReverseIterative(Node? head)
{
    Node? prev = null, current = head;
    while (current != null)
    {
        var next = current.Next;
        current.Next = prev;
        prev = current;
        current = next;
    }
    return prev;
}

// 3) Recursive: O(n) stack frames
static Node? ReverseRecursive(Node? head)
{
    if (head?.Next == null) return head;
    var newHead = ReverseRecursive(head.Next);
    head.Next.Next = head;
    head.Next = null;
    return newHead;
}
