class Node(int value) { public int Value = value; public Node? Next; }

// 1) Count, then walk half
static Node? MiddleCount(Node? head)
{
    int n = 0;
    for (var x = head; x != null; x = x.Next) n++;
    var node = head;
    for (int i = 0; i < n / 2; i++) node = node!.Next;
    return node;
}

// 2) Copy the nodes to a list
static Node? MiddleList(Node? head)
{
    var nodes = new List<Node>();
    for (var x = head; x != null; x = x.Next) nodes.Add(x);
    return nodes.Count == 0 ? null : nodes[nodes.Count / 2];
}

// 3) Fast and slow pointers
static Node? MiddleFastSlow(Node? head)
{
    Node? slow = head, fast = head;
    while (fast?.Next != null) { slow = slow!.Next; fast = fast.Next.Next; }
    return slow;
}
