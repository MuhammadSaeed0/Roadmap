// 1) Every start: O(n^2)
static int LongestBrute(string s)
{
    int best = 0;
    for (int i = 0; i < s.Length; i++)
    {
        var seen = new HashSet<char>();
        for (int j = i; j < s.Length && seen.Add(s[j]); j++) best = Math.Max(best, j - i + 1);
    }
    return best;
}

// 2) Sliding window with a set: O(n)
static int LongestWindowSet(string s)
{
    var window = new HashSet<char>();
    int left = 0, best = 0;
    for (int right = 0; right < s.Length; right++)
    {
        while (!window.Add(s[right])) window.Remove(s[left++]);
        best = Math.Max(best, right - left + 1);
    }
    return best;
}

// 3) Sliding window with last positions: jump the left edge
static int LongestWindowJump(string s)
{
    var last = new Dictionary<char, int>();
    int left = 0, best = 0;
    for (int right = 0; right < s.Length; right++)
    {
        if (last.TryGetValue(s[right], out int i) && i >= left) left = i + 1;
        last[s[right]] = right;
        best = Math.Max(best, right - left + 1);
    }
    return best;
}
