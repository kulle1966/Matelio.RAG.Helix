using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using System.Net;
using System.Text.Json;
using Matelio.RAG.Api.Services;
using Matelio.RAG.Api.Services.Models;

namespace Matelio.RAG.Api.Functions;

public class DocumentAnalysisFunctions
{
    private readonly DocumentProcessingService _documentService;
    private readonly DocumentClassificationService _classificationService;
    private readonly DocumentExtractionService _extractionService;
    private readonly PromptOptimizationService _optimizationService;
    private readonly DocumentAnalysisRepository _analysisRepository;
    private readonly DocumentClassRepository _classRepository;
    private readonly ILogger<DocumentAnalysisFunctions> _logger;

    public DocumentAnalysisFunctions(
        DocumentProcessingService documentService,
        DocumentClassificationService classificationService,
        DocumentExtractionService extractionService,
        PromptOptimizationService optimizationService,
        DocumentAnalysisRepository analysisRepository,
        DocumentClassRepository classRepository,
        ILogger<DocumentAnalysisFunctions> logger)
    {
        _logger = logger;
        _logger.LogInformation("DocumentAnalysisFunctions constructor called");
        
        try {
            _documentService = documentService ?? throw new ArgumentNullException(nameof(documentService));
            _logger.LogInformation("DocumentProcessingService injected OK");
            
            _classificationService = classificationService ?? throw new ArgumentNullException(nameof(classificationService));
            _logger.LogInformation("DocumentClassificationService injected OK");
            
            _extractionService = extractionService ?? throw new ArgumentNullException(nameof(extractionService));
            _logger.LogInformation("DocumentExtractionService injected OK");
            
            _optimizationService = optimizationService ?? throw new ArgumentNullException(nameof(optimizationService));
            _logger.LogInformation("PromptOptimizationService injected OK");
            
            _analysisRepository = analysisRepository ?? throw new ArgumentNullException(nameof(analysisRepository));
            _logger.LogInformation("DocumentAnalysisRepository injected OK");
            
            _classRepository = classRepository ?? throw new ArgumentNullException(nameof(classRepository));
            _logger.LogInformation("DocumentClassRepository injected OK");
            
            _logger.LogInformation("All services injected successfully!");
        } catch (Exception ex) {
            _logger.LogError(ex, "Error in DocumentAnalysisFunctions constructor");
            throw;
        }
    }

