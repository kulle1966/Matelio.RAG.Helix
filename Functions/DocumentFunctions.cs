using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services;
using System.Net;
using System.Text.Json;

namespace Matelio.RAG.Api.Functions;

/// <summary>
/// Azure Functions for document upload and management
/// </summary>
public class DocumentFunctions
{
    private readonly ILogger<DocumentFunctions> _logger;
    private readonly DocumentProcessingService _docService;
    private readonly AzureSearchService _searchService;

    public DocumentFunctions(
        ILogger<DocumentFunctions> logger,
        DocumentProcessingService docService,
        AzureSearchService searchService)
    {
        _logger = logger;
        _docService = docService;
        _searchService = searchService;
    }

    /// <summary>
    /// POST /api/documents/upload
    /// Upload and index a document (PDF, TXT, MD)
    /// </summary>
    [Function("UploadDocument")]
    public async Task<HttpResponseData> UploadDocumentAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "documents/upload")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default" 
            : "default";
            
        _logger.LogInformation("[{CorrelationId}] Document upload request received for tenant {TenantId}", correlationId, tenantId);

        try
        {
            // Parse JSON request with base64 file content
            var requestBody = await new StreamReader(req.Body).ReadToEndAsync();
            var uploadRequest = JsonSerializer.Deserialize<DocumentUploadRequest>(requestBody, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (uploadRequest == null)
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "Invalid request body", correlationId);
            }

            if (string.IsNullOrWhiteSpace(uploadRequest.FileName))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "FileName is required", correlationId);
            }

            if (string.IsNullOrWhiteSpace(uploadRequest.FileContentBase64))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "FileContentBase64 is required", correlationId);
            }

            _logger.LogInformation("[{CorrelationId}] Processing file: {FileName}", 
                correlationId, uploadRequest.FileName);

            // Decode base64 content
            byte[] fileBytes;
            try
            {
                fileBytes = Convert.FromBase64String(uploadRequest.FileContentBase64);
            }
            catch (FormatException)
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "Invalid base64 content", correlationId);
            }

            using var fileStream = new MemoryStream(fileBytes);

            // Extract text from document
            var text = await _docService.ExtractTextAsync(fileStream, uploadRequest.FileName);

            if (string.IsNullOrWhiteSpace(text))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "No text content could be extracted from the document", correlationId);
            }

            // Index the document
            var chunkCount = await _searchService.IndexDocumentAsync(
                title: uploadRequest.Title ?? uploadRequest.FileName,
                content: text,
                source: uploadRequest.FileName,
                tenantId: tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new DocumentUploadResponse
            {
                Success = true,
                FileName = uploadRequest.FileName,
                ChunksIndexed = chunkCount,
                CharactersProcessed = text.Length,
                CorrelationId = correlationId
            });

            _logger.LogInformation("[{CorrelationId}] Document indexed successfully: {ChunkCount} chunks", 
                correlationId, chunkCount);

            return response;
        }
        catch (NotSupportedException ex)
        {
            _logger.LogWarning(ex, "[{CorrelationId}] Unsupported file type", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.UnsupportedMediaType,
                ex.Message, correlationId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error uploading document", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                "An error occurred processing the document", correlationId);
        }
    }

    /// <summary>
    /// GET /api/documents/search?query=...
    /// Search for documents in the knowledge base
    /// </summary>
    [Function("SearchDocuments")]
    public async Task<HttpResponseData> SearchDocumentsAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "documents/search")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default" 
            : "default";
            
        _logger.LogInformation("[{CorrelationId}] Document search request received for tenant {TenantId}", correlationId, tenantId);

        try
        {
            var query = req.Query["query"];
            
            if (string.IsNullOrWhiteSpace(query))
            {
                return await CreateErrorResponseAsync(req, HttpStatusCode.BadRequest,
                    "Query parameter 'query' is required", correlationId);
            }

            var results = await _searchService.SearchAsync(query, top: 10, tenantId: tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new DocumentSearchResponse
            {
                Query = query,
                Results = results.Select(r => new SearchResultDto
                {
                    Title = r.Title,
                    Source = r.Source,
                    Content = r.Content,
                    Score = r.Score,
                    ChunkIndex = r.ChunkIndex
                }).ToList(),
                CorrelationId = correlationId
            });

            _logger.LogInformation("[{CorrelationId}] Found {Count} results", correlationId, results.Count);

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error searching documents", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                "An error occurred searching documents", correlationId);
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

    /// <summary>
    /// GET /api/documents/init
    /// Initialize the search index
    /// </summary>
    [Function("InitializeIndex")]
    public async Task<HttpResponseData> InitializeIndexAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "documents/init")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        _logger.LogInformation("[{CorrelationId}] Index initialization request received", correlationId);

        try
        {
            await _searchService.EnsureIndexExistsAsync();

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                Success = true,
                Message = "Search index initialized successfully",
                CorrelationId = correlationId
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error initializing index", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                $"Error initializing index: {ex.Message}", correlationId);
        }
    }

    /// <summary>
    /// GET /api/documents/status
    /// Get index status and document count for a specific tenant
    /// </summary>
    [Function("GetIndexStatus")]
    public async Task<HttpResponseData> GetIndexStatusAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "documents/status")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default" 
            : "default";
            
        _logger.LogInformation("[{CorrelationId}] Index status request received for tenant {TenantId}", correlationId, tenantId);

        try
        {
            // Search for all documents for this tenant
            var allDocs = await _searchService.SearchAsync("*", top: 1000, tenantId: tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                Success = true,
                IndexName = "helix-knowledge-base",
                TenantId = tenantId,
                TotalDocuments = allDocs.Count,
                UniqueFiles = allDocs.Select(d => d.Source).Distinct().ToList(),
                SampleDocuments = allDocs.Take(5).Select(d => new
                {
                    d.Title,
                    d.Source,
                    ContentPreview = d.Content.Substring(0, Math.Min(100, d.Content.Length)) + "...",
                    d.Score
                }).ToList(),
                CorrelationId = correlationId
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error getting index status", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                $"Error getting index status: {ex.Message}", correlationId);
        }
    }

    /// <summary>
    /// DELETE /api/documents/clear
    /// Delete all documents from the index for a specific tenant
    /// </summary>
    [Function("ClearIndex")]
    public async Task<HttpResponseData> ClearIndexAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "delete", Route = "documents/clear")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default" 
            : "default";
            
        _logger.LogInformation("[{CorrelationId}] Clear index request received for tenant {TenantId}", correlationId, tenantId);

        try
        {
            await _searchService.ClearIndexAsync(tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                Success = true,
                Message = $"All documents deleted from index for tenant {tenantId}",
                CorrelationId = correlationId
            });

            _logger.LogInformation("[{CorrelationId}] Index cleared successfully for tenant {TenantId}", correlationId, tenantId);

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error clearing index for tenant {TenantId}", correlationId, tenantId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                $"Error clearing index: {ex.Message}", correlationId);
        }
    }

    /// <summary>
    /// DELETE /api/documents/index/recreate
    /// Recreate the entire index (deletes and recreates with new schema)
    /// </summary>
    [Function("RecreateIndex")]
    public async Task<HttpResponseData> RecreateIndexAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "delete", Route = "documents/index/recreate")] HttpRequestData req)
    {
        var correlationId = Guid.NewGuid().ToString();
        _logger.LogInformation("[{CorrelationId}] Recreate index request received", correlationId);

        try
        {
            await _searchService.RecreateIndexAsync();

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                Success = true,
                Message = "Index recreated successfully with new schema",
                CorrelationId = correlationId
            });

            _logger.LogInformation("[{CorrelationId}] Index recreated successfully", correlationId);

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[{CorrelationId}] Error recreating index", correlationId);
            return await CreateErrorResponseAsync(req, HttpStatusCode.InternalServerError,
                $"Error recreating index: {ex.Message}", correlationId);
        }
    }
}

// DTOs
public class DocumentUploadRequest
{
    public string FileName { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string FileContentBase64 { get; set; } = string.Empty;
}

public class DocumentUploadResponse
{
    public bool Success { get; set; }
    public string FileName { get; set; } = string.Empty;
    public int ChunksIndexed { get; set; }
    public int CharactersProcessed { get; set; }
    public string CorrelationId { get; set; } = string.Empty;
}

public class DocumentSearchResponse
{
    public string Query { get; set; } = string.Empty;
    public List<SearchResultDto> Results { get; set; } = new();
    public string CorrelationId { get; set; } = string.Empty;
}

public class SearchResultDto
{
    public string Title { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public double Score { get; set; }
    public int ChunkIndex { get; set; }
}
