public static class Drills
{
    public static bool CanBuild(string note, string magazine)
    {
        if (note.Length > magazine.Length) return false;
        var counts = new Dictionary<char, int>();
        foreach (var c in magazine) counts[c] = counts.GetValueOrDefault(c) + 1;
        foreach (var c in note)
        {
            if (counts.GetValueOrDefault(c) == 0) return false;
            counts[c]--;
        }
        return true;
    }
}
