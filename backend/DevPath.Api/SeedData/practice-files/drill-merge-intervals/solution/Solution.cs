public static class Drills
{
    public static int[][] Merge(int[][] intervals)
    {
        var sorted = intervals.OrderBy(i => i[0]).ToArray();
        var merged = new List<int[]>();
        foreach (var current in sorted)
        {
            if (merged.Count > 0 && current[0] <= merged[^1][1])
                merged[^1][1] = Math.Max(merged[^1][1], current[1]);
            else
                merged.Add([current[0], current[1]]);
        }
        return merged.ToArray();
    }
}
