record Order(string Customer, decimal Amount);

// 1) Dictionary loop
static List<(string Customer, decimal Total)> TotalsLoop(IEnumerable<Order> orders)
{
    var totals = new Dictionary<string, decimal>();
    foreach (var o in orders) totals[o.Customer] = totals.GetValueOrDefault(o.Customer) + o.Amount;
    return totals.OrderByDescending(p => p.Value).Select(p => (p.Key, p.Value)).ToList();
}

// 2) LINQ GroupBy
static List<(string Customer, decimal Total)> TotalsGroupBy(IEnumerable<Order> orders) =>
    orders.GroupBy(o => o.Customer)
          .Select(g => (g.Key, g.Sum(o => o.Amount)))
          .OrderByDescending(x => x.Item2)
          .ToList();

// 3) AggregateBy (.NET 9)
static List<(string Customer, decimal Total)> TotalsAggregateBy(IEnumerable<Order> orders) =>
    orders.AggregateBy(o => o.Customer, 0m, (sum, o) => sum + o.Amount)
          .OrderByDescending(p => p.Value)
          .Select(p => (p.Key, p.Value))
          .ToList();

// 4) In SQL Server:
// SELECT Customer, SUM(Amount) AS Total FROM Orders GROUP BY Customer ORDER BY Total DESC;
