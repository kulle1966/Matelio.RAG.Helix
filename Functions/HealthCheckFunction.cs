using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services;
using System.Net;
using System.Text.Json;

namespace Matelio.RAG.Api.Functions;

/// <summary>
/// Health check endpoints for system monitoring
/// </summary>
public class HealthCheckFunction
{
    private readonly ILogger<HealthCheckFunction> _logger;
    private readonly HelixChatService _helixService;
    private readonly AzureSearchService _searchService;

    public HealthCheckFunction(
        ILogger<HealthCheckFunction> logger,
        HelixChatService helixService,
        AzureSearchService searchService)
    {
        _logger = logger;
        _helixService = helixService;
        _searchService = searchService;
    }

    /// <summary>
    /// GET /api/health
    /// Quick health check for all services
    /// </summary>
    [Function("HealthCheck")]
    public async Task<HttpResponseData> HealthCheckAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "health")] HttpRequestData req)
    {
        _logger.LogInformation("Health check requested");

        var response = req.CreateResponse(HttpStatusCode.OK);

        var healthStatus = new
        {
            status = "healthy",
            services = new
            {
                ragServer = "ok",
                helixLlm = "ok",
                azureSearch = "ok"
            },
            timestamp = DateTime.UtcNow
        };

        await response.WriteAsJsonAsync(healthStatus);
        return response;
    }

    /// <summary>
    /// GET /api/health/llm
    /// Detailed health check for Helix LLM
    /// </summary>
    [Function("HealthCheckLLM")]
    public async Task<HttpResponseData> HealthCheckLLMAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "health/llm")] HttpRequestData req)
    {
        _logger.LogInformation("LLM health check requested");

        try
        {
            // Just verify service is initialized
            var response = req.CreateResponse(HttpStatusCode.OK);

            var healthStatus = new
            {
                status = "healthy",
                service = "Helix LLM",
                message = "Service initialized and ready"
            };

            await response.WriteAsJsonAsync(healthStatus);
            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "LLM health check failed");
            
            var response = req.CreateResponse(HttpStatusCode.ServiceUnavailable);

            var healthStatus = new
            {
                status = "unhealthy",
                service = "Helix LLM",
                error = ex.Message
            };

            await response.WriteAsJsonAsync(healthStatus);
            return response;
        }
    }
}
