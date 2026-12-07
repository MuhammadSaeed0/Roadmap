public static class ProductApi
{
    public static void Map(MiniApp app)
    {
        var group = app.MapGroup("/api/products").AddEndpointFilter(LogRequest);

        group.MapGet("/", ctx => List(ctx.Store));
        group.MapGet("/{id:int}", ctx => Get(ctx.RouteInt("id"), ctx.Store));
        group.MapPost("/", ctx => Create(ctx.BodyAs<SaveProduct>(), ctx.Store)).AddEndpointFilter(ValidateProduct);
        group.MapPut("/{id:int}", ctx => Update(ctx.RouteInt("id"), ctx.BodyAs<SaveProduct>(), ctx.Store)).AddEndpointFilter(ValidateProduct);
        group.MapDelete("/{id:int}", ctx => Delete(ctx.RouteInt("id"), ctx.Store));
    }

    public static Ok<List<Product>> List(ProductStore store) => TypedResults.Ok(store.All());

    public static Results<Ok<Product>, NotFound> Get(int id, ProductStore store) =>
        store.Find(id) is { } product ? TypedResults.Ok(product) : TypedResults.NotFound();

    public static Created<Product> Create(SaveProduct request, ProductStore store)
    {
        var created = store.Add(request);
        return TypedResults.Created($"/api/products/{created.Id}", created);
    }

    public static Results<NoContent, NotFound> Update(int id, SaveProduct request, ProductStore store) =>
        store.Replace(id, request) ? TypedResults.NoContent() : TypedResults.NotFound();

    public static Results<NoContent, NotFound> Delete(int id, ProductStore store) =>
        store.Remove(id) ? TypedResults.NoContent() : TypedResults.NotFound();

    public static IResult ValidateProduct(RequestContext context, Func<IResult> next)
    {
        var body = context.BodyAs<SaveProduct>();
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(body.Name) || body.Name.Trim().Length < 2) errors["Name"] = ["Name needs at least 2 characters."];
        if (body.Price <= 0) errors["Price"] = ["Price must be more than 0."];
        return errors.Count > 0 ? TypedResults.ValidationProblem(errors) : next();
    }

    public static IResult LogRequest(RequestContext context, Func<IResult> next)
    {
        var result = next();
        context.Log.Add($"{context.Method} {context.Path} -> {result.StatusCode}");
        return result;
    }
}
