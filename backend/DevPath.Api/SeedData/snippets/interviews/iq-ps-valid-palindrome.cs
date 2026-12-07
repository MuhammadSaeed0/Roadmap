// 1) Clean, then compare with the reverse
static bool IsPalindromeClean(string s)
{
    var clean = new string(s.Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());
    return clean.SequenceEqual(clean.Reverse());
}

// 2) Two pointers, no extra memory
static bool IsPalindromePointers(string s)
{
    int i = 0, j = s.Length - 1;
    while (i < j)
    {
        if (!char.IsLetterOrDigit(s[i])) { i++; continue; }
        if (!char.IsLetterOrDigit(s[j])) { j--; continue; }
        if (char.ToLowerInvariant(s[i]) != char.ToLowerInvariant(s[j])) return false;
        i++; j--;
    }
    return true;
}
