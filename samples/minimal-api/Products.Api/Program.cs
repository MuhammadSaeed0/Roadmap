using Products.Api.Endpoints;
using Products.Api.Infrastructure;
using Products.Api.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<ProductStore>();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddSampleJwt(builder.Configuration);
builder.Services.AddSampleSwagger();

var app = builder.Build();

app.UseStatusCodePages();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    // Swagger and the demo token exist only in Development: in Production these URLs return 404.
    app.UseSwagger();
    app.UseSwaggerUI(options => options.DocumentTitle = "Products API");
    app.MapDevTokenEndpoint();
}

app.MapControllers();        // /api/products
app.MapProductEndpoints();   // /minimal/products

app.Run();

// Lets the tests start the app with WebApplicationFactory<Program>.
public partial class Program;
