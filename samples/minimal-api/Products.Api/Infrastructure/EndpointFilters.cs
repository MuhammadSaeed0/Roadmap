using System.ComponentModel.DataAnnotations;
using System.Diagnostics;

namespace Products.Api.Infrastructure;

/// <summary>
/// Validates the first argument of type T with its data annotations, the way [ApiController] does for controllers.
/// A broken rule returns the same 400 ValidationProblem body, and the handler never runs.
/// </summary>
public class ValidationFilter<T> : IEndpointFilter where T : class
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var body = context.Arguments.OfType<T>().FirstOrDefault();
        if (body is null) return TypedResults.Problem("A request body is required.", statusCode: StatusCodes.Status400BadRequest);

        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(body, new ValidationContext(body), results, validateAllProperties: true))
        {
            var errors = results
                .SelectMany(r => r.MemberNames.DefaultIfEmpty("").Select(member => (member, message: r.ErrorMessage ?? "Invalid value.")))
                .GroupBy(e => e.member)
                .ToDictionary(g => g.Key, g => g.Select(e => e.message).ToArray());
            return TypedResults.ValidationProblem(errors);
        }
        return await next(context);
    }
}

/// <summary>Logs every request of the group with its status and time, after the handler ran.</summary>
public class LoggingFilter(ILogger<LoggingFilter> logger) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var watch = Stopwatch.StartNew();
        var result = await next(context);
        var status = result is IStatusCodeHttpResult { StatusCode: { } code } ? code : context.HttpContext.Response.StatusCode;
        logger.LogInformation("{Method} {Path} returned {Status} in {Elapsed} ms",
            context.HttpContext.Request.Method, context.HttpContext.Request.Path, status, watch.ElapsedMilliseconds);
        return result;
    }
}
