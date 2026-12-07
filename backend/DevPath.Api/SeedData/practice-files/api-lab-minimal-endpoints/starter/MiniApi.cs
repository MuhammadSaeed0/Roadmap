// A small stand-in for ASP.NET Core minimal APIs, so the exercise runs in the browser.
// The names match the real ones: MapGroup, MapGet, MapPost, MapPut, MapDelete, AddEndpointFilter,
// TypedResults and Results<T1, T2>. You don't need to change this file.

public interface IResult { int StatusCode { get; } }

public sealed record Ok<T>(T Value) : IResult { public int StatusCode => 200; }
public sealed record Created<T>(string Location, T Value) : IResult { public int StatusCode => 201; }
public sealed record NoContent : IResult { public int StatusCode => 204; }
public sealed record NotFound : IResult { public int StatusCode => 404; }
public sealed record ValidationProblem(Dictionary<string, string[]> Errors) : IResult { public int StatusCode => 400; }

public static class TypedResults
{
    public static Ok<T> Ok<T>(T value) => new(value);
    public static Created<T> Created<T>(string location, T value) => new(location, value);
    public static NoContent NoContent() => new();
    public static NotFound NotFound() => new();
    public static ValidationProblem ValidationProblem(Dictionary<string, string[]> errors) => new(errors);
}

/// <summary>"One of these two results": the compiler stops you returning anything else.</summary>
public sealed class Results<T1, T2> : IResult where T1 : IResult where T2 : IResult
{
    private Results(IResult result) => Result = result;
    public IResult Result { get; }
    public int StatusCode => Result.StatusCode;
    public static implicit operator Results<T1, T2>(T1 result) => new(result);
    public static implicit operator Results<T1, T2>(T2 result) => new(result);
}

public record Product(int Id, string Name, decimal Price);
public record SaveProduct(string Name, decimal Price);

public class ProductStore
{
    private readonly Dictionary<int, Product> products = new()
    {
        [1] = new(1, "Keyboard", 1500m),
        [2] = new(2, "Mouse", 550m),
    };
    private int nextId = 2;

    public List<Product> All() => products.Values.OrderBy(p => p.Id).ToList();
    public Product? Find(int id) => products.GetValueOrDefault(id);
    public Product Add(SaveProduct p) { var created = new Product(++nextId, p.Name, p.Price); products[created.Id] = created; return created; }
    public bool Replace(int id, SaveProduct p) { if (!products.ContainsKey(id)) return false; products[id] = new(id, p.Name, p.Price); return true; }
    public bool Remove(int id) => products.Remove(id);
}

/// <summary>What a handler can read: route values ({id}), the JSON body and services.</summary>
public class RequestContext(string method, string path, Dictionary<string, string> route, object? body, ProductStore store, List<string> log)
{
    public string Method { get; } = method;
    public string Path { get; } = path;
    public Dictionary<string, string> Route { get; } = route;
    public object? Body { get; } = body;
    public ProductStore Store { get; } = store;
    public List<string> Log { get; } = log;
    public int RouteInt(string name) => int.Parse(Route[name]);
    public T BodyAs<T>() => (T)Body!;
}

public delegate IResult EndpointFilter(RequestContext context, Func<IResult> next);

public class Endpoint(string method, string pattern, Func<RequestContext, IResult> handler)
{
    public string Method { get; } = method;
    public string Pattern { get; } = pattern;
    public Func<RequestContext, IResult> Handler { get; } = handler;
    public List<EndpointFilter> Filters { get; } = [];
    public Endpoint AddEndpointFilter(EndpointFilter filter) { Filters.Add(filter); return this; }
}

public class RouteGroup(MiniApp app, string prefix)
{
    internal List<EndpointFilter> Filters { get; } = [];
    public RouteGroup AddEndpointFilter(EndpointFilter filter) { Filters.Add(filter); return this; }
    public Endpoint MapGet(string pattern, Func<RequestContext, IResult> handler) => app.Add(this, "GET", prefix + pattern, handler);
    public Endpoint MapPost(string pattern, Func<RequestContext, IResult> handler) => app.Add(this, "POST", prefix + pattern, handler);
    public Endpoint MapPut(string pattern, Func<RequestContext, IResult> handler) => app.Add(this, "PUT", prefix + pattern, handler);
    public Endpoint MapDelete(string pattern, Func<RequestContext, IResult> handler) => app.Add(this, "DELETE", prefix + pattern, handler);
}

public class MiniApp
{
    private readonly List<(RouteGroup Group, Endpoint Endpoint)> endpoints = [];
    public ProductStore Store { get; } = new();
    public List<string> Log { get; } = [];
    public int EndpointCount => endpoints.Count;

    public RouteGroup MapGroup(string prefix) => new(this, prefix);

    internal Endpoint Add(RouteGroup group, string method, string pattern, Func<RequestContext, IResult> handler)
    {
        var endpoint = new Endpoint(method, pattern.Length > 1 ? pattern.TrimEnd('/') : pattern, handler);
        endpoints.Add((group, endpoint));
        return endpoint;
    }

    /// <summary>Sends a request: finds the endpoint, runs the group's filters, then the endpoint's, then the handler.</summary>
    public IResult Send(string method, string path, object? body = null)
    {
        foreach (var (group, endpoint) in endpoints)
        {
            if (endpoint.Method != method || Match(endpoint.Pattern, path) is not { } route) continue;
            var context = new RequestContext(method, path, route, body, Store, Log);
            Func<IResult> next = () => endpoint.Handler(context);
            foreach (var filter in group.Filters.Concat(endpoint.Filters).Reverse())
            {
                var inner = next;
                next = () => filter(context, inner);
            }
            return next();
        }
        return TypedResults.NotFound(); // no route matched, like ASP.NET Core
    }

    private static Dictionary<string, string>? Match(string pattern, string path)
    {
        var p = pattern.Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries);
        var s = path.Split('?')[0].Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (p.Length != s.Length) return null;
        var values = new Dictionary<string, string>();
        for (var i = 0; i < p.Length; i++)
        {
            if (p[i].StartsWith('{'))
            {
                var parts = p[i].Trim('{', '}').Split(':');
                if (parts.Length > 1 && parts[1] == "int" && !int.TryParse(s[i], out _)) return null; // the {id:int} constraint
                values[parts[0]] = s[i];
            }
            else if (!string.Equals(p[i], s[i], StringComparison.OrdinalIgnoreCase)) return null;
        }
        return values;
    }
}
