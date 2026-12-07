public static class Drills
{
    public static int EvalRpn(string[] tokens)
    {
        var stack = new Stack<int>();
        foreach (var token in tokens)
        {
            if (token is "+" or "-" or "*" or "/")
            {
                int right = stack.Pop(), left = stack.Pop();
                stack.Push(token switch
                {
                    "+" => left + right,
                    "-" => left - right,
                    "*" => left * right,
                    _ => left / right,
                });
            }
            else stack.Push(int.Parse(token));
        }
        return stack.Pop();
    }
}
