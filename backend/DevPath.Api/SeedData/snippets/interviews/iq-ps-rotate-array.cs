// 1) Shift by one, k times: O(n * k)
static void RotateShift(int[] a, int k)
{
    k %= a.Length;
    for (int s = 0; s < k; s++)
    {
        int last = a[^1];
        Array.Copy(a, 0, a, 1, a.Length - 1);
        a[0] = last;
    }
}

// 2) Extra array: O(n) memory
static int[] RotateCopy(int[] a, int k)
{
    var r = new int[a.Length];
    for (int i = 0; i < a.Length; i++) r[(i + k) % a.Length] = a[i];
    return r;
}

// 3) Three reversals: O(n), O(1) memory
static void RotateReverse(int[] a, int k)
{
    k %= a.Length;
    Array.Reverse(a);
    Array.Reverse(a, 0, k);
    Array.Reverse(a, k, a.Length - k);
}
