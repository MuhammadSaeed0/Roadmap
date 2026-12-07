using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Products.Api.Models;

namespace Products.Api.Controllers;

/// <summary>The controller version. Endpoints/ProductEndpoints.cs is the same API as minimal endpoints.</summary>
[ApiController]
[Route("api/products")]
[Tags("Products (controller)")]
[Produces("application/json")]
public class ProductsController(ProductStore store) : ControllerBase
{
    /// <summary>Lists products, optionally filtered by name.</summary>
    /// <param name="search">Part of the name, for example "key".</param>
    [HttpGet]
    public IReadOnlyList<ProductDto> List([FromQuery] string? search) => store.List(search);

    /// <summary>Gets one product.</summary>
    /// <param name="id">The product's id.</param>
    /// <response code="200">The product.</response>
    /// <response code="404">No product has this id.</response>
    [HttpGet("{id:int}")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<ProductDto> Get(int id) => store.Find(id) is { } product ? product : NotFound();

    /// <summary>Adds a product. Needs a token.</summary>
    /// <response code="201">Created; the Location header points at the new product.</response>
    /// <response code="400">The body broke a validation rule.</response>
    /// <response code="401">No token, or an expired one.</response>
    [HttpPost]
    [Authorize]
    [ProducesResponseType<ProductDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public ActionResult<ProductDto> Create(SaveProductRequest request)
    {
        var created = store.Create(request);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    /// <summary>Replaces a product. Needs a token.</summary>
    /// <response code="204">Updated.</response>
    /// <response code="404">No product has this id.</response>
    [HttpPut("{id:int}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public IActionResult Update(int id, SaveProductRequest request) => store.Update(id, request) ? NoContent() : NotFound();

    /// <summary>Deletes a product. Needs a token.</summary>
    /// <response code="204">Deleted.</response>
    /// <response code="404">No product has this id.</response>
    [HttpDelete("{id:int}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public IActionResult Delete(int id) => store.Delete(id) ? NoContent() : NotFound();
}
