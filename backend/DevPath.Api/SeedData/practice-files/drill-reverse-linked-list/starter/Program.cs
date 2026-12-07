var head = new ListNode(1, new ListNode(2, new ListNode(3)));
for (var n = Drills.Reverse(head); n != null; n = n.Next) Console.Write(n.Value + " ");
