using System.Text.Json;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Services;

public class PromptOptimizationService
{
    private readonly HelixChatService _chatService;
    private readonly ILogger<PromptOptimizationService> _logger;

    public PromptOptimizationService(
        HelixChatService chatService,
        ILogger<PromptOptimizationService> logger)
    {
        _chatService = chatService;
        _logger = logger;
    }

    public async Task<(string optimizedPrompt, string optimizedInstruction, string reasoning)> OptimizePromptAsync(
        string originalPrompt,
        string originalInstruction,
        JsonDocument aiResult,
        JsonDocument userCorrections)
    {
        _logger.LogInformation("Optimiere Prompt basierend auf User-Feedback");

        // Diff zwischen KI-Ergebnis und User-Korrekturen analysieren
        var diff = AnalyzeDifferences(aiResult, userCorrections);

        var metaPrompt = $@"Du bist ein Experte für Prompt Engineering. Analysiere folgende Situation und optimiere den Prompt.

ORIGINAL PROMPT:
{originalPrompt}

ORIGINAL INSTRUCTION:
{originalInstruction}

KI-ERGEBNIS (was die KI extrahiert hat):
{aiResult.RootElement.ToString()}

USER-KORREKTUREN (was der User korrigiert/ergänzt hat):
{userCorrections.RootElement.ToString()}

IDENTIFIZIERTE UNTERSCHIEDE:
{diff}

AUFGABE:
Erstelle einen verbesserten Prompt und eine verbesserte Instruction, die beim nächsten Mal direkt die User-Erwartungen erfüllen.
Fokussiere besonders auf die Bereiche, die der User korrigiert hat.

Antworte NUR mit einem JSON-Objekt in diesem Format:
{{
  ""optimizedPrompt"": ""Der verbesserte Prompt..."",
  ""optimizedInstruction"": ""Die verbesserte System-Instruction..."",
  ""reasoning"": ""Kurze Erklärung, was verbessert wurde und warum""
}}";

        try
        {
            var response = await _chatService.ChatWithContextAsync(
                metaPrompt,
                new List<string>(), // keine RAG-Context chunks
                "Du bist ein Experte für Prompt Engineering und Optimierung."
            );

            // JSON extrahieren
            var jsonMatch = System.Text.RegularExpressions.Regex.Match(response, @"\{[\s\S]*\}", System.Text.RegularExpressions.RegexOptions.Multiline);
            if (!jsonMatch.Success)
            {
                throw new Exception("Keine gültige JSON-Antwort erhalten");
            }

            var jsonString = jsonMatch.Value;
            using var doc = JsonDocument.Parse(jsonString);
            var root = doc.RootElement;

            var optimizedPrompt = root.GetProperty("optimizedPrompt").GetString() ?? originalPrompt;
            var optimizedInstruction = root.GetProperty("optimizedInstruction").GetString() ?? originalInstruction;
            var reasoning = root.GetProperty("reasoning").GetString() ?? "Keine Begründung verfügbar";

            _logger.LogInformation("Prompt optimiert: {Reasoning}", reasoning);

            return (optimizedPrompt, optimizedInstruction, reasoning);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Prompt-Optimierung");
            return (originalPrompt, originalInstruction, "Optimierung fehlgeschlagen");
        }
    }

    private string AnalyzeDifferences(JsonDocument original, JsonDocument corrected)
    {
        var differences = new List<string>();

        try
        {
            var originalObj = original.RootElement;
            var correctedObj = corrected.RootElement;

            foreach (var property in correctedObj.EnumerateObject())
            {
                if (originalObj.TryGetProperty(property.Name, out var originalValue))
                {
                    var originalStr = originalValue.ToString();
                    var correctedStr = property.Value.ToString();

                    if (originalStr != correctedStr)
                    {
                        differences.Add($"- Feld '{property.Name}': '{originalStr}' → '{correctedStr}'");
                    }
                }
                else
                {
                    differences.Add($"- Feld '{property.Name}' wurde hinzugefügt: '{property.Value}'");
                }
            }

            foreach (var property in originalObj.EnumerateObject())
            {
                if (!correctedObj.TryGetProperty(property.Name, out _))
                {
                    differences.Add($"- Feld '{property.Name}' wurde entfernt");
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Fehler beim Analysieren der Unterschiede");
            return "Konnte Unterschiede nicht analysieren";
        }

        return differences.Any() 
            ? string.Join("\n", differences) 
            : "Keine wesentlichen Unterschiede gefunden";
    }
}
