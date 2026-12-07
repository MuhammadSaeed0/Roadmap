var products = app.MapGroup("/minimal/products")
    .WithTags("Products (minimal)")
    .AddEndpointFilter<LoggingFilter>();

products.MapGet("/", (string? search, ProductStore store) => TypedResults.Ok(store.List(search)));

products.MapGet("/{id:int}", Results<Ok<ProductDto>, NotFound> (int id, ProductStore store) =>
    store.Find(id) is { } p ? TypedResults.Ok(p) : TypedResults.NotFound());

products.MapPost("/", (SaveProductRequest request, ProductStore store) =>
    {
        var created = store.Create(request);
        return TypedResults.Created($"/minimal/products/{created.Id}", created);
    })
    .RequireAuthorization()
    .AddEndpointFilter<ValidationFilter<SaveProductRequest>>();
