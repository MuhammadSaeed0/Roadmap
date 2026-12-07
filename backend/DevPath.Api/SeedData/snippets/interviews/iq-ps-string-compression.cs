// 1) String concatenation: O(n^2) copies
static string CompressConcat(string s)
{
    string result = "";
    for (int i = 0; i < s.Length;)
    {
        int j = i;
        while (j < s.Length && s[j] == s[i]) j++;
        result += s[i] + (j - i).ToString();
        i = j;
    }
    return result.Length < s.Length ? result : s;
}

// 2) StringBuilder: O(n)
static string CompressBuilder(string s)
{
    var sb = new StringBuilder();
    for (int i = 0; i < s.Length;)
    {
        int j = i;
        while (j < s.Length && s[j] == s[i]) j++;
        sb.Append(s[i]).Append(j - i);
        i = j;
    }
    return sb.Length < s.Length ? sb.ToString() : s;
}

// 3) Measure first, build only when it pays off
static string CompressMeasured(string s)
{
    int length = 0;
    for (int i = 0; i < s.Length;)
    {
        int j = i;
        while (j < s.Length && s[j] == s[i]) j++;
        length += 1 + (j - i).ToString().Length;
        i = j;
    }
    return length < s.Length ? CompressBuilder(s) : s;
}
