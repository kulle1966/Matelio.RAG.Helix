using System.Text.Json;

namespace Matelio.RAG.Api.Services.Models;

public class DocumentClass
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string TenantId { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    
    // JSON Schema das für diese Klasse erwartet wird
    public JsonDocument? ExpectedSchema { get; set; }
    
    // Optimierte Prompts für diese Dokumentklasse
    public string OptimizedPrompt { get; set; } = string.Empty;
    public string OptimizedInstruction { get; set; } = string.Empty;
    
    // Keywords für Auto-Klassifizierung
    public List<string> ClassificationKeywords { get; set; } = new();
    
    // Statistiken
    public int SuccessfulExtractions { get; set; }
    public double AverageAccuracy { get; set; }
    
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastUpdatedAt { get; set; } = DateTime.UtcNow;
}

public class ClassificationResult
{
    public string ClassName { get; set; } = string.Empty;
    public double Confidence { get; set; }
    public string Reasoning { get; set; } = string.Empty;
    public bool IsNewClass { get; set; }
}
