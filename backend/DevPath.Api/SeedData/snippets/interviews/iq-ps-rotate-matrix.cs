// 1) New matrix
static int[,] RotateCopy(int[,] m)
{
    int n = m.GetLength(0);
    var r = new int[n, n];
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            r[j, n - 1 - i] = m[i, j];
    return r;
}

// 2) Transpose, then reverse each row: in place
static void RotateTranspose(int[,] m)
{
    int n = m.GetLength(0);
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
            (m[i, j], m[j, i]) = (m[j, i], m[i, j]);
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n / 2; j++)
            (m[i, j], m[i, n - 1 - j]) = (m[i, n - 1 - j], m[i, j]);
}

// 3) Layer by layer, four cells at a time
static void RotateLayers(int[,] m)
{
    int n = m.GetLength(0);
    for (int layer = 0; layer < n / 2; layer++)
    {
        int first = layer, last = n - 1 - layer;
        for (int i = first; i < last; i++)
        {
            int offset = i - first;
            int top = m[first, i];
            m[first, i] = m[last - offset, first];
            m[last - offset, first] = m[last, last - offset];
            m[last, last - offset] = m[i, last];
            m[i, last] = top;
        }
    }
}
