public static class Drills
{
    public static void MoveZeroes(int[] numbers)
    {
        int write = 0;
        for (int read = 0; read < numbers.Length; read++)
        {
            if (numbers[read] == 0) continue;
            (numbers[write], numbers[read]) = (numbers[read], numbers[write]);
            write++;
        }
    }
}
