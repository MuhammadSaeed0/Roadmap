// 1) Counter: one bracket type only
static bool BalancedCounter(string s)
{
    int open = 0;
    foreach (var c in s)
    {
        open += c == '(' ? 1 : c == ')' ? -1 : 0;
        if (open < 0) return false;
    }
    return open == 0;
}

// 2) Stack: all bracket types, O(n)
static bool BalancedStack(string s)
{
    var pairs = new Dictionary<char, char> { [')'] = '(', [']'] = '[', ['}'] = '{' };
    var stack = new Stack<char>();
    foreach (var c in s)
    {
        if (c is '(' or '[' or '{') stack.Push(c);
        else if (pairs.TryGetValue(c, out char open) && (stack.Count == 0 || stack.Pop() != open)) return false;
    }
    return stack.Count == 0;
}

// 3) Repeated removal: correct, but O(n^2)
static bool BalancedRemove(string s)
{
    string before;
    do
    {
        before = s;
        s = s.Replace("()", "").Replace("[]", "").Replace("{}", "");
    } while (s != before);
    return s.Length == 0;
}
