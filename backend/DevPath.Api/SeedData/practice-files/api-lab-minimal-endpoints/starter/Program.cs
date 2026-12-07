var app = new MiniApp();
ProductApi.Map(app);

Console.WriteLine($"GET /api/products/1      → {app.Send("GET", "/api/products/1").StatusCode}");
Console.WriteLine($"GET /api/products/99     → {app.Send("GET", "/api/products/99").StatusCode}");
Console.WriteLine($"POST bad body            → {app.Send("POST", "/api/products", new SaveProduct("", 0)).StatusCode}");
Console.WriteLine($"POST good body           → {app.Send("POST", "/api/products", new SaveProduct("Monitor", 4200)).StatusCode}");
Console.WriteLine($"DELETE /api/products/3   → {app.Send("DELETE", "/api/products/3").StatusCode}");
Console.WriteLine();
Console.WriteLine(string.Join(Environment.NewLine, app.Log));
