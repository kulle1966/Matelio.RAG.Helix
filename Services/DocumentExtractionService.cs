using System.Text.Json;
using Microsoft.Extensions.Logging;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Services;

public class DocumentExtractionService
{
    private readonly HelixChatService _chatService;
    private readonly AzureSearchService _searchService;
    private readonly ILogger<DocumentExtractionService> _logger;

    public DocumentExtractionService(
        HelixChatService chatService,
        AzureSearchService searchService,
        ILogger<DocumentExtractionService> logger)
    {
        _chatService = chatService;
        _searchService = searchService;
        _logger = logger;
    }

    public async Task<JsonDocument> ExtractAsync(
        string documentId,
        string tenantId,
        string prompt,
        string instruction,
        JsonDocument? expectedSchema)
    {
        _logger.LogInformation("Extrahiere Daten aus Dokument {DocumentId} mit Prompt", documentId);

        // Dokument-Inhalt aus Search Index holen
        var searchResults = await _searchService.SearchAsync($"id:{documentId}", top: 1, tenantId: tenantId);
        
        if (!searchResults.Any())
        {
            throw new Exception($"Dokument {documentId} nicht im Index gefunden");
        }

        var documentContent = searchResults.First().Content;
        
        return await ExtractFromContentAsync(documentContent, prompt, instruction, expectedSchema);
    }

    public async Task<JsonDocument> ExtractFromContentAsync(
        string documentContent,
        string prompt,
        string instruction,
        JsonDocument? expectedSchema)
    {
        _logger.LogInformation("Extrahiere Daten aus Content ({Length} Zeichen)", documentContent.Length);

        // Wenn Dokument größer als 8000 Zeichen, in Chunks verarbeiten
        // Kleinere Chunks = bessere Extraktion durch LLM
        const int maxChunkSize = 8000;
        if (documentContent.Length > maxChunkSize)
        {
            _logger.LogInformation("Dokument zu groß ({Length} chars), verarbeite in Chunks", documentContent.Length);
            return await ExtractFromLargeContentAsync(documentContent, prompt, instruction, expectedSchema, maxChunkSize);
        }

        // Bei Expected Schema: Nutze semantische Suche um relevante Teile zu finden
        string contextualContent = documentContent;
        if (expectedSchema != null && documentContent.Length > 2000)
        {
            _logger.LogInformation("Nutze semantische Suche für Schema-basierte Extraktion");
            contextualContent = await EnrichContentWithSemanticSearch(documentContent, expectedSchema);
        }

        // Schema-Beschreibung für Prompt
        var schemaDescription = expectedSchema != null 
            ? $"\n\nWICHTIG - Du MUSST EXAKT diese JSON-Struktur verwenden:\n{expectedSchema.RootElement.ToString()}\n\nFülle ALLE Felder aus diesem Schema aus. Wenn ein Wert im Dokument nicht vorhanden ist, verwende null oder einen leeren String. Füge KEINE zusätzlichen Felder hinzu, die nicht im Schema sind." 
            : "";

        var fullPrompt = $@"{prompt}

Dokument-Inhalt:
{contextualContent}
{schemaDescription}

Antworte NUR mit einem validen JSON-Objekt das EXAKT der Schema-Struktur entspricht. Keine zusätzlichen Erklärungen, keine zusätzlichen Felder.";

        try
        {
            var response = await _chatService.ChatWithContextAsync(
                fullPrompt,
                new List<string>(), // keine zusätzlichen RAG chunks
                instruction
            );

            // JSON aus Response extrahieren
            var jsonMatch = System.Text.RegularExpressions.Regex.Match(
                response, 
                @"\{[\s\S]*\}", 
                System.Text.RegularExpressions.RegexOptions.Multiline
            );

            if (!jsonMatch.Success)
            {
                _logger.LogWarning("Keine JSON-Struktur in Response gefunden. Response: {Response}", response);
                // Fallback: Versuche gesamte Response als JSON zu parsen
                return JsonDocument.Parse($"{{\"rawResponse\": \"{response.Replace("\"", "\\\"")}\"}}");
            }

