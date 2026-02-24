using Azure;
using Azure.Search.Documents;
using Azure.Search.Documents.Indexes;
using Azure.Search.Documents.Indexes.Models;
using Azure.Search.Documents.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Text;
using System.Text.Json;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Service for managing document indexing and search in Azure AI Search
/// </summary>
public class AzureSearchService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<AzureSearchService> _logger;
    private const string IndexName = "helix-knowledge-base";
    
    private SearchClient? _searchClient;
    private SearchIndexClient? _indexClient;

    public AzureSearchService(
        IConfiguration configuration,
        ILogger<AzureSearchService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    private void EnsureInitialized()
    {
        if (_searchClient != null && _indexClient != null)
            return;

        var searchEndpoint = _configuration["AzureSearch:Endpoint"];
        var searchKey = _configuration["AzureSearch:ApiKey"];

        if (string.IsNullOrEmpty(searchEndpoint) || searchEndpoint.Contains("your-search-service"))
        {
            throw new InvalidOperationException(
                "Azure Search Endpoint is not configured. Please set AzureSearch:Endpoint in local.settings.json");
        }

        if (string.IsNullOrEmpty(searchKey) || searchKey.Contains("YOUR_AZURE_SEARCH"))
        {
            throw new InvalidOperationException(
                "Azure Search API Key is not configured. Please set AzureSearch:ApiKey in local.settings.json");
        }

        var credential = new AzureKeyCredential(searchKey);
        _indexClient = new SearchIndexClient(new Uri(searchEndpoint), credential);
        _searchClient = _indexClient.GetSearchClient(IndexName);
        
        _logger.LogInformation("Azure Search Service initialized with endpoint: {Endpoint}", searchEndpoint);
    }

    /// <summary>
    /// Initialize the search index if it doesn't exist
    /// </summary>
    public async Task EnsureIndexExistsAsync()
    {
        EnsureInitialized();
        
        try
        {
            await _indexClient!.GetIndexAsync(IndexName);
            _logger.LogInformation("Search index '{IndexName}' already exists", IndexName);
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            _logger.LogInformation("Creating search index '{IndexName}'...", IndexName);
            
            var index = new SearchIndex(IndexName)
            {
                Fields =
                {
                    new SimpleField("id", SearchFieldDataType.String) { IsKey = true, IsFilterable = true },
                    new SearchableField("content") { IsFilterable = false },
                    new SearchableField("title") { IsFilterable = true },
                    new SimpleField("source", SearchFieldDataType.String) { IsFilterable = true },
                    new SimpleField("tenantId", SearchFieldDataType.String) { IsFilterable = true },
                    new SimpleField("uploadedAt", SearchFieldDataType.DateTimeOffset) { IsFilterable = true, IsSortable = true },
                    new SimpleField("chunkIndex", SearchFieldDataType.Int32) { IsFilterable = true }
                }
            };

            await _indexClient!.CreateIndexAsync(index);
            _logger.LogInformation("Search index '{IndexName}' created successfully", IndexName);
        }
    }

    /// <summary>
    /// Recreate the search index (delete and create with new schema)
    /// </summary>
    public async Task RecreateIndexAsync()
    {
        EnsureInitialized();
        
        _logger.LogInformation("Recreating search index '{IndexName}'...", IndexName);
        
        // Delete existing index if it exists
        try
        {
            await _indexClient!.DeleteIndexAsync(IndexName);
            _logger.LogInformation("Deleted existing index '{IndexName}'", IndexName);
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            _logger.LogInformation("Index '{IndexName}' does not exist, creating new one", IndexName);
        }

        // Create new index with current schema
        var index = new SearchIndex(IndexName)
        {
            Fields =
            {
                new SimpleField("id", SearchFieldDataType.String) { IsKey = true, IsFilterable = true },
                new SearchableField("content") { IsFilterable = false },
                new SearchableField("title") { IsFilterable = true },
                new SimpleField("source", SearchFieldDataType.String) { IsFilterable = true },
                new SimpleField("tenantId", SearchFieldDataType.String) { IsFilterable = true },
                new SimpleField("uploadedAt", SearchFieldDataType.DateTimeOffset) { IsFilterable = true, IsSortable = true },
                new SimpleField("chunkIndex", SearchFieldDataType.Int32) { IsFilterable = true }
            }
        };

        await _indexClient!.CreateIndexAsync(index);
        _logger.LogInformation("Search index '{IndexName}' recreated successfully with tenantId field", IndexName);
    }

    /// <summary>
    /// Index a document by chunking it into smaller pieces
    /// </summary>
    public async Task<int> IndexDocumentAsync(string title, string content, string source, string tenantId = "default")
    {
        EnsureInitialized();
        
        // Clean up text: remove excessive spaces
        content = System.Text.RegularExpressions.Regex.Replace(content, @"\s+", " ");
        content = content.Trim();
        
        var chunks = ChunkText(content, maxChunkSize: 1000, overlapSize: 200);
        var documents = new List<SearchDocument>();

        for (int i = 0; i < chunks.Count; i++)
        {
            var doc = new SearchDocument
            {
                ["id"] = $"{Guid.NewGuid()}",
                ["content"] = chunks[i],
                ["title"] = title,
                ["source"] = source,
                ["tenantId"] = tenantId,
                ["uploadedAt"] = DateTimeOffset.UtcNow,
                ["chunkIndex"] = i
            };
            documents.Add(doc);
        }

        var batch = IndexDocumentsBatch.Upload(documents);
        var result = await _searchClient!.IndexDocumentsAsync(batch);

        _logger.LogInformation(
            "Indexed {ChunkCount} chunks for document '{Title}'",
            chunks.Count,
            title);

        // Wait a moment for indexing to complete
        await Task.Delay(2000);

        return chunks.Count;
    }

    /// <summary>
    /// Search for relevant documents based on query
    /// </summary>
    public async Task<List<SearchResult>> SearchAsync(string query, int top = 5, string tenantId = "default")
    {
        EnsureInitialized();
        
        var options = new SearchOptions
        {
            Size = top,
            Select = { "id", "content", "title", "source", "chunkIndex", "tenantId" },
            Filter = $"tenantId eq '{tenantId}'",
            IncludeTotalCount = true,
            QueryType = Azure.Search.Documents.Models.SearchQueryType.Full,
            SearchMode = Azure.Search.Documents.Models.SearchMode.Any // More relaxed matching
        };

        _logger.LogInformation("Searching for: '{Query}' (top {Top}, tenant: {TenantId})", query, top, tenantId);

        var searchResults = await _searchClient!.SearchAsync<SearchDocument>(query, options);
        var results = new List<SearchResult>();

        await foreach (var result in searchResults.Value.GetResultsAsync())
        {
            _logger.LogInformation(
                "Found result: Title='{Title}', Score={Score}",
                result.Document["title"],
                result.Score);

            results.Add(new SearchResult
            {
                Content = result.Document["content"]?.ToString() ?? "",
                Title = result.Document["title"]?.ToString() ?? "",
                Source = result.Document["source"]?.ToString() ?? "",
                Score = result.Score ?? 0,
                ChunkIndex = Convert.ToInt32(result.Document["chunkIndex"])
            });
        }

        _logger.LogInformation(
            "Found {Count} results for query '{Query}' (Total in index: {Total})",
            results.Count,
            query,
            searchResults.Value.TotalCount);

        return results;
    }

    /// <summary>
    /// Chunk text into smaller overlapping pieces for better search granularity
    /// </summary>
    private List<string> ChunkText(string text, int maxChunkSize, int overlapSize)
    {
        var chunks = new List<string>();
        var sentences = text.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
        
        var currentChunk = new StringBuilder();
        var previousChunk = new StringBuilder();

        foreach (var sentence in sentences)
        {
            var trimmedSentence = sentence.Trim() + ".";
            
            if (currentChunk.Length + trimmedSentence.Length > maxChunkSize)
            {
                if (currentChunk.Length > 0)
                {
                    chunks.Add(currentChunk.ToString().Trim());
                    
                    // Keep overlap from previous chunk
                    previousChunk = new StringBuilder(currentChunk.ToString());
                    currentChunk.Clear();
                    
                    // Add overlap from end of previous chunk
                    var overlap = GetLastNChars(previousChunk.ToString(), overlapSize);
                    currentChunk.Append(overlap);
                }
            }

            currentChunk.Append(trimmedSentence).Append(" ");
        }

        if (currentChunk.Length > 0)
        {
            chunks.Add(currentChunk.ToString().Trim());
        }

        return chunks;
    }

    private string GetLastNChars(string text, int n)
    {
        if (text.Length <= n) return text;
        
        var lastPart = text.Substring(text.Length - n);
        var firstSpaceIndex = lastPart.IndexOf(' ');
        
        return firstSpaceIndex > 0 ? lastPart.Substring(firstSpaceIndex + 1) : lastPart;
    }

    /// <summary>
    /// Delete all documents from the index for a specific tenant
    /// </summary>
    public async Task ClearIndexAsync(string tenantId = "default")
    {
        EnsureInitialized();

        _logger.LogInformation("Clearing documents for tenant {TenantId} from index {IndexName}", tenantId, IndexName);

        // Search for all documents for this tenant (just need IDs)
        var searchOptions = new SearchOptions
        {
            Size = 1000,
            Select = { "id" },
            Filter = $"tenantId eq '{tenantId}'"
        };

        var searchResults = await _searchClient!.SearchAsync<SearchDocument>("*", searchOptions);
        var docsToDelete = new List<SearchDocument>();

        await foreach (var result in searchResults.Value.GetResultsAsync())
        {
            docsToDelete.Add(new SearchDocument { ["id"] = result.Document["id"] });
        }

        if (docsToDelete.Count > 0)
        {
            var batch = IndexDocumentsBatch.Delete(docsToDelete);
            await _searchClient.IndexDocumentsAsync(batch);

            _logger.LogInformation("Deleted {Count} documents for tenant {TenantId} from index {IndexName}", 
                docsToDelete.Count, tenantId, IndexName);
        }
        else
        {
            _logger.LogInformation("No documents to delete for tenant {TenantId} from index {IndexName}", tenantId, IndexName);
        }
    }
}

/// <summary>
/// Search result from Azure AI Search
/// </summary>
public class SearchResult
{
    public string Content { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public double Score { get; set; }
    public int ChunkIndex { get; set; }
}
