using Azure;
using Azure.Data.Tables;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Services;

public class DocumentAnalysisRepository
{
    private readonly TableClient _tableClient;
    private readonly ILogger<DocumentAnalysisRepository> _logger;

    public DocumentAnalysisRepository(IConfiguration configuration, ILogger<DocumentAnalysisRepository> logger)
    {
        var connectionString = configuration["TenantStorage"] ?? "UseDevelopmentStorage=true";
        var tableServiceClient = new TableServiceClient(connectionString);
        _tableClient = tableServiceClient.GetTableClient("documentanalysis");
        _tableClient.CreateIfNotExists();
        _logger = logger;
    }

    public async Task<DocumentAnalysis> SaveAsync(DocumentAnalysis analysis)
    {
        // Azure Table Storage has a 64KB limit per property (32K chars for UTF-16)
        // Solution: Store large DocumentContent separately in chunks
        
        var contentLength = analysis.DocumentContent?.Length ?? 0;
        
        // Store DocumentContent in separate entities if it's large
        if (contentLength > 5000)
        {
            await SaveDocumentContentInChunksAsync(analysis.TenantId, analysis.Id, analysis.DocumentContent ?? "");
            _logger.LogInformation("DocumentContent ({Length} chars) stored in separate chunks", contentLength);
        }
        
        // Create a storage version WITHOUT DocumentContent (we stored it separately)
        var storageAnalysis = new DocumentAnalysis
        {
            Id = analysis.Id,
            DocumentId = analysis.DocumentId,
            FileName = analysis.FileName,
            TenantId = analysis.TenantId,
            DocumentClass = analysis.DocumentClass,
            DocumentContent = contentLength > 5000 
                ? $"[Stored separately - {contentLength} chars total]" 
                : analysis.DocumentContent, // Small content can stay inline
            Iterations = analysis.Iterations,
            FinalResult = analysis.FinalResult,
            OptimizedPrompt = analysis.OptimizedPrompt,
            OptimizedInstruction = analysis.OptimizedInstruction,
            CreatedAt = analysis.CreatedAt,
            LastOptimizedAt = analysis.LastOptimizedAt
        };
        
        var fullJson = JsonSerializer.Serialize(storageAnalysis);
        
        // Final safety check
        if (fullJson.Length > 31000)
        {
            _logger.LogWarning("JSON still too large ({Length} chars), truncating iterations", fullJson.Length);
            
            // Keep only last 3 iterations
            if (storageAnalysis.Iterations.Count > 3)
            {
                storageAnalysis.Iterations = storageAnalysis.Iterations.TakeLast(3).ToList();
                fullJson = JsonSerializer.Serialize(storageAnalysis);
            }
        }
        
        var entity = new TableEntity(analysis.TenantId, analysis.Id)
        {
            { "DocumentId", analysis.DocumentId },
            { "FileName", analysis.FileName },
            { "DocumentClass", analysis.DocumentClass },
            { "OptimizedPrompt", analysis.OptimizedPrompt },
            { "OptimizedInstruction", analysis.OptimizedInstruction },
            { "CreatedAt", analysis.CreatedAt },
            { "LastOptimizedAt", analysis.LastOptimizedAt },
            { "DataJson", fullJson }
        };

        await _tableClient.UpsertEntityAsync(entity);
        _logger.LogInformation("DocumentAnalysis saved: {Id}, JSON: {JsonSize} chars, Content: {ContentSize} chars", 
            analysis.Id, fullJson.Length, contentLength);
        return analysis;
    }
    
    private async Task SaveDocumentContentInChunksAsync(string tenantId, string analysisId, string content)
    {
        const int chunkSize = 30000; // Safe chunk size
        var chunks = new List<string>();
        
        for (int i = 0; i < content.Length; i += chunkSize)
        {
            var remainingLength = Math.Min(chunkSize, content.Length - i);
            chunks.Add(content.Substring(i, remainingLength));
        }
        
        _logger.LogInformation("Splitting content into {ChunkCount} chunks", chunks.Count);
        
        // Store each chunk as a separate entity
        for (int i = 0; i < chunks.Count; i++)
        {
            var chunkEntity = new TableEntity(tenantId, $"{analysisId}_content_{i}")
            {
                { "AnalysisId", analysisId },
                { "ChunkIndex", i },
                { "ChunkCount", chunks.Count },
                { "Content", chunks[i] }
            };
            
            await _tableClient.UpsertEntityAsync(chunkEntity);
        }
    }
    
    private async Task<string> LoadDocumentContentFromChunksAsync(string tenantId, string analysisId)
    {
        // Query all chunks for this analysis
        var query = _tableClient.QueryAsync<TableEntity>(
            filter: $"PartitionKey eq '{tenantId}' and AnalysisId eq '{analysisId}'",
            select: new[] { "ChunkIndex", "Content", "ChunkCount" }
        );
        
        var chunks = new SortedDictionary<int, string>();
        int totalChunks = 0;
        
        await foreach (var chunkEntity in query)
        {
            if (chunkEntity.TryGetValue("ChunkIndex", out var indexObj) && 
                chunkEntity.TryGetValue("Content", out var contentObj))
            {
                var index = Convert.ToInt32(indexObj);
                chunks[index] = contentObj?.ToString() ?? "";
                
                if (chunkEntity.TryGetValue("ChunkCount", out var countObj))
                {
                    totalChunks = Convert.ToInt32(countObj);
                }
            }
        }
        
        if (chunks.Count == 0)
        {
            return string.Empty;
        }
        
        _logger.LogInformation("Loaded {LoadedChunks}/{TotalChunks} content chunks", chunks.Count, totalChunks);
        
        return string.Join("", chunks.Values);
    }

    public async Task<DocumentAnalysis?> GetAsync(string analysisId, string tenantId)
    {
        try
        {
            var response = await _tableClient.GetEntityAsync<TableEntity>(tenantId, analysisId);
            var entity = response.Value;
            
            if (entity.TryGetValue("DataJson", out var dataJson))
            {
                var analysis = JsonSerializer.Deserialize<DocumentAnalysis>(dataJson.ToString()!);
                
                if (analysis != null)
                {
                    // Check if DocumentContent was stored separately
                    if (analysis.DocumentContent?.Contains("[Stored separately") == true)
                    {
                        // Load the full content from chunks
                        var fullContent = await LoadDocumentContentFromChunksAsync(tenantId, analysisId);
                        if (!string.IsNullOrEmpty(fullContent))
                        {
                            analysis.DocumentContent = fullContent;
                            _logger.LogInformation("Restored full DocumentContent ({Length} chars) from chunks", fullContent.Length);
                        }
                    }
                }
                
                return analysis;
            }

            return null;
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            return null;
        }
    }

    public async Task<List<DocumentAnalysis>> GetByTenantAsync(string tenantId)
    {
        var results = new List<DocumentAnalysis>();
        
        await foreach (var entity in _tableClient.QueryAsync<TableEntity>(e => e.PartitionKey == tenantId))
        {
            if (entity.TryGetValue("DataJson", out var dataJson))
            {
                var analysis = JsonSerializer.Deserialize<DocumentAnalysis>(dataJson.ToString()!);
                if (analysis != null)
                {
                    results.Add(analysis);
                }
            }
        }

        return results;
    }

    public async Task DeleteAsync(string analysisId, string tenantId)
    {
        await _tableClient.DeleteEntityAsync(tenantId, analysisId);
        _logger.LogInformation("DocumentAnalysis gelöscht: {Id}", analysisId);
    }
}
