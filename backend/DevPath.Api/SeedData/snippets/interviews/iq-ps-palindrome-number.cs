// 1) Through a string
static bool IsPalString(int x)
{
    var s = x.ToString();
    return s.SequenceEqual(s.Reverse());
}

// 2) Reverse the whole number (long avoids overflow)
static bool IsPalReverse(int x)
{
    if (x < 0) return false;
    long reversed = 0;
    for (int n = x; n > 0; n /= 10) reversed = reversed * 10 + n % 10;
    return reversed == x;
}

// 3) Reverse half of it
static bool IsPalHalf(int x)
{
    if (x < 0 || (x % 10 == 0 && x != 0)) return false;
    int half = 0;
    while (x > half) { half = half * 10 + x % 10; x /= 10; }
    return x == half || x == half / 10;
}
