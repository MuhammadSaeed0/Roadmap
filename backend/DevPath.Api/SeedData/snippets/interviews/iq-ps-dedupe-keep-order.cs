// 1) Contains on the result: O(n^2)
static List<T> DedupeContains<T>(IEnumerable<T> items)
{
    var result = new List<T>();
    foreach (var x in items) if (!result.Contains(x)) result.Add(x);
    return result;
}

// 2) HashSet + list: O(n), order kept
static List<T> DedupeSet<T>(IEnumerable<T> items)
{
    var seen = new HashSet<T>();
    var result = new List<T>();
    foreach (var x in items) if (seen.Add(x)) result.Add(x);
    return result;
}

// 3) LINQ
record User(string Email, string Name);

static List<int> DedupeLinq(IEnumerable<int> items) => items.Distinct().ToList();
static List<User> DedupeUsers(IEnumerable<User> users) => users.DistinctBy(u => u.Email.ToLowerInvariant()).ToList();
