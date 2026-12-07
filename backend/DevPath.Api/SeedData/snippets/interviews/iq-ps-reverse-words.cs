// 1) Split / Reverse / Join
static string ReverseWordsSplit(string s) =>
    string.Join(' ', s.Split(' ', StringSplitOptions.RemoveEmptyEntries).Reverse());

// 2) Walk backwards with a StringBuilder
static string ReverseWordsBackwards(string s)
{
    var sb = new StringBuilder();
    int end = s.Length;
    for (int i = s.Length - 1; i >= -1; i--)
    {
        if (i == -1 || s[i] == ' ')
        {
            if (end - i - 1 > 0)
            {
                if (sb.Length > 0) sb.Append(' ');
                sb.Append(s, i + 1, end - i - 1);
            }
            end = i;
        }
    }
    return sb.ToString();
}

// 3) In place: reverse all, then each word (single spaces assumed)
static void ReverseWordsInPlace(char[] c)
{
    Array.Reverse(c);
    int start = 0;
    for (int i = 0; i <= c.Length; i++)
    {
        if (i == c.Length || c[i] == ' ')
        {
            Array.Reverse(c, start, i - start);
            start = i + 1;
        }
    }
}
