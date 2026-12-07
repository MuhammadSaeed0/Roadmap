// 1) Four boundaries
static List<int> SpiralBounds(int[,] m)
{
    var r = new List<int>();
    int top = 0, bottom = m.GetLength(0) - 1, left = 0, right = m.GetLength(1) - 1;
    while (top <= bottom && left <= right)
    {
        for (int c = left; c <= right; c++) r.Add(m[top, c]);
        top++;
        for (int row = top; row <= bottom; row++) r.Add(m[row, right]);
        right--;
        if (top <= bottom) { for (int c = right; c >= left; c--) r.Add(m[bottom, c]); bottom--; }
        if (left <= right) { for (int row = bottom; row >= top; row--) r.Add(m[row, left]); left++; }
    }
    return r;
}

// 2) Direction vectors + visited grid
static List<int> SpiralDirections(int[,] m)
{
    int rows = m.GetLength(0), cols = m.GetLength(1);
    var visited = new bool[rows, cols];
    int[] dr = [0, 1, 0, -1], dc = [1, 0, -1, 0];
    var r = new List<int>();
    int row = 0, col = 0, d = 0;
    for (int i = 0; i < rows * cols; i++)
    {
        r.Add(m[row, col]);
        visited[row, col] = true;
        int nr = row + dr[d], nc = col + dc[d];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || visited[nr, nc])
        {
            d = (d + 1) % 4;
            nr = row + dr[d]; nc = col + dc[d];
        }
        row = nr; col = nc;
    }
    return r;
}
