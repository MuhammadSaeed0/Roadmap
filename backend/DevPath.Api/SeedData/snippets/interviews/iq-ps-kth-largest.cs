// 1) Sort: O(n log n)
static int KthSort(int[] a, int k) => a.OrderByDescending(x => x).ElementAt(k - 1);

// 2) Min-heap of size k: O(n log k)
static int KthHeap(int[] a, int k)
{
    var heap = new PriorityQueue<int, int>();
    foreach (var x in a)
    {
        heap.Enqueue(x, x);
        if (heap.Count > k) heap.Dequeue();
    }
    return heap.Peek();
}

// 3) Quickselect: O(n) on average
static int KthQuickselect(int[] a, int k)
{
    var arr = (int[])a.Clone();
    int target = arr.Length - k, lo = 0, hi = arr.Length - 1;
    var random = new Random();
    while (true)
    {
        int pivotIndex = random.Next(lo, hi + 1);
        (arr[pivotIndex], arr[hi]) = (arr[hi], arr[pivotIndex]);
        int store = lo;
        for (int i = lo; i < hi; i++)
            if (arr[i] < arr[hi]) { (arr[i], arr[store]) = (arr[store], arr[i]); store++; }
        (arr[store], arr[hi]) = (arr[hi], arr[store]);
        if (store == target) return arr[store];
        if (store < target) lo = store + 1; else hi = store - 1;
    }
}
