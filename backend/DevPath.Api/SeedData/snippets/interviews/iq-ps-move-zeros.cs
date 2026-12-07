// 1) New array: O(n) memory
static int[] MoveZerosCopy(int[] a)
{
    var result = new int[a.Length];
    int w = 0;
    foreach (var x in a) if (x != 0) result[w++] = x;
    return result;
}

// 2) Write pointer, then fill with zeros: O(1) memory
static void MoveZerosFill(int[] a)
{
    int w = 0;
    foreach (var x in a) if (x != 0) a[w++] = x;
    while (w < a.Length) a[w++] = 0;
}

// 3) Swap as you go
static void MoveZerosSwap(int[] a)
{
    for (int i = 0, w = 0; i < a.Length; i++)
        if (a[i] != 0) { (a[i], a[w]) = (a[w], a[i]); w++; }
}
