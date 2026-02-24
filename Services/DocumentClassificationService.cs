using System.Text.Json;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Services;

public class DocumentClassificationService
{
    private readonly HelixChatService _chatService;
    private readonly DocumentClassRepository _classRepository;
    private readonly ILogger<DocumentClassificationService> _logger;

    public DocumentClassificationService(
        HelixChatService chatService,
        DocumentClassRepository classRepository,
        ILogger<DocumentClassificationService> logger)
    {
        _chatService = chatService;
        _classRepository = classRepository;
        _logger = logger;
    }

    public async Task<ClassificationResult> ClassifyDocumentAsync(string documentContent, string tenantId)
    {
        _logger.LogInformation("Klassifiziere Dokument für Tenant: {TenantId}", tenantId);

        // Erste 2000 Zeichen als Preview
        var preview = documentContent.Substring(0, Math.Min(2000, documentContent.Length));

        // Existierende Klassen für diesen Tenant laden
        var existingClasses = await _classRepository.GetAllClassesAsync(tenantId);

        var classificationPrompt = $@"Analysiere folgendes Dokument und klassifiziere es.

Dokument-Preview:
{preview}

Bekannte Dokumentklassen:
{(existingClasses.Any() ? string.Join("\n", existingClasses.Select(c => $"- {c.ClassName}: {c.Description} (Keywords: {string.Join(", ", c.ClassificationKeywords)})")) : "Keine bekannten Klassen vorhanden.")}

Aufgabe:
1. Wenn das Dokument zu einer bekannten Klasse passt, gib den exakten Klassennamen zurück
2. Wenn es eine neue Art von Dokument ist, schlage einen aussagekräftigen neuen Klassennamen vor (z.B. ""Rechnung"", ""Vertrag"", ""Technische Spezifikation"", ""Produktdatenblatt"")

Antworte NUR mit einem JSON-Objekt in diesem Format:
{{
  ""className"": ""Klassenname"",
  ""confidence"": 0.95,
  ""reasoning"": ""Kurze Begründung"",
  ""isNewClass"": true/false
}}";

        try
        {
            var response = await _chatService.ChatWithContextAsync(
                classificationPrompt,
                new List<string>(), // keine RAG-Context chunks
                "Du bist ein Experte für Dokumentklassifizierung."
            );

            // JSON aus Response extrahieren
            var jsonMatch = System.Text.RegularExpressions.Regex.Match(response, @"\{[^}]+\}");
            if (!jsonMatch.Success)
            {
                throw new Exception("Keine gültige JSON-Antwort erhalten");
            }

            var result = JsonSerializer.Deserialize<ClassificationResult>(jsonMatch.Value);
            if (result == null)
            {
                throw new Exception("Konnte ClassificationResult nicht deserialisieren");
            }

            _logger.LogInformation("Dokument klassifiziert als: {ClassName} (Confidence: {Confidence})", 
                result.ClassName, result.Confidence);

            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Dokumentklassifizierung");
            return new ClassificationResult
            {
                ClassName = "Unklassifiziert",
                Confidence = 0.0,
                Reasoning = "Klassifizierung fehlgeschlagen",
                IsNewClass = true
            };
        }
    }
}
