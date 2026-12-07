public static class Drills
{
    public static bool AreIsomorphic(string first, string second)
    {
        if (first.Length != second.Length) return false;
        var forward = new Dictionary<char, char>();
        var backward = new Dictionary<char, char>();
        for (int i = 0; i < first.Length; i++)
        {
            char a = first[i], b = second[i];
            if (forward.TryGetValue(a, out var mappedB) && mappedB != b) return false;
            if (backward.TryGetValue(b, out var mappedA) && mappedA != a) return false;
            forward[a] = b;
            backward[b] = a;
        }
        return true;
    }
}
