using Azure;
using Azure.Data.Tables;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Service for managing tenant-specific instructions for the LLM
/// </summary>
public class TenantInstructionService
{
    private readonly TableClient _tableClient;
    private readonly ILogger<TenantInstructionService> _logger;
    private const string DefaultInstruction = @"You are a helpful AI assistant. Answer questions based EXCLUSIVELY on the provided document context.

CRITICAL INSTRUCTIONS:
1. ONLY use information from the provided context
2. If the answer is not in the context, say 'This information is not found in the uploaded documents.'
3. Be precise and quote exact information from the documents
4. Do not use your general knowledge
5. only answer in german language";

    public TenantInstructionService(
        IConfiguration configuration,
        ILogger<TenantInstructionService> logger)
    {
        _logger = logger;

        var connectionString = configuration["TenantStorage"] ?? "UseDevelopmentStorage=true";
        var serviceClient = new TableServiceClient(connectionString);
        
        _tableClient = serviceClient.GetTableClient("tenantsettings");
        _tableClient.CreateIfNotExists();

        _logger.LogInformation("TenantInstructionService initialized with table: tenantsettings");
    }

    /// <summary>
    /// Get instruction for a specific tenant
    /// </summary>
    public async Task<string> GetInstructionAsync(string tenantId)
    {
        try
        {
            var entity = await _tableClient.GetEntityAsync<TenantInstructionEntity>("instruction", tenantId);
            _logger.LogInformation("Retrieved instruction for tenant: {TenantId}", tenantId);
            return entity.Value.Instruction ?? DefaultInstruction;
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            _logger.LogInformation("No custom instruction found for tenant: {TenantId}, using default", tenantId);
            return DefaultInstruction;
        }
    }

    /// <summary>
    /// Set instruction for a specific tenant
    /// </summary>
    public async Task SetInstructionAsync(string tenantId, string instruction)
    {
        var entity = new TenantInstructionEntity
        {
            PartitionKey = "instruction",
            RowKey = tenantId,
            Instruction = instruction,
            UpdatedAt = DateTime.UtcNow
        };

        await _tableClient.UpsertEntityAsync(entity);
        _logger.LogInformation("Set instruction for tenant: {TenantId}", tenantId);
    }

    /// <summary>
    /// Delete instruction for a specific tenant (falls back to default)
    /// </summary>
    public async Task DeleteInstructionAsync(string tenantId)
    {
        try
        {
            await _tableClient.DeleteEntityAsync("instruction", tenantId);
            _logger.LogInformation("Deleted instruction for tenant: {TenantId}", tenantId);
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            _logger.LogWarning("No instruction found to delete for tenant: {TenantId}", tenantId);
        }
    }

    /// <summary>
    /// List all tenants with custom instructions
    /// </summary>
    public async Task<List<TenantInstructionInfo>> ListTenantsAsync()
    {
        var tenants = new List<TenantInstructionInfo>();
        
        await foreach (var entity in _tableClient.QueryAsync<TenantInstructionEntity>(e => e.PartitionKey == "instruction"))
        {
            tenants.Add(new TenantInstructionInfo
            {
                TenantId = entity.RowKey,
                Instruction = entity.Instruction ?? "",
                UpdatedAt = entity.UpdatedAt
            });
        }

        return tenants;
    }
}

/// <summary>
/// Table entity for storing tenant instructions
/// </summary>
public class TenantInstructionEntity : ITableEntity
{
    public string PartitionKey { get; set; } = "instruction";
    public string RowKey { get; set; } = "";
    public DateTimeOffset? Timestamp { get; set; }
    public ETag ETag { get; set; }
    
    public string? Instruction { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>
/// DTO for returning tenant instruction information
/// </summary>
public class TenantInstructionInfo
{
    public string TenantId { get; set; } = "";
    public string Instruction { get; set; } = "";
    public DateTime UpdatedAt { get; set; }
}
