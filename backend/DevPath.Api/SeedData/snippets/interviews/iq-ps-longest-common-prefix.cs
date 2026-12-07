// 1) Horizontal: shorten the first string
static string PrefixHorizontal(string[] words)
{
    if (words.Length == 0) return "";
    var prefix = words[0];
    foreach (var w in words)
        while (!w.StartsWith(prefix, StringComparison.Ordinal)) prefix = prefix[..^1];
    return prefix;
}

// 2) Vertical: column by column
static string PrefixVertical(string[] words)
{
    if (words.Length == 0) return "";
    for (int i = 0; i < words[0].Length; i++)
        foreach (var w in words)
            if (i == w.Length || w[i] != words[0][i]) return words[0][..i];
    return words[0];
}

// 3) Sort, then compare the first and the last
static string PrefixSorted(string[] words)
{
    if (words.Length == 0) return "";
    var sorted = words.OrderBy(w => w, StringComparer.Ordinal).ToArray();
    string a = sorted[0], b = sorted[^1];
    int i = 0;
    while (i < a.Length && i < b.Length && a[i] == b[i]) i++;
    return a[..i];
}
