using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Products.Api.Infrastructure;
using Products.Api.Models;

namespace Products.Api.Endpoints;

/// <summary>
/// The same API as ProductsController, written as minimal endpoints under /minimal/products.
/// The handlers are named methods, not lambdas, so their /// comments reach Swagger.
/// </summary>
public static class ProductEndpoints
{
    public static RouteGroupBuilder MapProductEndpoints(this IEndpointRouteBuilder app)
    {
        // One group: shared prefix, tag and logging filter for every endpoint inside it.
        var group = app.MapGroup("/minimal/products")
            .WithTags("Products (minimal)")
            .AddEndpointFilter<LoggingFilter>();

        group.MapGet("/", List);
        group.MapGet("/{id:int}", Get).WithName("GetProductMinimal");

        // Writes need a token and a valid body: a nested group carries both.
        var writes = group.MapGroup("")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        writes.MapPost("/", Create).AddEndpointFilter<ValidationFilter<SaveProductRequest>>();
        writes.MapPut("/{id:int}", Update).AddEndpointFilter<ValidationFilter<SaveProductRequest>>();
        writes.MapDelete("/{id:int}", Delete);
        return group;
    }

    /// <summary>Lists products, optionally filtered by name.</summary>
    /// <param name="search">Part of the name, for example "key".</param>
    /// <param name="store">The product list (from DI).</param>
    public static Ok<IReadOnlyList<ProductDto>> List([FromQuery] string? search, ProductStore store) =>
        TypedResults.Ok(store.List(search));

    /// <summary>Gets one product.</summary>
    /// <param name="id">The product's id.</param>
    /// <param name="store">The product list (from DI).</param>
    public static Results<Ok<ProductDto>, NotFound> Get(int id, ProductStore store) =>
        store.Find(id) is { } product ? TypedResults.Ok(product) : TypedResults.NotFound();

    /// <summary>Adds a product. Needs a token.</summary>
    /// <param name="request">The new product.</param>
    /// <param name="store">The product list (from DI).</param>
    public static Results<Created<ProductDto>, ValidationProblem> Create([FromBody] SaveProductRequest request, ProductStore store)
    {
        var created = store.Create(request);
        return TypedResults.Created($"/minimal/products/{created.Id}", created);
    }

    /// <summary>Replaces a product. Needs a token.</summary>
    /// <param name="id">The product's id.</param>
    /// <param name="request">The new values.</param>
    /// <param name="store">The product list (from DI).</param>
    public static Results<NoContent, NotFound, ValidationProblem> Update(int id, [FromBody] SaveProductRequest request, ProductStore store) =>
        store.Update(id, request) ? TypedResults.NoContent() : TypedResults.NotFound();

    /// <summary>Deletes a product. Needs a token.</summary>
    /// <param name="id">The product's id.</param>
    /// <param name="store">The product list (from DI).</param>
    public static Results<NoContent, NotFound> Delete(int id, [FromServices] ProductStore store) =>
        store.Delete(id) ? TypedResults.NoContent() : TypedResults.NotFound();
}
