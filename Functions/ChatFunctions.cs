using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services;
using System.Net;
using System.Text.Json;

namespace Matelio.RAG.Api.Functions;

/// <summary>
/// Azure Functions for chat with RAG capabilities
/// </summary>
public class ChatFunctions
{
    private readonly ILogger<ChatFunctions> _logger;
    private readonly HelixChatService _helixService;
    private readonly AzureSearchService _searchService;
    private readonly TenantInstructionService _instructionService;

    public ChatFunctions(
        ILogger<ChatFunctions> logger,
        HelixChatService helixService,
        AzureSearchService searchService,
        TenantInstructionService instructionService)
    {
        _logger = logger;
        _helixService = helixService;
        _searchService = searchService;
        _instructionService = instructionService;
    }

    /// <summary>
    /// POST /api/chat
    /// Chat with Helix using RAG context from knowledge base
    /// </summary>
    [Function("Chat")]
    public async Task<HttpResponseData> ChatAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "chat")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default" 
            : "default";
            
        _logger.LogInformation("[{CorrelationId}] Chat request received for tenant {TenantId}", correlationId, tenantId);

        try
        {
            // Parse request
            var requestBody = await new StreamReader(req.Body).ReadToEndAsync();
            var chatRequest = JsonSerializer.Deserialize<ChatRequest>(requestBody, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (chatRequest == null || string.IsNullOrWhiteSpace(chatRequest.Message))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest, 
                    "Message is required", correlationId);
            }

            _logger.LogInformation("[{CorrelationId}] Processing message: {Message}", 
                correlationId, chatRequest.Message);

            // Search for relevant context for this tenant (reduced to 3 for better performance)
            var searchResults = await _searchService.SearchAsync(chatRequest.Message, top: 3, tenantId: tenantId);
            var contextChunks = searchResults.Select(r => r.Content).ToList();

            _logger.LogInformation("[{CorrelationId}] Found {Count} relevant context chunks for tenant {TenantId}", 
                correlationId, contextChunks.Count, tenantId);

            // Get tenant-specific instruction
            var tenantInstruction = await _instructionService.GetInstructionAsync(tenantId);

            // Chat with Helix using RAG context and tenant instruction
            var response = await _helixService.ChatWithContextAsync(
                chatRequest.Message,
                contextChunks,
                tenantInstruction);

            // Build response
            var chatResponse = new ChatResponse
            {
                Message = response,
                ContextUsed = searchResults.Select(r => new ContextInfo
                {
                    Title = r.Title,
                    Source = r.Source,
                    Score = r.Score
                }).ToList(),
                CorrelationId = correlationId
            };

            var httpResponse = req.CreateResponse(HttpStatusCode.OK);
            await httpResponse.WriteAsJsonAsync(chatResponse);
            
            _logger.LogInformation("[{CorrelationId}] Chat response sent successfully", correlationId);
            
            return httpResponse;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error processing chat request", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError, 
                "An error occurred processing your request", correlationId);
        }
    }

    /// <summary>
    /// POST /api/chat/simple
    /// Simple chat without RAG context
    /// </summary>
    [Function("ChatSimple")]
    public async Task<HttpResponseData> ChatSimpleAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "chat/simple")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        _logger.LogInformation("[{CorrelationId}] Simple chat request received", correlationId);

        try
        {
            var requestBody = await new StreamReader(req.Body).ReadToEndAsync();
            var chatRequest = JsonSerializer.Deserialize<ChatRequest>(requestBody, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (chatRequest == null || string.IsNullOrWhiteSpace(chatRequest.Message))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest, 
                    "Message is required", correlationId);
            }

            var response = await _helixService.ChatAsync(chatRequest.Message);

            var chatResponse = new ChatResponse
            {
                Message = response,
                ContextUsed = new List<ContextInfo>(),
                CorrelationId = correlationId
            };

            var httpResponse = req.CreateResponse(HttpStatusCode.OK);
            await httpResponse.WriteAsJsonAsync(chatResponse);
            
            return httpResponse;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error processing simple chat request", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError, 
                "An error occurred processing your request", correlationId);
        }
    }

    private static async Task<HttpResponseData> CreateErrorResponseAsync(
        HttpRequestData req,
        HttpStatusCode statusCode,
        string message,
        string correlationId)
    {
        var response = req.CreateResponse(statusCode);
        await response.WriteAsJsonAsync(new ErrorResponse
        {
            Error = message,
            CorrelationId = correlationId
        });
        return response;
    }
}

// DTOs
public class ChatRequest
{
    public string Message { get; set; } = string.Empty;
}

public class ChatResponse
{
    public string Message { get; set; } = string.Empty;
    public List<ContextInfo> ContextUsed { get; set; } = new();
    public string CorrelationId { get; set; } = string.Empty;
}

public class ContextInfo
{
    public string Title { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public double Score { get; set; }
}

public class ErrorResponse
{
    public string Error { get; set; } = string.Empty;
    public string CorrelationId { get; set; } = string.Empty;
}
