using Azure;
using Azure.Data.Tables;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Services;

public class DocumentClassRepository
{
    private readonly TableClient _tableClient;
    private readonly ILogger<DocumentClassRepository> _logger;

    public DocumentClassRepository(IConfiguration configuration, ILogger<DocumentClassRepository> logger)
    {
        var connectionString = configuration["TenantStorage"] ?? "UseDevelopmentStorage=true";
        var tableServiceClient = new TableServiceClient(connectionString);
        _tableClient = tableServiceClient.GetTableClient("documentclasses");
        _tableClient.CreateIfNotExists();
        _logger = logger;
    }

    public async Task<DocumentClass> SaveAsync(DocumentClass documentClass)
    {
        var entity = new TableEntity(documentClass.TenantId, documentClass.Id)
        {
            { "ClassName", documentClass.ClassName },
            { "Description", documentClass.Description },
            { "SuccessfulExtractions", documentClass.SuccessfulExtractions },
            { "AverageAccuracy", documentClass.AverageAccuracy },
            { "CreatedAt", documentClass.CreatedAt },
            { "LastUpdatedAt", documentClass.LastUpdatedAt },
            { "DataJson", JsonSerializer.Serialize(documentClass) }
        };

        await _tableClient.UpsertEntityAsync(entity);
        _logger.LogInformation("DocumentClass gespeichert: {ClassName}", documentClass.ClassName);
        return documentClass;
    }

    public async Task<DocumentClass?> GetByClassNameAsync(string tenantId, string className)
    {
        await foreach (var entity in _tableClient.QueryAsync<TableEntity>(
            e => e.PartitionKey == tenantId))
        {
            if (entity.TryGetValue("ClassName", out var name) && 
                name.ToString() == className &&
                entity.TryGetValue("DataJson", out var dataJson))
            {
                return JsonSerializer.Deserialize<DocumentClass>(dataJson.ToString()!);
            }
        }

        return null;
    }

    public async Task<List<DocumentClass>> GetAllClassesAsync(string tenantId)
    {
        var results = new List<DocumentClass>();
        
        await foreach (var entity in _tableClient.QueryAsync<TableEntity>(e => e.PartitionKey == tenantId))
        {
            if (entity.TryGetValue("DataJson", out var dataJson))
            {
                var documentClass = JsonSerializer.Deserialize<DocumentClass>(dataJson.ToString()!);
                if (documentClass != null)
                {
                    results.Add(documentClass);
                }
            }
        }

        return results;
    }

    public async Task DeleteAsync(string classId, string tenantId)
    {
        await _tableClient.DeleteEntityAsync(tenantId, classId);
        _logger.LogInformation("DocumentClass gelöscht: {Id}", classId);
    }
}
