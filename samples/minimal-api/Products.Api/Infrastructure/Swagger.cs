using System.Reflection;
using Microsoft.OpenApi;

namespace Products.Api.Infrastructure;

public static class Swagger
{
    /// <summary>
    /// The OpenAPI document: title, XML comments (with their &lt;example&gt; values) and a Bearer scheme,
    /// so Swagger UI shows the Authorize button and sends the token with every call.
    /// </summary>
    public static IServiceCollection AddSampleSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer(); // lets Swagger see minimal endpoints too
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "Products API",
                Version = "v1",
                Description = "The same products API twice: as a controller (/api/products) and as minimal endpoints (/minimal/products).",
            });

            var xml = Path.Combine(AppContext.BaseDirectory, $"{Assembly.GetExecutingAssembly().GetName().Name}.xml");
            options.IncludeXmlComments(xml);

            options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Description = "Paste the accessToken from POST /api/auth/token.",
            });
            options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer", document)] = [],
            });
        });
        return services;
    }
}
