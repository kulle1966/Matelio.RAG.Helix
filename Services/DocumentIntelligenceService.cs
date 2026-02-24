using Azure;
using Azure.AI.FormRecognizer.DocumentAnalysis;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Text;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Service for extracting text from PDF files using Azure Document Intelligence
/// </summary>
public class DocumentIntelligenceService
{
    private readonly DocumentAnalysisClient _client;
    private readonly ILogger<DocumentIntelligenceService> _logger;
    private readonly bool _isConfigured;

    public DocumentIntelligenceService(
        IConfiguration configuration,
        ILogger<DocumentIntelligenceService> logger)
    {
        _logger = logger;

        var endpoint = configuration["DocumentIntelligence:Endpoint"];
        var apiKey = configuration["DocumentIntelligence:ApiKey"];

        if (string.IsNullOrEmpty(endpoint) || string.IsNullOrEmpty(apiKey) ||
            endpoint.Contains("YOUR_") || apiKey.Contains("YOUR_"))
        {
            _logger.LogWarning("Document Intelligence not configured - will skip this extraction method");
            _isConfigured = false;
            _client = null!;
        }
        else
        {
            _client = new DocumentAnalysisClient(
                new Uri(endpoint),
                new AzureKeyCredential(apiKey));
            _isConfigured = true;
            _logger.LogInformation("Document Intelligence Service initialized with endpoint: {Endpoint}", endpoint);
        }
    }

    public bool IsConfigured => _isConfigured;

    /// <summary>
    /// Extract text from PDF using Azure Document Intelligence (Read model)
    /// This is the best method for PDFs with complex layouts, tables, and images
    /// </summary>
    public async Task<string> ExtractTextFromPdfAsync(Stream pdfStream)
    {
        if (!_isConfigured)
        {
            throw new InvalidOperationException(
                "Document Intelligence is not configured. " +
                "Please set DocumentIntelligence:Endpoint and DocumentIntelligence:ApiKey in local.settings.json");
        }

        try
        {
            _logger.LogInformation("Starting Document Intelligence PDF extraction");

            // Reset stream position
            if (pdfStream.CanSeek)
            {
                pdfStream.Position = 0;
            }

            // Use the prebuilt Read model (best for general document OCR)
            var operation = await _client.AnalyzeDocumentAsync(
                WaitUntil.Completed,
                "prebuilt-read",
                pdfStream);

            var result = operation.Value;

            var text = new StringBuilder();

            // Extract text in reading order
            foreach (var page in result.Pages)
            {
                _logger.LogInformation("Processing page {PageNumber} of {PageCount}", 
                    page.PageNumber, result.Pages.Count);

                // Add page separator
                if (text.Length > 0)
                {
                    text.AppendLine("\n--- Page " + page.PageNumber + " ---\n");
                }

                // Get all lines in reading order
                foreach (var line in page.Lines)
                {
                    text.AppendLine(line.Content);
                }
            }

            var extractedText = text.ToString();
            _logger.LogInformation(
                "Document Intelligence extraction completed: {PageCount} pages, {TextLength} characters",
                result.Pages.Count, extractedText.Length);

            return extractedText;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Document Intelligence extraction failed");
            throw new InvalidOperationException(
                "Failed to extract text using Azure Document Intelligence. " +
                "Error: " + ex.Message, ex);
        }
    }

    /// <summary>
    /// Extract structured content from PDF including tables
    /// </summary>
    public async Task<(string text, List<TableInfo> tables)> ExtractStructuredContentAsync(Stream pdfStream)
    {
        if (!_isConfigured)
        {
            throw new InvalidOperationException(
                "Document Intelligence is not configured. " +
                "Please set DocumentIntelligence:Endpoint and DocumentIntelligence:ApiKey in local.settings.json");
        }

        try
        {
            _logger.LogInformation("Starting Document Intelligence structured extraction");

            if (pdfStream.CanSeek)
            {
                pdfStream.Position = 0;
            }

            var operation = await _client.AnalyzeDocumentAsync(
                WaitUntil.Completed,
                "prebuilt-layout",  // Layout model includes tables
                pdfStream);

            var result = operation.Value;

            var text = new StringBuilder();
            var tables = new List<TableInfo>();

            // Extract text
            foreach (var page in result.Pages)
            {
                if (text.Length > 0)
                {
                    text.AppendLine("\n--- Page " + page.PageNumber + " ---\n");
                }

                foreach (var line in page.Lines)
                {
                    text.AppendLine(line.Content);
                }
            }

            // Extract tables
            foreach (var table in result.Tables)
            {
                var tableInfo = new TableInfo
                {
                    RowCount = table.RowCount,
                    ColumnCount = table.ColumnCount,
                    Cells = new List<TableCell>()
                };

                foreach (var cell in table.Cells)
                {
                    tableInfo.Cells.Add(new TableCell
                    {
                        RowIndex = cell.RowIndex,
                        ColumnIndex = cell.ColumnIndex,
                        Content = cell.Content
                    });
                }

                tables.Add(tableInfo);
            }

            _logger.LogInformation(
                "Structured extraction completed: {PageCount} pages, {TableCount} tables",
                result.Pages.Count, tables.Count);

            return (text.ToString(), tables);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Document Intelligence structured extraction failed");
            throw new InvalidOperationException(
                "Failed to extract structured content using Azure Document Intelligence. " +
                "Error: " + ex.Message, ex);
        }
    }
}

/// <summary>
/// Information about an extracted table
/// </summary>
public class TableInfo
{
    public int RowCount { get; set; }
    public int ColumnCount { get; set; }
    public List<TableCell> Cells { get; set; } = new();
}

/// <summary>
/// A cell in an extracted table
/// </summary>
public class TableCell
{
    public int RowIndex { get; set; }
    public int ColumnIndex { get; set; }
    public string Content { get; set; } = string.Empty;
}
