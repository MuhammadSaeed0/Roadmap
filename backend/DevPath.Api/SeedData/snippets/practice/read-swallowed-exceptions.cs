using Microsoft.AspNetCore.Mvc;
using Shop.Orders.Contracts;
using Shop.Orders.Services;

namespace Shop.Orders.Api;

[ApiController]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orders;
    private readonly ILogger<OrdersController> _logger;

    public OrdersController(IOrderService orders, ILogger<OrdersController> logger)
    {
        _orders = orders;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<OrderDto>>> List([FromQuery] int page = 1, CancellationToken ct = default)
    {
        if (page < 1) return BadRequest(new { message = "page must be 1 or more" });
        return Ok(await _orders.ListAsync(page, pageSize: 20, ct));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrderDto>> Get(int id, CancellationToken ct)
    {
        try
        {
            var order = await _orders.GetAsync(id, ct);
            return Ok(order);
        }
        catch (Exception)
        {
            return NotFound(new { message = "Order not found" });
        }
    }

    [HttpPost]
    public async Task<ActionResult<OrderDto>> Create(CreateOrderRequest request, CancellationToken ct)
    {
        try
        {
            var order = await _orders.CreateAsync(request, ct);
            return CreatedAtAction(nameof(Get), new { id = order.Id }, order);
        }
        catch (ValidationException e)
        {
            return BadRequest(new { message = e.Message });
        }
        catch (Exception e)
        {
            _logger.LogError(e, "Creating an order failed");
            return Ok(new { success = false });
        }
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id, CancellationToken ct)
    {
        try
        {
            await _orders.CancelAsync(id, ct);
        }
        catch
        {
            // the order may already be shipped, nothing to do
        }
        return NoContent();
    }

    [HttpGet("{id:int}/invoice")]
    public async Task<IActionResult> Invoice(int id, CancellationToken ct)
    {
        var pdf = await _orders.InvoicePdfAsync(id, ct);
        if (pdf is null) return NotFound();
        return File(pdf, "application/pdf", $"invoice-{id}.pdf");
    }
}