            JsonDocument jsonResult;
            try
            {
                jsonResult = JsonDocument.Parse(jsonMatch.Value);
            }
            catch (JsonException parseEx)
            {
                _logger.LogWarning(parseEx, "JSON parsing failed, trying to fix common issues. JSON: {Json}", jsonMatch.Value);
                
                // Try to fix common JSON issues
                var fixedJson = jsonMatch.Value;
                
                // Count opening and closing braces
                int openBraces = fixedJson.Count(c => c == '{');
                int closeBraces = fixedJson.Count(c => c == '}');
                int openBrackets = fixedJson.Count(c => c == '[');
                int closeBrackets = fixedJson.Count(c => c == ']');
                
                // Add missing closing braces
                while (closeBraces < openBraces)
                {
                    fixedJson += "}";
                    closeBraces++;
                }
                
                // Add missing closing brackets
                while (closeBrackets < openBrackets)
                {
                    fixedJson += "]";
                    closeBrackets++;
                }
                
                try
                {
                    jsonResult = JsonDocument.Parse(fixedJson);
                    _logger.LogInformation("JSON successfully fixed and parsed");
                }
                catch (JsonException fixEx)
                {
                    _logger.LogError(fixEx, "Could not fix JSON. Returning error object");
                    return JsonDocument.Parse($"{{\"error\": \"Invalid JSON from AI\", \"partialResponse\": \"{response.Substring(0, Math.Min(500, response.Length)).Replace("\"", "\\\"")}...\"}}");
                }
            }
            
            _logger.LogInformation("Daten erfolgreich extrahiert");

            return jsonResult;
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Ungültiges JSON in KI-Response");
            return JsonDocument.Parse($"{{\"error\": \"Ungültiges JSON\"}}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Datenextraktion");
            return JsonDocument.Parse($"{{\"error\": \"{ex.Message}\"}}");
        }
    }

    private async Task<JsonDocument> ExtractFromLargeContentAsync(
        string documentContent,
        string prompt,
        string instruction,
        JsonDocument? expectedSchema,
        int chunkSize)
    {
        var chunks = new List<string>();
        
        // Dokument in Chunks aufteilen
        for (int i = 0; i < documentContent.Length; i += chunkSize)
        {
            var length = Math.Min(chunkSize, documentContent.Length - i);
            chunks.Add(documentContent.Substring(i, length));
        }

        _logger.LogInformation("Verarbeite Dokument in {ChunkCount} Chunks", chunks.Count);

        var schemaDescription = expectedSchema != null 
            ? $"\n\nWICHTIG - Du MUSST EXAKT diese JSON-Struktur verwenden:\n{expectedSchema.RootElement.ToString()}\n\nFülle ALLE Felder aus diesem Schema aus. Wenn ein Wert im Dokument nicht vorhanden ist, verwende null oder einen leeren String. Füge KEINE zusätzlichen Felder hinzu, die nicht im Schema sind." 
            : "";

        // Alle Chunks verarbeiten und Ergebnisse sammeln
        var allResults = new List<JsonDocument>();
        
        for (int i = 0; i < chunks.Count; i++)
        {
            var chunkPrompt = $@"{prompt}

WICHTIG: Dies ist Teil {i + 1} von {chunks.Count} eines größeren Dokuments.
Extrahiere ALLE relevanten Informationen aus diesem Teil.

Dokument-Teil ({i + 1}/{chunks.Count}):
{chunks[i]}
{schemaDescription}

Antworte NUR mit einem validen JSON-Objekt das EXAKT der Schema-Struktur entspricht. Keine zusätzlichen Erklärungen, keine zusätzlichen Felder.";

            try
            {
                var response = await _chatService.ChatWithContextAsync(
                    chunkPrompt,
                    new List<string>(),
                    instruction
                );

                var jsonMatch = System.Text.RegularExpressions.Regex.Match(
                    response, 
                    @"\{[\s\S]*\}", 
                    System.Text.RegularExpressions.RegexOptions.Multiline
                );

                if (jsonMatch.Success)
                {
                    try
                    {
                        var chunkResult = JsonDocument.Parse(jsonMatch.Value);
                        allResults.Add(chunkResult);
                        _logger.LogInformation("Chunk {Index}/{Total} erfolgreich verarbeitet", i + 1, chunks.Count);
                    }
                    catch (JsonException jsonEx)
                    {
                        // JSON-Repair: Versuche häufige Fehler zu beheben
                        _logger.LogWarning("JSON-Parse-Fehler in Chunk {Index}, versuche Auto-Repair", i + 1);
                        var repairedJson = RepairCommonJsonErrors(jsonMatch.Value);
                        
                        try
                        {
                            var chunkResult = JsonDocument.Parse(repairedJson);
                            allResults.Add(chunkResult);
                            _logger.LogInformation("Chunk {Index}/{Total} nach JSON-Repair erfolgreich", i + 1, chunks.Count);
                        }
                        catch (JsonException)
                        {
                            _logger.LogWarning(jsonEx, "Chunk {Index} auch nach Repair nicht parsebar, überspringe", i + 1);
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Fehler bei Chunk {Index}, überspringe", i + 1);
            }
        }

        // Ergebnisse mergen
        if (allResults.Count == 0)
        {
            return JsonDocument.Parse("{\"error\": \"Keine Daten aus Chunks extrahiert\"}");
        }

        if (allResults.Count == 1)
        {
            return allResults[0];
        }

        // Merge: Alle extrahierten Daten kombinieren
        _logger.LogInformation("Merge {Count} Chunk-Ergebnisse", allResults.Count);
        var merged = MergeJsonResults(allResults);
        
        return merged;
    }

    private JsonDocument MergeJsonResults(List<JsonDocument> results)
    {
        // Einfaches Merge: Alle Arrays kombinieren, Objekte zusammenführen
        using var stream = new System.IO.MemoryStream();
        using var writer = new Utf8JsonWriter(stream);
        
        writer.WriteStartObject();
        
        var mergedProperties = new Dictionary<string, List<JsonElement>>();

        // Sammle alle Properties über alle Results
        foreach (var result in results)
        {
            var root = result.RootElement;
            
            foreach (var property in root.EnumerateObject())
            {
                if (!mergedProperties.ContainsKey(property.Name))
                {
                    mergedProperties[property.Name] = new List<JsonElement>();
                }
                mergedProperties[property.Name].Add(property.Value);
            }
        }

        // Merge Properties
        foreach (var kvp in mergedProperties)
        {
            writer.WritePropertyName(kvp.Key);
            
            var values = kvp.Value;
            
            // Wenn alle Werte Arrays sind, merge Arrays
            if (values.All(v => v.ValueKind == JsonValueKind.Array))
            {
                writer.WriteStartArray();
                foreach (var value in values)
                {
                    foreach (var item in value.EnumerateArray())
                    {
                        item.WriteTo(writer);
                    }
                }
                writer.WriteEndArray();
            }
            // Wenn alle Strings sind, KOMBINIERE ALLE nicht-leeren Werte
            else if (values.All(v => v.ValueKind == JsonValueKind.String))
            {
                var allNonEmpty = values
                    .Where(v => !string.IsNullOrWhiteSpace(v.GetString()))
                    .Select(v => v.GetString()!)
                    .ToList();
                
                if (allNonEmpty.Any())
                {
                    // Kombiniere mit Leerzeichen (für fortlaufenden Text)
                    // WICHTIG: Strings werden zu EINEM kombinierten String!
                    var combined = string.Join(" ", allNonEmpty);
                    writer.WriteStringValue(combined);
                }
                else
                {
                    writer.WriteStringValue("");
                }
            }
            // Sonst: ersten Wert nehmen
            else
            {
                values[0].WriteTo(writer);
            }
        }
        
        writer.WriteEndObject();
        writer.Flush();
        
        stream.Position = 0;
        return JsonDocument.Parse(stream);
    }

    private string RepairCommonJsonErrors(string json)
    {
        var fixedJson = json;
        
        // Count opening and closing braces
        int openBraces = fixedJson.Count(c => c == '{');
        int closeBraces = fixedJson.Count(c => c == '}');
        int openBrackets = fixedJson.Count(c => c == '[');
        int closeBrackets = fixedJson.Count(c => c == ']');
        
        // Add missing closing braces
        while (closeBraces < openBraces)
        {
            fixedJson += "}";
            closeBraces++;
        }
        
        // Add missing closing brackets
        while (closeBrackets < openBrackets)
        {
            fixedJson += "]";
            closeBrackets++;
        }
        
        return fixedJson;
    }

    /// <summary>
    /// Nutzt semantische Suche um relevante Textpassagen basierend auf Schema-Feldern zu finden
    /// </summary>
    private async Task<string> EnrichContentWithSemanticSearch(string documentContent, JsonDocument expectedSchema)
    {
        try
        {
            // Extrahiere Feldnamen aus Schema
            var fieldNames = ExtractFieldNamesFromSchema(expectedSchema.RootElement);
            
            _logger.LogInformation("Semantische Suche für {FieldCount} Schema-Felder: {Fields}", 
                fieldNames.Count, string.Join(", ", fieldNames));

            // Dokument in Paragraphen aufteilen für bessere Suche
            var paragraphs = documentContent
                .Split(new[] { "\n\n", "\r\n\r\n" }, StringSplitOptions.RemoveEmptyEntries)
                .Where(p => p.Trim().Length > 20)
                .Select(p => p.Trim())
                .ToList();

            if (paragraphs.Count == 0)
            {
                // Fallback: Nach Sätzen splitten
                paragraphs = documentContent
                    .Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries)
                    .Where(s => s.Trim().Length > 20)
                    .Select(s => s.Trim() + ".")
                    .ToList();
            }

            _logger.LogInformation("Dokument in {ParaCount} Abschnitte aufgeteilt", paragraphs.Count);

            // Für jedes Schema-Feld die relevantesten Paragraphen finden
            var relevantSections = new HashSet<string>();
            foreach (var fieldName in fieldNames.Take(10)) // Max 10 Felder für Performance
            {
                var bestMatches = FindBestMatchingParagraphs(fieldName, paragraphs, topK: 2);
                foreach (var match in bestMatches)
                {
                    relevantSections.Add(match);
                }
            }

            if (relevantSections.Count == 0)
            {
                _logger.LogWarning("Keine relevanten Abschnitte gefunden, verwende Original-Content");
                return documentContent;
            }

            // Kombiniere relevante Abschnitte
            var enrichedContent = string.Join("\n\n", relevantSections);
            
            // Wenn zu kurz, füge Original-Anfang hinzu
            if (enrichedContent.Length < 500 && documentContent.Length > 500)
            {
                enrichedContent = documentContent.Substring(0, 500) + "\n\n" + enrichedContent;
            }

            _logger.LogInformation("Semantische Suche: {OriginalLength} → {EnrichedLength} Zeichen, {SectionCount} relevante Abschnitte",
                documentContent.Length, enrichedContent.Length, relevantSections.Count);

            return enrichedContent;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Fehler bei semantischer Suche, verwende Original-Content");
            return documentContent;
        }
    }

    private List<string> ExtractFieldNamesFromSchema(JsonElement schema)
    {
        var fieldNames = new List<string>();
        
        if (schema.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in schema.EnumerateObject())
            {
                // Feldname als Such-Begriff
                fieldNames.Add(property.Name);
                
                // Rekursiv für verschachtelte Objekte
                if (property.Value.ValueKind == JsonValueKind.Object)
                {
                    fieldNames.AddRange(ExtractFieldNamesFromSchema(property.Value));
                }
                else if (property.Value.ValueKind == JsonValueKind.Array && property.Value.GetArrayLength() > 0)
                {
                    var firstElement = property.Value[0];
                    if (firstElement.ValueKind == JsonValueKind.Object)
                    {
                        fieldNames.AddRange(ExtractFieldNamesFromSchema(firstElement));
                    }
                }
            }
        }
        
        return fieldNames.Distinct().ToList();
    }

    private List<string> FindBestMatchingParagraphs(string searchTerm, List<string> paragraphs, int topK = 2)
    {
        // Einfache keyword-basierte Relevanz-Bewertung
        var scored = paragraphs.Select(p => new
        {
            Paragraph = p,
            Score = CalculateRelevanceScore(searchTerm, p)
        })
        .Where(x => x.Score > 0)
        .OrderByDescending(x => x.Score)
        .Take(topK)
        .Select(x => x.Paragraph)
        .ToList();

        return scored;
    }

    private double CalculateRelevanceScore(string searchTerm, string text)
    {
        var score = 0.0;
        var lowerText = text.ToLowerInvariant();
        var lowerTerm = searchTerm.ToLowerInvariant();
        
        // Exakte Übereinstimmung: +10 Punkte
        if (lowerText.Contains(lowerTerm))
        {
            score += 10.0;
        }
        
        // Wort-Teile: +3 Punkte pro Match
        var words = lowerTerm.Split('_', '-', ' ');
        foreach (var word in words.Where(w => w.Length > 2))
        {
            if (lowerText.Contains(word))
            {
                score += 3.0;
            }
        }
        
        // Ähnliche Wörter (Levenshtein für kurze Terme)
        if (lowerTerm.Length <= 15)
        {
            var textWords = lowerText.Split(' ', '\n', '\t', '.', ',', ';', ':', '!', '?');
            foreach (var textWord in textWords.Where(w => w.Length > 2))
            {
                var similarity = CalculateStringSimilarity(lowerTerm, textWord);
                if (similarity > 0.7)
                {
                    score += similarity * 5.0;
                }
            }
        }
        
        return score;
    }

    private double CalculateStringSimilarity(string s1, string s2)
    {
        if (s1 == s2) return 1.0;
        
        int maxLen = Math.Max(s1.Length, s2.Length);
        if (maxLen == 0) return 1.0;
        
        int distance = LevenshteinDistance(s1, s2);
        return 1.0 - ((double)distance / maxLen);
    }

    private int LevenshteinDistance(string s1, string s2)
    {
        int[,] d = new int[s1.Length + 1, s2.Length + 1];
        
        for (int i = 0; i <= s1.Length; i++) d[i, 0] = i;
        for (int j = 0; j <= s2.Length; j++) d[0, j] = j;
        
        for (int j = 1; j <= s2.Length; j++)
        {
            for (int i = 1; i <= s1.Length; i++)
            {
                int cost = (s1[i - 1] == s2[j - 1]) ? 0 : 1;
                d[i, j] = Math.Min(Math.Min(
                    d[i - 1, j] + 1,      // deletion
                    d[i, j - 1] + 1),     // insertion
                    d[i - 1, j - 1] + cost); // substitution
            }
        }
        
        return d[s1.Length, s2.Length];
    }
}
