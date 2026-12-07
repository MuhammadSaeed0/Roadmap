// Write the products API as minimal endpoints.
public static class ProductApi
{
    public static void Map(MiniApp app)
    {
        // TODO 1: one group for "/api/products" with the LogRequest filter.
        // TODO 2: GET "/" → List, GET "/{id:int}" → Get, POST "/" → Create, PUT "/{id:int}" → Update, DELETE "/{id:int}" → Delete.
        //         Read each parameter from where it lives: the id from the route, the body from the request, the store from the context.
        // TODO 3: POST and PUT also get the ValidateProduct filter.
    }

    public static Ok<List<Product>> List(ProductStore store) => TypedResults.Ok(store.All());

    public static Results<Ok<Product>, NotFound> Get(int id, ProductStore store)
    {
        // TODO: 200 with the product, or 404
        return TypedResults.NotFound();
    }

    public static Created<Product> Create(SaveProduct request, ProductStore store)
    {
        // TODO: add it and return 201 with Location "/api/products/{id}"
        return TypedResults.Created("", new Product(0, request.Name, request.Price));
    }

    public static Results<NoContent, NotFound> Update(int id, SaveProduct request, ProductStore store)
    {
        // TODO: 204, or 404 when the id doesn't exist
        return TypedResults.NotFound();
    }

    public static Results<NoContent, NotFound> Delete(int id, ProductStore store)
    {
        // TODO: 204, or 404 when the id doesn't exist
        return TypedResults.NotFound();
    }

    /// <summary>Endpoint filter: Name needs 2+ characters and Price must be above 0, or 400 without calling the handler.</summary>
    public static IResult ValidateProduct(RequestContext context, Func<IResult> next)
    {
        // TODO: collect errors per field ("Name", "Price") and return TypedResults.ValidationProblem(errors)
        return next();
    }

    /// <summary>Endpoint filter: after the handler runs, add "GET /api/products/1 -> 200" to context.Log.</summary>
    public static IResult LogRequest(RequestContext context, Func<IResult> next)
    {
        // TODO
        return next();
    }
}