    [Function("UploadAndAnalyze")]
    public async Task<HttpResponseData> UploadAndAnalyzeAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "analysis/upload")] HttpRequestData req)
    {
        _logger.LogInformation("========== UploadAndAnalyze ENTRY POINT ==========");
        _logger.LogInformation("Request URL: {Url}", req.Url);
        _logger.LogInformation("Request Method: {Method}", req.Method);
        
        // Log ALL headers
        foreach (var header in req.Headers)
        {
            _logger.LogInformation("Header: {Key} = {Value}", header.Key, string.Join(", ", header.Value));
        }
        
        _logger.LogInformation("Upload and Analyze gestartet");

        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantIdValues) 
            ? tenantIdValues.FirstOrDefault() ?? "default"
            : "default";

        try
        {
            string fileName;
            MemoryStream memoryStream;

            // Check Content-Type to determine upload method
            var contentType = req.Headers.TryGetValues("Content-Type", out var contentTypeValues) 
                ? contentTypeValues.FirstOrDefault() 
                : "";

            if (contentType.Contains("multipart/form-data"))
            {
                // Multipart upload (for larger files)
                _logger.LogInformation("Processing multipart/form-data upload");
                
                try
                {
                    var boundary = contentType.Split("boundary=")[1].Trim();
                    var (parsedFileName, parsedStream) = await ParseMultipartFormData(req.Body, boundary);
                    
                    if (parsedStream == null || parsedStream.Length == 0)
                    {
                        _logger.LogWarning("Keine Datei in multipart upload gefunden");
                        var errorResponse = req.CreateResponse(HttpStatusCode.BadRequest);
                        errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
                        await errorResponse.WriteStringAsync("Keine Datei im Upload gefunden");
                        return errorResponse;
                    }

                    fileName = parsedFileName;
                    memoryStream = parsedStream;
                    
                    _logger.LogInformation("Multipart file: {FileName}, Size: {Size} bytes", fileName, memoryStream.Length);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Fehler beim Parsing von multipart upload");
                    var errorResponse = req.CreateResponse(HttpStatusCode.BadRequest);
                    errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
                    await errorResponse.WriteStringAsync($"Fehler beim Upload: {ex.Message}");
                    return errorResponse;
                }
            }
            else
            {
                // Binary upload (original method, for smaller files)
                _logger.LogInformation("Processing binary upload");
                
                fileName = req.Headers.TryGetValues("X-File-Name", out var fileNameValues) 
                    ? fileNameValues.FirstOrDefault() 
                    : null;
                
                if (string.IsNullOrEmpty(fileName))
                {
                    _logger.LogWarning("X-File-Name Header fehlt bei binary upload");
                    var errorResponse = req.CreateResponse(HttpStatusCode.BadRequest);
                    errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
                    await errorResponse.WriteStringAsync("X-File-Name Header fehlt");
                    return errorResponse;
                }
                
                // Decode filename to handle URL-encoded special characters (umlauts, etc.)
                fileName = Uri.UnescapeDataString(fileName);
                _logger.LogInformation("Decoded filename: {FileName}", fileName);

                memoryStream = new MemoryStream();
                await req.Body.CopyToAsync(memoryStream);
                memoryStream.Position = 0;
                
                _logger.LogInformation("Binary file: {FileName}, Size: {Size} bytes", fileName, memoryStream.Length);
            }
            
            if (memoryStream.Length == 0)
            {
                _logger.LogWarning("Datei ist leer");
                var errorResponse = req.CreateResponse(HttpStatusCode.BadRequest);
                errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
                await errorResponse.WriteStringAsync("Datei ist leer");
                return errorResponse;
            }
            
            var documentId = Guid.NewGuid().ToString();

            // 3. Text extrahieren basierend auf Dateityp
            string documentContent;
            if (fileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            {
                documentContent = await _documentService.ExtractTextFromPdfAsync(memoryStream);
            }
            else
            {
                using var reader = new StreamReader(memoryStream);
                documentContent = await reader.ReadToEndAsync();
            }

            if (string.IsNullOrWhiteSpace(documentContent))
            {
                _logger.LogWarning("Konnte keinen Text extrahieren. Möglicherweise gescannte PDF ohne OCR. Datei: {FileName}", fileName);
                var errorResponse = req.CreateResponse(HttpStatusCode.BadRequest);
                errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
                errorResponse.Headers.Add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
                errorResponse.Headers.Add("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Tenant-Id, X-File-Name");
                
                await errorResponse.WriteAsJsonAsync(new 
                { 
                    error = "Konnte keinen Text aus dem Dokument extrahieren",
                    details = "Die PDF enthält möglicherweise nur Bilder (gescannte Seiten ohne OCR). Bitte verwenden Sie eine PDF mit selektierbarem Text oder laden Sie eine TXT-Datei zum Testen.",
                    fileName = fileName,
                    suggestion = "Erstellen Sie eine Test-TXT-Datei mit einigen Beispieldaten oder verwenden Sie eine PDF mit Text-Layer."
                });
                return errorResponse;
            }

            // 4. Dokument in Search Index speichern
            var searchService = req.FunctionContext.InstanceServices.GetService(typeof(AzureSearchService)) as AzureSearchService;
            await searchService!.IndexDocumentAsync(documentId, fileName, documentContent, tenantId);

            _logger.LogInformation("Dokument indexiert, warte auf Verfügbarkeit in Azure Search...");

            // Warten bis Dokument im Index verfügbar ist (mit Retry)
            bool documentAvailable = false;
            for (int i = 0; i < 10; i++)
            {
                await Task.Delay(1000); // 1 Sekunde warten
                
                try
                {
                    var testResults = await searchService.SearchAsync($"id:{documentId}", top: 1, tenantId: tenantId);
                    if (testResults.Any())
                    {
                        documentAvailable = true;
                        _logger.LogInformation("Dokument nach {Seconds}s im Index verfügbar", i + 1);
                        break;
                    }
                }
                catch
                {
                    // Ignorieren und weiter versuchen
                }
            }

            if (!documentAvailable)
            {
                _logger.LogWarning("Dokument nach 10s noch nicht verfügbar, versuche trotzdem fortzufahren");
            }

            // 3. Dokument klassifizieren
            var classification = await _classificationService.ClassifyDocumentAsync(documentContent, tenantId);

            // 4. Template für diese Klasse holen oder Standard verwenden
            var template = await _classRepository.GetByClassNameAsync(tenantId, classification.ClassName);
            
            var initialPrompt = template?.OptimizedPrompt ?? "Extrahiere alle wichtigen Informationen aus diesem Dokument.";
            var initialInstruction = template?.OptimizedInstruction ?? "Du bist ein Experte für Dokumentanalyse. Extrahiere strukturierte Daten.";
            var expectedSchema = template?.ExpectedSchema;

            // 4b. Optional: Schema aus Request-Header übernehmen (überschreibt Template-Schema)
            if (req.Headers.TryGetValues("X-Expected-Schema", out var schemaHeaderValues))
            {
                var schemaJson = schemaHeaderValues.FirstOrDefault();
                if (!string.IsNullOrEmpty(schemaJson))
                {
                    try
                    {
                        var decodedSchema = Uri.UnescapeDataString(schemaJson);
                        expectedSchema = JsonDocument.Parse(decodedSchema);
                        _logger.LogInformation("Custom Schema aus Header übernommen");
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Fehler beim Parsen des Custom Schema Headers");
                    }
                }
            }

            // 5. Initial-Extraktion (direkt mit Content, nicht aus Index)
            _logger.LogInformation("Führe initiale Extraktion durch mit {PromptLength} Zeichen Prompt", initialPrompt.Length);
            var initialResult = await _extractionService.ExtractFromContentAsync(
                documentContent,
                initialPrompt,
                initialInstruction,
                expectedSchema
            );

            // 6. Analyse-Session anlegen
            var analysis = new DocumentAnalysis
            {
                DocumentId = documentId,
                TenantId = tenantId,
                FileName = fileName,
                DocumentClass = classification.ClassName,
                DocumentContent = documentContent, // Content speichern für Re-Extraktion
                OptimizedPrompt = initialPrompt,
                OptimizedInstruction = initialInstruction,
                ExpectedSchema = expectedSchema,
                Iterations = new List<IterationStep>
                {
                    new IterationStep
                    {
                        Version = 1,
                        Prompt = initialPrompt,
                        Instruction = initialInstruction,
                        Result = initialResult,
                        Accuracy = 0.0
                    }
                }
            };

            await _analysisRepository.SaveAsync(analysis);

            var response = req.CreateResponse(HttpStatusCode.OK);
            response.Headers.Add("Access-Control-Allow-Origin", "*");
            response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            response.Headers.Add("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Tenant-Id, X-File-Name");
            
            await response.WriteAsJsonAsync(new
            {
                analysisId = analysis.Id,
                documentId = documentId,
                fileName = fileName,
                documentClass = classification.ClassName,
                classification = new
                {
                    confidence = classification.Confidence,
                    reasoning = classification.Reasoning,
                    isNewClass = classification.IsNewClass
                },
                initialResult = JsonSerializer.Deserialize<object>(initialResult.RootElement.GetRawText()),
                expectedSchema = expectedSchema != null ? JsonSerializer.Deserialize<object>(expectedSchema.RootElement.GetRawText()) : null,
                currentIteration = 1
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Upload and Analyze");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            errorResponse.Headers.Add("Access-Control-Allow-Origin", "*");
            errorResponse.Headers.Add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            errorResponse.Headers.Add("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Tenant-Id, X-File-Name");
            
            await errorResponse.WriteAsJsonAsync(new { 
                error = ex.Message,
                stackTrace = ex.StackTrace
            });
            return errorResponse;
        }
    }

    [Function("ImproveExtraction")]
    public async Task<HttpResponseData> ImproveExtractionAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "put", Route = "analysis/{analysisId}/improve")] HttpRequestData req,
        string analysisId)
    {
        _logger.LogInformation("Improve Extraction für Analysis: {AnalysisId}", analysisId);

        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantIdValues) 
            ? tenantIdValues.FirstOrDefault() ?? "default"
            : "default";

        try
        {
            // 1. User-Korrekturen einlesen
            var userCorrectionsJson = await req.ReadAsStringAsync();
            var userCorrections = JsonDocument.Parse(userCorrectionsJson ?? "{}");

            // Check for custom expectedSchema in payload
            JsonDocument? customSchema = null;
            if (userCorrections.RootElement.TryGetProperty("__expectedSchema", out var schemaProperty))
            {
                customSchema = JsonDocument.Parse(schemaProperty.GetRawText());
                _logger.LogInformation("Custom schema provided in request");
            }

            // Check for custom prompt and instruction
            string? customPrompt = null;
            string? customInstruction = null;
            if (userCorrections.RootElement.TryGetProperty("__customPrompt", out var promptProperty))
            {
                customPrompt = promptProperty.GetString();
                _logger.LogInformation("Custom prompt provided in request");
            }
            if (userCorrections.RootElement.TryGetProperty("__customInstruction", out var instructionProperty))
            {
                customInstruction = instructionProperty.GetString();
                _logger.LogInformation("Custom instruction provided in request");
            }

            // 2. Analyse laden
            var analysis = await _analysisRepository.GetAsync(analysisId, tenantId);
            if (analysis == null)
            {
                var notFoundResponse = req.CreateResponse(HttpStatusCode.NotFound);
                await notFoundResponse.WriteStringAsync($"Analysis {analysisId} nicht gefunden");
                return notFoundResponse;
            }

            var lastIteration = analysis.Iterations.Last();

            // 3. Prompt optimieren (nur wenn nicht custom angegeben)
            string promptToUse, instructionToUse;
            string reasoning;
            
            if (customPrompt != null && customInstruction != null)
            {
                // Verwende custom Prompt/Instruction direkt
                promptToUse = customPrompt;
                instructionToUse = customInstruction;
                reasoning = "Custom prompt and instruction provided by user";
                _logger.LogInformation("Using custom prompt and instruction");
            }
            else
            {
                // Optimiere Prompt mit KI
                var (optimizedPrompt, optimizedInstruction, optimizationReasoning) = await _optimizationService.OptimizePromptAsync(
                    lastIteration.Prompt,
                    lastIteration.Instruction,
                    lastIteration.Result!,
                    userCorrections
                );
                promptToUse = optimizedPrompt;
                instructionToUse = optimizedInstruction;
                reasoning = optimizationReasoning;
            }

            // 4. Re-Extraktion mit Prompt (direkt mit Content)
            // Verwende customSchema falls vorhanden, sonst analysis.ExpectedSchema
            var schemaToUse = customSchema ?? analysis.ExpectedSchema;
            
            _logger.LogInformation("Re-Extraktion für Analyse {AnalysisId}, Schema: {HasSchema}, Custom: {IsCustom}", 
                analysisId, schemaToUse != null, customPrompt != null);
            
            var newResult = await _extractionService.ExtractFromContentAsync(
                analysis.DocumentContent,
                promptToUse,
                instructionToUse,
                schemaToUse
            );

            // Update ExpectedSchema if custom schema was provided
            if (customSchema != null)
            {
                analysis.ExpectedSchema = customSchema;
            }

            // 5. Neue Iteration speichern
            analysis.Iterations.Add(new IterationStep
            {
                Version = analysis.Iterations.Count + 1,
                Prompt = promptToUse,
                Instruction = instructionToUse,
                Result = newResult,
                UserCorrectionsFromPrevious = userCorrections,
                Accuracy = 0.0 // Könnte berechnet werden
            });

            analysis.OptimizedPrompt = promptToUse;
            analysis.OptimizedInstruction = instructionToUse;
            analysis.LastOptimizedAt = DateTime.UtcNow;

            await _analysisRepository.SaveAsync(analysis);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                iteration = analysis.Iterations.Count,
                optimizedPrompt = promptToUse,
                optimizedInstruction = instructionToUse,
                reasoning,
                newResult = JsonSerializer.Deserialize<object>(newResult.RootElement.GetRawText()),
                previousResult = JsonSerializer.Deserialize<object>(lastIteration.Result!.RootElement.GetRawText())
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Improve Extraction");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteAsJsonAsync(new { error = ex.Message });
            return errorResponse;
        }
    }

    [Function("FinalizeAnalysis")]
    public async Task<HttpResponseData> FinalizeAnalysisAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "analysis/{analysisId}/finalize")] HttpRequestData req,
        string analysisId)
    {
        _logger.LogInformation("Finalize Analysis: {AnalysisId}", analysisId);

        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantIdValues) 
            ? tenantIdValues.FirstOrDefault() ?? "default"
            : "default";

        try
        {
            var analysis = await _analysisRepository.GetAsync(analysisId, tenantId);
            if (analysis == null)
            {
                var notFoundResponse = req.CreateResponse(HttpStatusCode.NotFound);
                await notFoundResponse.WriteStringAsync($"Analysis {analysisId} nicht gefunden");
                return notFoundResponse;
            }

            var lastIteration = analysis.Iterations.Last();

            // 1. Finales Ergebnis setzen
            analysis.FinalResult = lastIteration.Result;

            // 2. Template aktualisieren
            var template = await _classRepository.GetByClassNameAsync(tenantId, analysis.DocumentClass);

            if (template == null)
            {
                // Neue Klasse erstellen
                template = new DocumentClass
                {
                    TenantId = tenantId,
                    ClassName = analysis.DocumentClass,
                    Description = $"Automatisch erstellt aus {analysis.FileName}",
                    ExpectedSchema = analysis.ExpectedSchema,
                    OptimizedPrompt = analysis.OptimizedPrompt,
                    OptimizedInstruction = analysis.OptimizedInstruction,
                    ClassificationKeywords = new List<string>(),
                    SuccessfulExtractions = 1,
                    AverageAccuracy = 1.0
                };
            }
            else
            {
                // Bestehende Klasse verbessern
                template.OptimizedPrompt = analysis.OptimizedPrompt;
                template.OptimizedInstruction = analysis.OptimizedInstruction;
                template.SuccessfulExtractions++;
                template.LastUpdatedAt = DateTime.UtcNow;
            }

            await _classRepository.SaveAsync(template);
            await _analysisRepository.SaveAsync(analysis);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                message = "Analysis finalized und Template aktualisiert",
                templateClassName = template.ClassName,
                totalIterations = analysis.Iterations.Count,
                finalResult = JsonSerializer.Deserialize<object>(analysis.FinalResult!.RootElement.GetRawText())
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler bei Finalize Analysis");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteAsJsonAsync(new { error = ex.Message });
            return errorResponse;
        }
    }

    [Function("GetDocumentClasses")]
    public async Task<HttpResponseData> GetDocumentClassesAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "analysis/classes")] HttpRequestData req)
    {
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantIdValues) 
            ? tenantIdValues.FirstOrDefault() ?? "default"
            : "default";

        try
        {
            var classes = await _classRepository.GetAllClassesAsync(tenantId);

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(classes.Select(c => new
            {
                id = c.Id,
                className = c.ClassName,
                description = c.Description,
                successfulExtractions = c.SuccessfulExtractions,
                averageAccuracy = c.AverageAccuracy,
                keywords = c.ClassificationKeywords,
                lastUpdated = c.LastUpdatedAt
            }));

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler beim Laden der Dokumentklassen");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteAsJsonAsync(new { error = ex.Message });
            return errorResponse;
        }
    }

    [Function("GetAnalysis")]
    public async Task<HttpResponseData> GetAnalysisAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "analysis/{analysisId}")] HttpRequestData req,
        string analysisId)
    {
        var tenantId = req.Headers.TryGetValues("X-Tenant-Id", out var tenantValues) 
            ? tenantValues.FirstOrDefault() ?? "default"
            : "default";

        try
        {
            var analysis = await _analysisRepository.GetAsync(analysisId, tenantId);
            
            if (analysis == null)
            {
                var notFoundResponse = req.CreateResponse(HttpStatusCode.NotFound);
                return notFoundResponse;
            }

            var response = req.CreateResponse(HttpStatusCode.OK);
            await response.WriteAsJsonAsync(new
            {
                id = analysis.Id,
                documentId = analysis.DocumentId,
                fileName = analysis.FileName,
                documentClass = analysis.DocumentClass,
                currentIteration = analysis.Iterations.Count,
                iterations = analysis.Iterations.Select(i => new
                {
                    version = i.Version,
                    timestamp = i.Timestamp,
                    prompt = i.Prompt,
                    instruction = i.Instruction,
                    result = JsonSerializer.Deserialize<object>(i.Result!.RootElement.GetRawText()),
                    accuracy = i.Accuracy
                }),
                finalResult = analysis.FinalResult != null 
                    ? JsonSerializer.Deserialize<object>(analysis.FinalResult.RootElement.GetRawText()) 
                    : null
            });

            return response;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fehler beim Laden der Analysis");
            var errorResponse = req.CreateResponse(HttpStatusCode.InternalServerError);
            await errorResponse.WriteAsJsonAsync(new { error = ex.Message });
            return errorResponse;
        }
    }

    // Helper method to parse multipart/form-data
    private async Task<(string fileName, MemoryStream stream)> ParseMultipartFormData(Stream body, string boundary)
    {
        var reader = new StreamReader(body);
        var content = await reader.ReadToEndAsync();
        
        // Find the file boundary
        var boundaryMarker = "--" + boundary;
        var parts = content.Split(new[] { boundaryMarker }, StringSplitOptions.RemoveEmptyEntries);
        
        foreach (var part in parts)
        {
            if (part.Contains("Content-Disposition: form-data"))
            {
                // Extract filename from Content-Disposition header
                var lines = part.Split(new[] { "\r\n", "\n" }, StringSplitOptions.None);
                string fileName = null;
                int contentStartIndex = -1;
                
                for (int i = 0; i < lines.Length; i++)
                {
                    if (lines[i].Contains("Content-Disposition"))
                    {
                        // Extract filename from: filename="example.pdf"
                        var match = System.Text.RegularExpressions.Regex.Match(lines[i], @"filename=\""(.+?)\""");
                        if (match.Success)
                        {
                            fileName = match.Groups[1].Value;
                        }
                    }
                    else if (string.IsNullOrWhiteSpace(lines[i]) && i > 0)
                    {
                        // Empty line marks start of content
                        contentStartIndex = i + 1;
                        break;
                    }
                }
                
                if (!string.IsNullOrEmpty(fileName) && contentStartIndex >= 0)
                {
                    // Extract file content (everything after empty line, excluding trailing boundary)
                    var fileContent = string.Join("\n", lines.Skip(contentStartIndex));
                    
                    // Remove trailing boundary and whitespace
                    fileContent = fileContent.TrimEnd('-', '\r', '\n', ' ');
                    
                    var bytes = System.Text.Encoding.UTF8.GetBytes(fileContent);
                    var stream = new MemoryStream(bytes);
                    stream.Position = 0;
                    
                    return (fileName, stream);
                }
            }
        }
        
        return (null, null);
    }
}

