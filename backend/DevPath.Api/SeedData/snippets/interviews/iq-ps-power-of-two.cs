// 1) Keep dividing: O(log n)
static bool IsPow2Divide(int n)
{
    if (n <= 0) return false;
    while (n % 2 == 0) n /= 2;
    return n == 1;
}

// 2) Bit trick: O(1)
static bool IsPow2Bits(int n) => n > 0 && (n & (n - 1)) == 0;

// 3) Library
static bool IsPow2Library(int n) => n > 0 && BitOperations.IsPow2((uint)n);
