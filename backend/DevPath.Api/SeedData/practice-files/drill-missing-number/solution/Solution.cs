public static class Drills
{
    public static int MissingNumber(int[] numbers)
    {
        int n = numbers.Length;
        int expected = n * (n + 1) / 2;
        int actual = 0;
        foreach (var x in numbers) actual += x;
        return expected - actual;
    }
}
