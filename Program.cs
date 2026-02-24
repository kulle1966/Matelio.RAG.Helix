using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Matelio.RAG.Api.Services;
using System.Text.Json;
using System.Text.Json.Serialization;

var builder = FunctionsApplication.CreateBuilder(args);

builder.ConfigureFunctionsWebApplication();

// Configure JSON serialization to use camelCase
builder.Services.Configure<JsonSerializerOptions>(options =>
{
    options.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

// Register base services (no dependencies)
builder.Services.AddSingleton<AzureSearchService>();
builder.Services.AddSingleton<HelixChatService>();
builder.Services.AddSingleton<DocumentIntelligenceService>();
builder.Services.AddSingleton<TenantInstructionService>();

// Register repositories (only need IConfiguration and ILogger)
builder.Services.AddSingleton<DocumentAnalysisRepository>();
builder.Services.AddSingleton<DocumentClassRepository>();

// Register services that depend on base services
builder.Services.AddSingleton<DocumentProcessingService>();  // needs DocumentIntelligenceService
builder.Services.AddSingleton<DocumentExtractionService>();  // needs HelixChatService, AzureSearchService
builder.Services.AddSingleton<PromptOptimizationService>();  // needs HelixChatService
builder.Services.AddSingleton<DocumentClassificationService>();  // needs HelixChatService, DocumentClassRepository

builder.Services
    .AddApplicationInsightsTelemetryWorkerService()
    .ConfigureFunctionsApplicationInsights();

builder.Build().Run();
