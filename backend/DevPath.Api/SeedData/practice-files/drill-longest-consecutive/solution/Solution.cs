public static class Drills
{
    public static int LongestConsecutive(int[] numbers)
    {
        var set = new HashSet<int>(numbers);
        int best = 0;
        foreach (var x in set)
        {
            if (set.Contains(x - 1)) continue;
            int length = 1;
            while (set.Contains(x + length)) length++;
            best = Math.Max(best, length);
        }
        return best;
    }
}
