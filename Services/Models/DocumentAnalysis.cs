using System.Text.Json;

namespace Matelio.RAG.Api.Services.Models;

public class DocumentAnalysis
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string DocumentId { get; set; } = string.Empty;
    public string TenantId { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string DocumentClass { get; set; } = string.Empty;
    
    // Der ursprüngliche Dokumentinhalt (für Re-Extraktion ohne Index)
    public string DocumentContent { get; set; } = string.Empty;
    
    // Das finale Ergebnis
    public JsonDocument? FinalResult { get; set; }
    
    // Der beste Prompt/Instruction
    public string OptimizedPrompt { get; set; } = string.Empty;
    public string OptimizedInstruction { get; set; } = string.Empty;
    
    // JSON Schema das erwartet wird
    public JsonDocument? ExpectedSchema { get; set; }
    
    // Iteration History
    public List<IterationStep> Iterations { get; set; } = new();
    
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastOptimizedAt { get; set; } = DateTime.UtcNow;
}

public class IterationStep
{
    public int Version { get; set; }
    public string Prompt { get; set; } = string.Empty;
    public string Instruction { get; set; } = string.Empty;
    public JsonDocument? Result { get; set; }
    public JsonDocument? UserCorrectionsFromPrevious { get; set; }
    public double Accuracy { get; set; } // 0.0 - 1.0
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
