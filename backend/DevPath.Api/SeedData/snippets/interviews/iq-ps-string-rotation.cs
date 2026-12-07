// 1) Try every rotation: O(n^2)
static bool IsRotationBrute(string a, string b)
{
    if (a.Length != b.Length) return false;
    for (int i = 0; i < a.Length; i++)
        if (string.Concat(a.AsSpan(i), a.AsSpan(0, i)) == b) return true;
    return a.Length == 0;
}

// 2) Doubling trick
static bool IsRotationDouble(string a, string b) =>
    a.Length == b.Length && (a + a).Contains(b, StringComparison.Ordinal);

// 3) Compare with wrap-around, no new strings
static bool IsRotationWrap(string a, string b)
{
    if (a.Length != b.Length) return false;
    if (a.Length == 0) return true;
    for (int start = 0; start < a.Length; start++)
    {
        if (a[start] != b[0]) continue;
        int k = 0;
        while (k < a.Length && a[(start + k) % a.Length] == b[k]) k++;
        if (k == a.Length) return true;
    }
    return false;
}
