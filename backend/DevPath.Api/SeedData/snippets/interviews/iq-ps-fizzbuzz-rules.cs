// 1) if / else chain
static string FizzBuzzIf(int n) =>
    n % 15 == 0 ? "FizzBuzz" : n % 3 == 0 ? "Fizz" : n % 5 == 0 ? "Buzz" : n.ToString();

// 2) Build the word
static string FizzBuzzConcat(int n)
{
    var s = "";
    if (n % 3 == 0) s += "Fizz";
    if (n % 5 == 0) s += "Buzz";
    return s.Length == 0 ? n.ToString() : s;
}

// 3) Rules as data: adding (7, "Bazz") needs no new code
static readonly (int Divisor, string Word)[] Rules = [(3, "Fizz"), (5, "Buzz"), (7, "Bazz")];

static string FizzBuzzRules(int n)
{
    var s = string.Concat(Rules.Where(r => n % r.Divisor == 0).Select(r => r.Word));
    return s.Length == 0 ? n.ToString() : s;
}
