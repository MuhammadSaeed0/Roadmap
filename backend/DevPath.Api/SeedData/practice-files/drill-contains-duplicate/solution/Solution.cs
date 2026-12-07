public static class Drills
{
    public static bool ContainsDuplicate(int[] numbers)
    {
        var seen = new HashSet<int>();
        foreach (var x in numbers)
            if (!seen.Add(x)) return true;
        return false;
    }
}
