public static class Drills
{
    public static List<List<int>> Subsets(int[] numbers)
    {
        var result = new List<List<int>>();
        Explore(numbers, 0, new List<int>(), result);
        return result;
    }

    static void Explore(int[] numbers, int index, List<int> current, List<List<int>> result)
    {
        if (index == numbers.Length)
        {
            result.Add(new List<int>(current));
            return;
        }
        Explore(numbers, index + 1, current, result);
        current.Add(numbers[index]);
        Explore(numbers, index + 1, current, result);
        current.RemoveAt(current.Count - 1);
    }
}
