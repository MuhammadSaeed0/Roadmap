static readonly Dictionary<char, int> V = new() { ['I'] = 1, ['V'] = 5, ['X'] = 10, ['L'] = 50, ['C'] = 100, ['D'] = 500, ['M'] = 1000 };

// 1) Look ahead
static int RomanLookAhead(string s)
{
    int total = 0;
    for (int i = 0; i < s.Length; i++)
        total += i + 1 < s.Length && V[s[i]] < V[s[i + 1]] ? -V[s[i]] : V[s[i]];
    return total;
}

// 2) Walk from the right
static int RomanFromRight(string s)
{
    int total = 0, previous = 0;
    for (int i = s.Length - 1; i >= 0; i--)
    {
        int value = V[s[i]];
        total += value < previous ? -value : value;
        previous = value;
    }
    return total;
}

// 3) Expand the subtractive pairs, then add
static int RomanReplace(string s)
{
    s = s.Replace("CM", "DCCCC").Replace("CD", "CCCC").Replace("XC", "LXXXX")
         .Replace("XL", "XXXX").Replace("IX", "VIIII").Replace("IV", "IIII");
    return s.Sum(c => V[c]);
}
