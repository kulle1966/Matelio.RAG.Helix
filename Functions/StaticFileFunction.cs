using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using System.Net;

namespace Matelio.RAG.Api.Functions;

public class StaticFileFunction
{
    private readonly ILogger<StaticFileFunction> _logger;

    public StaticFileFunction(ILogger<StaticFileFunction> logger)
    {
        _logger = logger;
    }

    [Function("ServeIndex")]
    public async Task<HttpResponseData> ServeIndexAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "index")] HttpRequestData req)
    {
        _logger.LogInformation("Serving index.html");

        var response = req.CreateResponse(HttpStatusCode.OK);
        response.Headers.Add("Content-Type", "text/html; charset=utf-8");

        var indexPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "index.html");
        
        if (File.Exists(indexPath))
        {
            var content = await File.ReadAllTextAsync(indexPath);
            await response.WriteStringAsync(content);
        }
        else
        {
            response.StatusCode = HttpStatusCode.NotFound;
            await response.WriteStringAsync("index.html not found");
        }

        return response;
    }

    [Function("ServeAdmin")]
    public async Task<HttpResponseData> ServeAdminAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "management")] HttpRequestData req)
    {
        _logger.LogInformation("Serving admin.html");

        var response = req.CreateResponse(HttpStatusCode.OK);
        response.Headers.Add("Content-Type", "text/html; charset=utf-8");

        var adminPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "admin.html");
        
        if (File.Exists(adminPath))
        {
            var content = await File.ReadAllTextAsync(adminPath);
            await response.WriteStringAsync(content);
        }
        else
        {
            response.StatusCode = HttpStatusCode.NotFound;
            await response.WriteStringAsync("admin.html not found");
        }

        return response;
    }

    [Function("ServeAnalysis")]
    public async Task<HttpResponseData> ServeAnalysisAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "analysis")] HttpRequestData req)
    {
        _logger.LogInformation("Serving analysis.html");

        var response = req.CreateResponse(HttpStatusCode.OK);
        response.Headers.Add("Content-Type", "text/html; charset=utf-8");

        var analysisPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "analysis.html");
        
        if (File.Exists(analysisPath))
        {
            var content = await File.ReadAllTextAsync(analysisPath);
            await response.WriteStringAsync(content);
        }
        else
        {
            response.StatusCode = HttpStatusCode.NotFound;
            await response.WriteStringAsync("analysis.html not found");
        }

        return response;
    }

    [Function("ServeStaticFiles")]
    public async Task<HttpResponseData> ServeStaticFilesAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "static/{*path}")] HttpRequestData req,
        string path)
    {
        _logger.LogInformation("Serving static file: {Path}", path);

        // Only serve from wwwroot
        if (!path.StartsWith("wwwroot/") && !path.StartsWith("index.html"))
        {
            var notFoundResponse = req.CreateResponse(HttpStatusCode.NotFound);
            return notFoundResponse;
        }

        var response = req.CreateResponse(HttpStatusCode.OK);
        
        var filePath = Path.Combine(Directory.GetCurrentDirectory(), path.StartsWith("wwwroot/") ? path : $"wwwroot/{path}");

        if (File.Exists(filePath))
        {
            var ext = Path.GetExtension(filePath).ToLowerInvariant();
            var contentType = ext switch
            {
                ".html" => "text/html",
                ".css" => "text/css",
                ".js" => "application/javascript",
                ".json" => "application/json",
                ".png" => "image/png",
                ".jpg" => "image/jpeg",
                ".jpeg" => "image/jpeg",
                ".gif" => "image/gif",
                ".svg" => "image/svg+xml",
                _ => "application/octet-stream"
            };

            response.Headers.Add("Content-Type", contentType);
            var content = await File.ReadAllBytesAsync(filePath);
            await response.Body.WriteAsync(content);
        }
        else
        {
            response.StatusCode = HttpStatusCode.NotFound;
            await response.WriteStringAsync($"File not found: {path}");
        }

        return response;
    }
}
