using UglyToad.PdfPig;
using Microsoft.Extensions.Logging;
using System.Text;
using iText.Kernel.Pdf;
using iText.Kernel.Pdf.Canvas.Parser;
using iText.Kernel.Pdf.Canvas.Parser.Listener;

namespace Matelio.RAG.Api.Services;

/// <summary>
/// Service for processing and extracting text from documents
/// </summary>
public class DocumentProcessingService
{
    private readonly ILogger<DocumentProcessingService> _logger;
    private readonly DocumentIntelligenceService _documentIntelligence;

    public DocumentProcessingService(
        ILogger<DocumentProcessingService> logger,
        DocumentIntelligenceService documentIntelligence)
    {
        _logger = logger;
        _documentIntelligence = documentIntelligence;
    }

    /// <summary>
    /// Extract text from a PDF file with fallback strategies
    /// Priority: 1) Document Intelligence → 2) PdfPig → 3) iText7
    /// </summary>
    public async Task<string> ExtractTextFromPdfAsync(Stream pdfStream)
    {
        // Copy stream to buffer ONCE so we can create multiple streams from it
        // (Azure SDK disposes streams internally, so we need fresh streams for each attempt)
        byte[] pdfBytes;
        using (var memStream = new MemoryStream())
        {
            await pdfStream.CopyToAsync(memStream);
            pdfBytes = memStream.ToArray();
        }
        
        _logger.LogInformation("PDF loaded into memory: {Size} bytes", pdfBytes.Length);

        // Try Document Intelligence first (best quality, handles OCR)
        if (_documentIntelligence.IsConfigured)
        {
            try
            {
                _logger.LogInformation("Trying Document Intelligence extraction (priority 1)");
                using (var stream = new MemoryStream(pdfBytes))
                {
                    return await _documentIntelligence.ExtractTextFromPdfAsync(stream);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Document Intelligence extraction failed, trying PdfPig fallback");
            }
        }
        else
        {
            _logger.LogInformation("Document Intelligence not configured, using PdfPig");
        }

        // Try PdfPig second (fast, good for most PDFs)
        try
        {
            _logger.LogInformation("Trying PdfPig extraction (priority 2)");
            using (var stream = new MemoryStream(pdfBytes))
            {
                return await ExtractWithPdfPigAsync(stream);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "PdfPig extraction failed, trying iText7 fallback");
            
            // Fallback to iText7 (more robust for corrupted PDFs)
            try
            {
                _logger.LogInformation("Trying iText7 extraction (priority 3)");
                using (var stream = new MemoryStream(pdfBytes))
                {
                    return await ExtractWithiText7Async(stream);
                }
            }
            catch (Exception iTextEx)
            {
                _logger.LogError(iTextEx, "All PDF extraction methods failed");
                throw new InvalidOperationException(
                    "Failed to extract text from PDF using all available methods. " +
                    "The file may be severely corrupted, password-protected, or contain only images. " +
                    "Try converting to .txt or .md file instead.", 
                    iTextEx);
            }
        }
    }

    /// <summary>
    /// Extract text using PdfPig (fast, good for standard PDFs)
    /// </summary>
    private async Task<string> ExtractWithPdfPigAsync(Stream pdfStream)
    {
        return await Task.Run(() =>
        {
            var text = new StringBuilder();

            // Ensure stream is at the beginning
            if (pdfStream.CanSeek)
            {
                pdfStream.Position = 0;
            }

            using (var document = UglyToad.PdfPig.PdfDocument.Open(pdfStream))
            {
                _logger.LogInformation("PdfPig: PDF has {PageCount} pages", document.NumberOfPages);
                
                foreach (var page in document.GetPages())
                {
                    _logger.LogInformation("PdfPig: Processing page {PageNumber}", page.Number);
                    
                    // Try to get text using Letters collection (more reliable)
                    var letters = page.Letters;
                    if (letters.Any())
                    {
                        var words = page.GetWords();
                        foreach (var word in words)
                        {
                            text.Append(word.Text);
                            text.Append(" ");
                        }
                        text.AppendLine();
                    }
                    else
                    {
                        // Fallback to page.Text
                        var pageText = page.Text;
                        if (!string.IsNullOrWhiteSpace(pageText))
                        {
                            text.AppendLine(pageText);
                        }
                    }
                }
            }

            var result = text.ToString();
            _logger.LogInformation("PdfPig: Extracted {CharCount} characters", result.Length);
            return result;
        });
    }

    /// <summary>
    /// Extract text using iText7 (robust, handles corrupted PDFs better)
    /// Tries multiple extraction strategies to handle different PDF encodings
    /// </summary>
    private async Task<string> ExtractWithiText7Async(Stream pdfStream)
    {
        return await Task.Run(() =>
        {
            var text = new StringBuilder();

            // Ensure stream is at the beginning
            if (pdfStream.CanSeek)
            {
                pdfStream.Position = 0;
            }

            using (var pdfReader = new PdfReader(pdfStream))
            using (var pdfDocument = new iText.Kernel.Pdf.PdfDocument(pdfReader))
            {
                _logger.LogInformation("iText7: PDF has {PageCount} pages", pdfDocument.GetNumberOfPages());
                
                for (int i = 1; i <= pdfDocument.GetNumberOfPages(); i++)
                {
                    try
                    {
                        var page = pdfDocument.GetPage(i);
                        string pageText = null;
                        
                        // Try LocationTextExtractionStrategy first (better for complex layouts)
                        try
                        {
                            var locationStrategy = new LocationTextExtractionStrategy();
                            pageText = PdfTextExtractor.GetTextFromPage(page, locationStrategy);
                            if (!string.IsNullOrWhiteSpace(pageText))
                            {
                                _logger.LogInformation("iText7: Page {PageNumber} extracted {CharCount} chars with LocationStrategy", i, pageText.Length);
                            }
                        }
                        catch (Exception ex)
                        {
                            _logger.LogWarning(ex, "iText7: LocationStrategy failed for page {PageNumber}, trying Simple", i);
                        }
                        
                        // Fallback to SimpleTextExtractionStrategy if location strategy failed
                        if (string.IsNullOrWhiteSpace(pageText))
                        {
                            var simpleStrategy = new SimpleTextExtractionStrategy();
                            pageText = PdfTextExtractor.GetTextFromPage(page, simpleStrategy);
                            if (!string.IsNullOrWhiteSpace(pageText))
                            {
                                _logger.LogInformation("iText7: Page {PageNumber} extracted {CharCount} chars with SimpleStrategy", i, pageText.Length);
                            }
                        }
                        
                        // Try raw content stream as last resort
                        if (string.IsNullOrWhiteSpace(pageText))
                        {
                            try
                            {
                                var contentBytes = page.GetContentBytes();
                                if (contentBytes != null && contentBytes.Length > 0)
                                {
                                    // Check if content contains text operators
                                    var contentStr = System.Text.Encoding.UTF8.GetString(contentBytes);
                                    if (contentStr.Contains("Tj") || contentStr.Contains("TJ") || contentStr.Contains("Td"))
                                    {
                                        _logger.LogWarning("iText7: Page {PageNumber} has text operators but extraction failed - possible encoding issue", i);
                                        pageText = $"[Page {i}: Text present but extraction failed - possible encoding or font substitution issue]";
                                    }
                                }
                            }
                            catch (Exception ex)
                            {
                                _logger.LogWarning(ex, "iText7: Failed to check content stream for page {PageNumber}", i);
                            }
                        }
                        
                        if (!string.IsNullOrWhiteSpace(pageText))
                        {
                            text.AppendLine(pageText);
                        }
                        else
                        {
                            _logger.LogWarning("iText7: Page {PageNumber} has no extractable text content", i);
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "iText7: Failed to extract page {PageNumber}, skipping", i);
                        // Continue with next page instead of failing completely
                    }
                }
            }

            var result = text.ToString();
            _logger.LogInformation("iText7: Extracted {CharCount} characters total", result.Length);
            
            if (string.IsNullOrWhiteSpace(result))
            {
                throw new InvalidOperationException("No text could be extracted from any page in the PDF. The file may contain only images, use non-standard fonts, or have text rendered as vector graphics.");
            }
            
            return result;
        });
    }

    /// <summary>
    /// Extract text from a plain text file
    /// </summary>
    public async Task<string> ExtractTextFromTextFileAsync(Stream textStream)
    {
        using var reader = new StreamReader(textStream, Encoding.UTF8);
        var text = await reader.ReadToEndAsync();
        _logger.LogInformation("Extracted {CharCount} characters from text file", text.Length);
        return text;
    }

    /// <summary>
    /// Extract text from a document based on file extension
    /// </summary>
    public async Task<string> ExtractTextAsync(Stream fileStream, string fileName)
    {
        var extension = Path.GetExtension(fileName).ToLowerInvariant();

        return extension switch
        {
            ".pdf" => await ExtractTextFromPdfAsync(fileStream),
            ".txt" or ".md" or ".markdown" => await ExtractTextFromTextFileAsync(fileStream),
            _ => throw new NotSupportedException($"File type '{extension}' is not supported. Supported types: .pdf, .txt, .md, .markdown")
        };
    }
}
