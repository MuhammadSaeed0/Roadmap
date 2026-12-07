// 1) Sort both: O(n log n)
static bool IsAnagramSort(string s, string t) =>
    s.Length == t.Length && s.OrderBy(c => c).SequenceEqual(t.OrderBy(c => c));

// 2) int[26] for a..z: O(n), O(1) space
static bool IsAnagramCount(string s, string t)
{
    if (s.Length != t.Length) return false;
    var count = new int[26];
    for (int i = 0; i < s.Length; i++) { count[s[i] - 'a']++; count[t[i] - 'a']--; }
    return count.All(c => c == 0);
}

// 3) Dictionary: any alphabet
static bool IsAnagramDict(string s, string t)
{
    if (s.Length != t.Length) return false;
    var count = new Dictionary<char, int>();
    foreach (var c in s) count[c] = count.GetValueOrDefault(c) + 1;
    foreach (var c in t)
    {
        if (!count.TryGetValue(c, out int n) || n == 0) return false;
        count[c] = n - 1;
    }
    return true;
}
