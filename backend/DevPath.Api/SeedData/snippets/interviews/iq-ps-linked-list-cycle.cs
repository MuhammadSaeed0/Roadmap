class Node(int value) { public int Value = value; public Node? Next; }

// 1) HashSet of visited nodes: O(n) memory
static bool HasCycleSet(Node? head)
{
    var seen = new HashSet<Node>(ReferenceEqualityComparer.Instance);
    for (var n = head; n != null; n = n.Next)
        if (!seen.Add(n)) return true;
    return false;
}

// 2) Floyd: O(1) memory
static bool HasCycleFloyd(Node? head)
{
    Node? slow = head, fast = head;
    while (fast?.Next != null)
    {
        slow = slow!.Next;
        fast = fast.Next.Next;
        if (slow == fast) return true;
    }
    return false;
}

// 3) Step limit when the size is bounded
static bool HasCycleLimit(Node? head, int maxSize)
{
    int steps = 0;
    for (var n = head; n != null; n = n.Next)
        if (++steps > maxSize) return true;
    return false;
}
