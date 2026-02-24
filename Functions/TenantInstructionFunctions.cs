using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using System.Net;
using System.Text.Json;
using Matelio.RAG.Api.Services;

namespace Matelio.RAG.Api.Functions;

/// <summary>
/// Functions for managing tenant-specific instructions
/// </summary>
public class TenantInstructionFunctions
{
    private readonly TenantInstructionService _instructionService;
    private readonly ILogger<TenantInstructionFunctions> _logger;

    public TenantInstructionFunctions(
        TenantInstructionService instructionService,
        ILogger<TenantInstructionFunctions> logger)
    {
        _instructionService = instructionService;
        _logger = logger;
    }

    /// <summary>
    /// GET /api/tenants/{tenantId}/instruction
    /// Get instruction for a specific tenant
    /// </summary>
    [Function("GetTenantInstruction")]
    public async Task<HttpResponseData> GetInstructionAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "tenants/{tenantId}/instruction")] HttpRequestData req,
        string tenantId)
    {
        _logger.LogInformation("Getting instruction for tenant: {TenantId}", tenantId);

        try
        {
            var instruction = await _instructionService.GetInstructionAsync(tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                tenantId = tenantId,
                instruction = instruction
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting instruction for tenant: {TenantId}", tenantId);
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteStringAsync($"Error: {ex.Message}");
            return errorResponse;
        }
    }

    /// <summary>
    /// PUT /api/tenants/{tenantId}/instruction
    /// Set instruction for a specific tenant
    /// </summary>
    [Function("SetTenantInstruction")]
    public async Task<HttpResponseData> SetInstructionAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "put", Route = "tenants/{tenantId}/instruction")] HttpRequestData req,
        string tenantId)
    {
        _logger.LogInformation("Setting instruction for tenant: {TenantId}", tenantId);

        try
        {
            var requestBody = await req.ReadAsStringAsync();
            var payload = JsonSerializer.Deserialize<SetInstructionRequest>(requestBody ?? "{}");

            if (string.IsNullOrWhiteSpace(payload?.Instruction))
            {
                var badRequest = req.CreateResponse(HttpStatusCode.BadRequest);
                await badRequest.WriteStringAsync("Instruction cannot be empty");
                return badRequest;
            }

            await _instructionService.SetInstructionAsync(tenantId, payload.Instruction);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                message = $"Instruction set successfully for tenant: {tenantId}",
                tenantId = tenantId
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error setting instruction for tenant: {TenantId}", tenantId);
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteStringAsync($"Error: {ex.Message}");
            return errorResponse;
        }
    }

    /// <summary>
    /// DELETE /api/tenants/{tenantId}/instruction
    /// Delete instruction for a specific tenant (falls back to default)
    /// </summary>
    [Function("DeleteTenantInstruction")]
    public async Task<HttpResponseData> DeleteInstructionAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "delete", Route = "tenants/{tenantId}/instruction")] HttpRequestData req,
        string tenantId)
    {
        _logger.LogInformation("Deleting instruction for tenant: {TenantId}", tenantId);

        try
        {
            await _instructionService.DeleteInstructionAsync(tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                message = $"Instruction deleted for tenant: {tenantId}. Will use default instruction.",
                tenantId = tenantId
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting instruction for tenant: {TenantId}", tenantId);
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteStringAsync($"Error: {ex.Message}");
            return errorResponse;
        }
    }

    /// <summary>
    /// GET /api/tenants/instructions
    /// List all tenants with custom instructions
    /// </summary>
    [Function("ListTenantInstructions")]
    public async Task<HttpResponseData> ListInstructionsAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "tenants/instructions")] HttpRequestData req)
    {
        _logger.LogInformation("Listing all tenant instructions");

        try
        {
            var tenants = await _instructionService.ListTenantsAsync();

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                count = tenants.Count,
                tenants = tenants
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error listing tenant instructions");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteStringAsync($"Error: {ex.Message}");
            return errorResponse;
        }
    }
}

/// <summary>
/// Request model for setting instruction
/// </summary>
public class SetInstructionRequest
{
    public string Instruction { get; set; } = "";
}
