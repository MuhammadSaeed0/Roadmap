// 1) Concatenate and sort
static int[] MergeSort(int[] a, int[] b) => a.Concat(b).OrderBy(x => x).ToArray();

// 2) Two pointers: O(n + m)
static int[] MergeTwoPointers(int[] a, int[] b)
{
    var r = new int[a.Length + b.Length];
    int i = 0, j = 0, k = 0;
    while (i < a.Length && j < b.Length) r[k++] = a[i] <= b[j] ? a[i++] : b[j++];
    while (i < a.Length) r[k++] = a[i++];
    while (j < b.Length) r[k++] = b[j++];
    return r;
}

// 3) In place from the back: a has m values followed by b.Length free slots
static void MergeInPlace(int[] a, int m, int[] b)
{
    int i = m - 1, j = b.Length - 1, k = m + b.Length - 1;
    while (j >= 0) a[k--] = i >= 0 && a[i] > b[j] ? a[i--] : b[j--];
}
