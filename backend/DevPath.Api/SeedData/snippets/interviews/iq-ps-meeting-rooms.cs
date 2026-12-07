// Can one person attend everything? Sort by start: O(n log n)
static bool CanAttendAll((int Start, int End)[] m)
{
    var sorted = m.OrderBy(x => x.Start).ToArray();
    for (int i = 1; i < sorted.Length; i++)
        if (sorted[i].Start < sorted[i - 1].End) return false;
    return true;
}

// Rooms 1) Min-heap of end times
static int RoomsHeap((int Start, int End)[] m)
{
    var ends = new PriorityQueue<int, int>();
    foreach (var (start, end) in m.OrderBy(x => x.Start))
    {
        if (ends.Count > 0 && ends.Peek() <= start) ends.Dequeue();
        ends.Enqueue(end, end);
    }
    return ends.Count;
}

// Rooms 2) Sweep line over sorted starts and ends
static int RoomsSweep((int Start, int End)[] m)
{
    var starts = m.Select(x => x.Start).OrderBy(x => x).ToArray();
    var ends = m.Select(x => x.End).OrderBy(x => x).ToArray();
    int rooms = 0, best = 0, e = 0;
    foreach (var s in starts)
    {
        while (e < ends.Length && ends[e] <= s) { e++; rooms--; }
        best = Math.Max(best, ++rooms);
    }
    return best;
}
