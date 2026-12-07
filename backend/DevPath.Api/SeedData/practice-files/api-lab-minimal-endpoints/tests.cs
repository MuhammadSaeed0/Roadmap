public static class Tests
{
    private static MiniApp App() { var app = new MiniApp(); ProductApi.Map(app); return app; }

    [Test("Five endpoints are mapped")]
    public static void Mapped() => Assert.Equal(5, App().EndpointCount);

    [Test("GET by id: 200 with the product, 404 when missing")]
    public static void GetById()
    {
        var app = App();
        var ok = app.Send("GET", "/api/products/1");
        Assert.Equal(200, ok.StatusCode);
        Assert.Equal("Keyboard", ((Ok<Product>)((Results<Ok<Product>, NotFound>)ok).Result).Value.Name);
        Assert.Equal(404, app.Send("GET", "/api/products/99").StatusCode);
        Assert.Equal(404, app.Send("GET", "/api/products/abc").StatusCode);
    }

    [Test("GET list: 200 with both products")]
    public static void List()
    {
        var list = App().Send("GET", "/api/products");
        Assert.Equal(200, list.StatusCode);
        Assert.Equal(2, ((Ok<List<Product>>)list).Value.Count);
    }

    [Test("POST: 201 with a Location header")]
    public static void Create()
    {
        var app = App();
        var created = app.Send("POST", "/api/products", new SaveProduct("Monitor", 4200m));
        Assert.Equal(201, created.StatusCode);
        Assert.Equal("/api/products/3", ((Created<Product>)created).Location);
        Assert.Equal(200, app.Send("GET", "/api/products/3").StatusCode);
    }

    [Test("Validation filter: 400 with errors per field, and nothing is saved")]
    public static void Validation()
    {
        var app = App();
        var bad = app.Send("POST", "/api/products", new SaveProduct("x", 0m));
        Assert.Equal(400, bad.StatusCode);
        var errors = ((ValidationProblem)bad).Errors;
        Assert.True(errors.ContainsKey("Name") && errors.ContainsKey("Price"), "errors for Name and Price");
        Assert.Equal(404, app.Send("GET", "/api/products/3").StatusCode);
        Assert.Equal(400, app.Send("PUT", "/api/products/1", new SaveProduct("", 10m)).StatusCode);
    }

    [Test("PUT and DELETE: 204, then 404")]
    public static void UpdateAndDelete()
    {
        var app = App();
        Assert.Equal(204, app.Send("PUT", "/api/products/2", new SaveProduct("Silent mouse", 600m)).StatusCode);
        Assert.Equal(404, app.Send("PUT", "/api/products/99", new SaveProduct("Ghost", 1m)).StatusCode);
        Assert.Equal(204, app.Send("DELETE", "/api/products/2").StatusCode);
        Assert.Equal(404, app.Send("DELETE", "/api/products/2").StatusCode);
    }

    [Test("Logging filter on the group logs every request with its status")]
    public static void Logging()
    {
        var app = App();
        app.Send("GET", "/api/products/1");
        app.Send("POST", "/api/products", new SaveProduct("", 0m));
        Assert.SequenceEqual(new[] { "GET /api/products/1 -> 200", "POST /api/products -> 400" }, app.Log);
    }
}
