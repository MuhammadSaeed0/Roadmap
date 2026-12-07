// 1) Three separate passes
static bool ValidThreePasses(char[][] b)
{
    for (int i = 0; i < 9; i++)
    {
        var row = new HashSet<char>(); var col = new HashSet<char>(); var box = new HashSet<char>();
        for (int j = 0; j < 9; j++)
        {
            char r = b[i][j], c = b[j][i], x = b[i / 3 * 3 + j / 3][i % 3 * 3 + j % 3];
            if ((r != '.' && !row.Add(r)) || (c != '.' && !col.Add(c)) || (x != '.' && !box.Add(x))) return false;
        }
    }
    return true;
}

// 2) One pass, 27 sets
static bool ValidOnePass(char[][] b)
{
    var rows = new HashSet<char>[9]; var cols = new HashSet<char>[9]; var boxes = new HashSet<char>[9];
    for (int i = 0; i < 9; i++) { rows[i] = []; cols[i] = []; boxes[i] = []; }
    for (int r = 0; r < 9; r++)
        for (int c = 0; c < 9; c++)
        {
            char d = b[r][c];
            if (d == '.') continue;
            if (!rows[r].Add(d) || !cols[c].Add(d) || !boxes[r / 3 * 3 + c / 3].Add(d)) return false;
        }
    return true;
}

// 3) Bit masks instead of sets
static bool ValidBits(char[][] b)
{
    var rows = new int[9]; var cols = new int[9]; var boxes = new int[9];
    for (int r = 0; r < 9; r++)
        for (int c = 0; c < 9; c++)
        {
            if (b[r][c] == '.') continue;
            int bit = 1 << (b[r][c] - '0'), box = r / 3 * 3 + c / 3;
            if (((rows[r] | cols[c] | boxes[box]) & bit) != 0) return false;
            rows[r] |= bit; cols[c] |= bit; boxes[box] |= bit;
        }
    return true;
}
