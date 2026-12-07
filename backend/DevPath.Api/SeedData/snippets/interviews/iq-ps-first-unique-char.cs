// 1) Count each character by scanning: O(n^2)
static int FirstUniqueBrute(string s)
{
    for (int i = 0; i < s.Length; i++)
        if (s.Count(c => c == s[i]) == 1) return i;
    return -1;
}

// 2) Count, then scan again: O(n)
static int FirstUniqueTwoPass(string s)
{
    var count = new Dictionary<char, int>();
    foreach (var c in s) count[c] = count.GetValueOrDefault(c) + 1;
    for (int i = 0; i < s.Length; i++)
        if (count[s[i]] == 1) return i;
    return -1;
}

// 3) First index per letter (a..z), -2 once repeated
static int FirstUniqueIndexes(string s)
{
    var first = Enumerable.Repeat(-1, 26).ToArray();
    for (int i = 0; i < s.Length; i++)
    {
        int k = s[i] - 'a';
        first[k] = first[k] == -1 ? i : -2;
    }
    var valid = first.Where(i => i >= 0).ToList();
    return valid.Count == 0 ? -1 : valid.Min();
}
