using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Direct HTTP client for Azure AI Foundry endpoints
/// Bypasses Semantic Kernel to directly call the Azure AI Foundry REST API
/// </summary>
public class DirectAzureAIFoundryService
{
    private readonly HttpClient _httpClient;
    private readonly string _endpoint;
    private readonly string _apiKey;
    private readonly string _model;
    private readonly ILogger<DirectAzureAIFoundryService> _logger;

    public DirectAzureAIFoundryService(
        IConfiguration configuration,
        ILogger<DirectAzureAIFoundryService> logger)
    {
        _logger = logger;
        _endpoint = configuration["Helix:Endpoint"] 
            ?? throw new ArgumentException("Helix:Endpoint not configured");
        _apiKey = configuration["Helix:ApiKey"] 
            ?? throw new ArgumentException("Helix:ApiKey not configured");
        _model = configuration["Helix:ModelName"] ?? "Llama-3.3-70B-Instruct";

        // Build full endpoint URL
        var fullUrl = $"{_endpoint}/models/chat/completions?api-version=2024-05-01-preview";
        
        _httpClient = new HttpClient
        {
            BaseAddress = new Uri(fullUrl),
            Timeout = TimeSpan.FromMinutes(5)
        };
        _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
        _httpClient.DefaultRequestHeaders.Add("Accept", "application/json");

        _logger.LogInformation("Direct Azure AI Foundry service initialized: {Url}", fullUrl);
    }

    public async Task<string> ChatAsync(List<object> messages)
    {
        var requestBody = new
        {
            messages = messages,
            temperature = 0.7,
            max_tokens = 1000,
            top_p = 0.9
        };

        var json = JsonSerializer.Serialize(requestBody);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        _logger.LogInformation("Sending request to Azure AI Foundry...");

        try
        {
            var response = await _httpClient.PostAsync("", content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Azure AI Foundry error: {StatusCode} - {Response}", response.StatusCode, responseContent);
                throw new HttpRequestException($"Azure AI Foundry request failed: {response.StatusCode} - {responseContent}");
            }

            _logger.LogInformation("Received response from Azure AI Foundry");

            var responseJson = JsonDocument.Parse(responseContent);
            var assistantMessage = responseJson.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

            return assistantMessage ?? "No response generated";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error calling Azure AI Foundry");
            throw;
        }
    }
}
