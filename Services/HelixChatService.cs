using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Service for interacting with Helix LLM via direct HTTP calls to Azure AI Foundry
/// </summary>
public class HelixChatService
{
    private readonly HttpClient _httpClient;
    private readonly string _endpoint;
    private readonly ILogger<HelixChatService> _logger;

    public HelixChatService(
        IConfiguration configuration,
        ILogger<HelixChatService> logger)
    {
        _logger = logger;

        var baseEndpoint = configuration["Helix:Endpoint"] 
            ?? throw new ArgumentException("Helix:Endpoint not configured");
        var helixApiKey = configuration["Helix:ApiKey"] 
            ?? throw new ArgumentException("Helix:ApiKey not configured");

        // Build full endpoint URL - base endpoint already includes /openai/v1
        _endpoint = $"{baseEndpoint}/chat/completions";
        
        _httpClient = new HttpClient
        {
            Timeout = TimeSpan.FromMinutes(5)
        };
        _httpClient.DefaultRequestHeaders.Add("api-key", helixApiKey);
        _httpClient.DefaultRequestHeaders.Add("Accept", "application/json");

        _logger.LogInformation("Helix chat service initialized with endpoint: {Endpoint}", _endpoint);
    }

    /// <summary>
    /// Send a chat message with RAG context and tenant-specific instruction
    /// </summary>
    public async Task<string> ChatWithContextAsync(
        string userMessage,
        List<string> contextChunks,
        string? tenantInstruction = null,
        ChatHistory? history = null)
    {
        var messages = new List<object>();

        // Add tenant-specific instruction as system message if provided
        if (!string.IsNullOrWhiteSpace(tenantInstruction))
        {
            messages.Add(new { role = "system", content = tenantInstruction });
        }

        // Build RAG context prompt
        var contextPrompt = BuildContextPrompt(contextChunks);
        
        // Add system message with RAG context
        if (!string.IsNullOrEmpty(contextPrompt))
        {
            messages.Add(new { role = "system", content = contextPrompt });
        }

        // Add user message
        messages.Add(new { role = "user", content = userMessage });

        _logger.LogInformation(
            "Sending chat request with {ContextChunks} context chunks and {HasInstruction} custom instruction",
            contextChunks.Count, !string.IsNullOrWhiteSpace(tenantInstruction));

        // Call Azure OpenAI API directly
        var requestBody = new
        {
            model = "Llama-3.3-70B-Instruct",  // Deployment name is required
            messages = messages,
            temperature = 0.7,
            max_tokens = 1000,
            top_p = 0.9
        };

        var json = JsonSerializer.Serialize(requestBody);
        var content = new StringContent(json, Encoding.UTF8, "application/json");

        try
        {
            var response = await _httpClient.PostAsync(_endpoint, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Azure AI Foundry error: {StatusCode} - {Response}", response.StatusCode, responseContent);
                throw new HttpRequestException($"Azure AI Foundry request failed: {response.StatusCode} - {responseContent}");
            }

            var responseJson = JsonDocument.Parse(responseContent);
            var assistantMessage = responseJson.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString() ?? "I apologize, but I couldn't generate a response.";

            _logger.LogInformation("Received response from Helix ({Tokens} tokens estimate)", 
                assistantMessage.Length / 4);

            return assistantMessage;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error calling Azure AI Foundry");
            throw;
        }
    }

    // Dummy class to maintain compatibility with existing code that might reference ChatHistory
    public class ChatHistory
    {
    }

    /// <summary>
    /// Build a context prompt from search results
    /// </summary>
    private string BuildContextPrompt(List<string> contextChunks)
    {
        if (contextChunks == null || contextChunks.Count == 0)
        {
            return @"You are a helpful AI assistant. You can ONLY answer questions based on uploaded documents.

CRITICAL INSTRUCTION: NO DOCUMENTS UPLOADED YET
Since no documents have been uploaded, you MUST respond with:
'I don't have access to any documents yet. Please upload a document first, then I can answer questions about its content.'

DO NOT use your general knowledge. DO NOT answer from memory.";
        }

        var prompt = @"You are a specialized document analysis assistant. Your role is to answer questions based EXCLUSIVELY on the provided document excerpts.

CRITICAL INSTRUCTIONS:
1. ONLY use information from the CONTEXT sections below
2. DO NOT use your general knowledge or training data
3. If the answer is not in the provided context, respond: 'This information is not found in the uploaded documents.'
4. ALWAYS cite which Context section you used (e.g., 'According to Context 2...')
5. Be precise and quote exact numbers/facts from the documents

DOCUMENT CONTEXT:
---
";

        for (int i = 0; i < contextChunks.Count; i++)
        {
            prompt += $"\n[Context {i + 1}]:\n{contextChunks[i]}\n";
        }

        prompt += @"
---

REMEMBER: Answer ONLY based on the context above. If the information is not in the context, say so explicitly.
Do not add information from your general knowledge.
";

        return prompt;
    }

    /// <summary>
    /// Simple chat without RAG context
    /// </summary>
    public async Task<string> ChatAsync(string userMessage, ChatHistory? history = null)
    {
        return await ChatWithContextAsync(userMessage, new List<string>(), null, history);
    }
}
