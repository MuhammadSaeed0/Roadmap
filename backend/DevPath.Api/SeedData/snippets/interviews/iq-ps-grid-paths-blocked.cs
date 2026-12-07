// 1) Plain recursion: exponential
static long PathsRecursive(bool[,] blocked, int r, int c)
{
    if (r < 0 || c < 0 || blocked[r, c]) return 0;
    if (r == 0 && c == 0) return 1;
    return PathsRecursive(blocked, r - 1, c) + PathsRecursive(blocked, r, c - 1);
}

// 2) Memoization: O(m * n)
static long PathsMemo(bool[,] blocked, int r, int c, Dictionary<(int, int), long> memo)
{
    if (r < 0 || c < 0 || blocked[r, c]) return 0;
    if (r == 0 && c == 0) return 1;
    if (memo.TryGetValue((r, c), out long known)) return known;
    return memo[(r, c)] = PathsMemo(blocked, r - 1, c, memo) + PathsMemo(blocked, r, c - 1, memo);
}

// 3) Bottom-up table
static long PathsTable(bool[,] blocked)
{
    int m = blocked.GetLength(0), n = blocked.GetLength(1);
    var dp = new long[m, n];
    for (int r = 0; r < m; r++)
        for (int c = 0; c < n; c++)
            dp[r, c] = blocked[r, c] ? 0 : r == 0 && c == 0 ? 1 : (r > 0 ? dp[r - 1, c] : 0) + (c > 0 ? dp[r, c - 1] : 0);
    return dp[m - 1, n - 1];
}

// 4) One row of memory
static long PathsOneRow(bool[,] blocked)
{
    int m = blocked.GetLength(0), n = blocked.GetLength(1);
    var row = new long[n];
    row[0] = 1;
    for (int r = 0; r < m; r++)
        for (int c = 0; c < n; c++)
            row[c] = blocked[r, c] ? 0 : row[c] + (c > 0 ? row[c - 1] : 0);
    return row[n - 1];
}
