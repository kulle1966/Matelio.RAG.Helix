using System.Net.Http;
using Microsoft.Extensions.Logging;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Custom HTTP handler to rewrite OpenAI API paths to Azure AI Foundry paths
/// OpenAI uses: /v1/chat/completions
/// Azure AI Foundry uses: /models/chat/completions?api-version=2024-05-01-preview
/// </summary>
public class AzureAIFoundryHttpHandler : DelegatingHandler
{
    private readonly ILogger<AzureAIFoundryHttpHandler>? _logger;

    public AzureAIFoundryHttpHandler(ILogger<AzureAIFoundryHttpHandler>? logger = null) : base(new HttpClientHandler())
    {
        _logger = logger;
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        // Rewrite the path from OpenAI format to Azure AI Foundry format
        if (request.RequestUri != null)
        {
            var originalUri = request.RequestUri.ToString();
            _logger?.LogInformation("Original request URI: {Uri}", originalUri);
            
            var originalPath = request.RequestUri.AbsolutePath;
            
            // Replace /v1/chat/completions with /models/chat/completions
            if (originalPath.Contains("/v1/chat/completions"))
            {
                var newPath = originalPath.Replace("/v1/chat/completions", "/models/chat/completions");
                var newUri = new UriBuilder(request.RequestUri)
                {
                    Path = newPath,
                    Query = "api-version=2024-05-01-preview"
                };
                
                request.RequestUri = newUri.Uri;
                _logger?.LogInformation("Rewritten request URI: {Uri}", request.RequestUri);
            }
            else
            {
                _logger?.LogWarning("Path does not contain /v1/chat/completions: {Path}", originalPath);
            }
        }

        return await base.SendAsync(request, cancellationToken);
    }
}
