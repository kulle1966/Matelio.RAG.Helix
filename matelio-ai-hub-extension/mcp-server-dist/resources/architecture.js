import { Logger } from '../utils/logger.js';
const logger = new Logger('ArchitectureResources');
export function createArchitectureResources(repoClient) {
    return {
        'architecture://patterns/fallback-strategy': {
            name: 'Fallback Strategy Pattern',
            description: 'Three-tier fallback strategy for external services used throughout the project',
            uri: 'architecture://patterns/fallback-strategy',
            mimeType: 'text/markdown',
            async getText() {
                logger.info('Reading fallback strategy pattern');
                return `# Fallback Strategy Pattern

## Overview
The Matelio RAG system uses a consistent 3-tier fallback strategy for all external service integrations.

## Pattern
1. **Primary Service** (Best Quality)
   - Highest quality extraction/processing
   - May have cost/rate limits
   - Example: Azure Document Intelligence

2. **Fallback 1** (Fast Alternative)
   - Faster, lower cost
   - Good quality for standard cases
   - Example: PdfPig

3. **Fallback 2** (Robust Last Resort)
   - Most robust, handles edge cases
   - Lower quality but always works
   - Example: iText7

## Implementation Template

\`\`\`csharp
public async Task<string> ExtractTextAsync(Stream stream)
{
    _logger.LogInformation("Starting extraction with fallback strategy");
    
    // 1. Primary: Document Intelligence
    if (_useDocumentIntelligence)
    {
        try
        {
            _logger.LogInformation("Trying Document Intelligence (priority 1)");
            return await _docIntelligence.ExtractAsync(stream);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Document Intelligence failed, trying fallback");
        }
    }
    
    // 2. Fallback 1: PdfPig
    try
    {
        _logger.LogInformation("Trying PdfPig (priority 2)");
        return await ExtractWithPdfPigAsync(stream);
    }
    catch (Exception ex)
    {
        _logger.LogWarning(ex, "PdfPig failed, trying last fallback");
    }
    
    // 3. Fallback 2: iText7
    try
    {
        _logger.LogInformation("Trying iText7 (priority 3)");
        return await ExtractWithIText7Async(stream);
    }
    catch (Exception ex)
    {
        _logger.LogError(ex, "All extraction methods failed");
        throw new InvalidOperationException(
            "Failed to extract text using all available methods.", ex);
    }
}
\`\`\`

## Key Rules
- ✅ Log at each step (LogInformation → LogWarning → LogError)
- ✅ Meaningful exception messages
- ✅ Each fallback gets fresh stream/data
- ✅ Document why each tier is chosen

## See Also
- DocumentProcessingService.cs (Lines 38-95) - Reference Implementation
- DOCUMENT_INTELLIGENCE_SETUP.md - Configuration Guide
`;
            }
        },
        'architecture://patterns/stream-management': {
            name: 'Stream Reusability Pattern',
            description: 'How to safely reuse streams across multiple attempts',
            uri: 'architecture://patterns/stream-management',
            mimeType: 'text/markdown',
            async getText() {
                logger.info('Reading stream management pattern');
                return `# Stream Reusability Pattern

## Problem
External services (like Azure SDK) often dispose streams internally, preventing fallback methods from reading them.

## Solution
Copy stream to byte array once, then create fresh MemoryStreams for each attempt.

## Implementation

\`\`\`csharp
public async Task<string> ExtractTextFromPdfAsync(Stream pdfStream)
{
    // 1. Copy stream to byte array ONCE
    byte[] pdfBytes;
    using (var memoryStream = new MemoryStream())
    {
        await pdfStream.CopyToAsync(memoryStream);
        pdfBytes = memoryStream.ToArray();
    }
    
    _logger.LogInformation("PDF copied to buffer: {Size} bytes", pdfBytes.Length);
    
    // 2. Create fresh MemoryStream for each attempt
    
    // Attempt 1: Document Intelligence
    try
    {
        using var stream1 = new MemoryStream(pdfBytes);
        return await _docIntelligence.ExtractAsync(stream1);
    }
    catch { }
    
    // Attempt 2: PdfPig
    try
    {
        using var stream2 = new MemoryStream(pdfBytes);
        return await ExtractWithPdfPigAsync(stream2);
    }
    catch { }
    
    // Attempt 3: iText7
    using var stream3 = new MemoryStream(pdfBytes);
    return await ExtractWithIText7Async(stream3);
}
\`\`\`

## Key Rules
- ✅ Copy to byte array ONCE (performance)
- ✅ Create fresh MemoryStream for EACH attempt
- ✅ Use 'using' for proper disposal
- ✅ Never pass disposed stream to fallback

## See Also
- DocumentProcessingService.cs (Lines 29-37) - Reference Implementation
`;
            }
        },
        'architecture://patterns/logging': {
            name: 'Comprehensive Logging Standards',
            description: 'Logging standards used throughout the project',
            uri: 'architecture://patterns/logging',
            mimeType: 'text/markdown',
            async getText() {
                logger.info('Reading logging standards');
                return `# Logging Standards

## Log Levels

### LogInformation
- Successful operations
- Start of important processes
- Progress indicators

\`\`\`csharp
_logger.LogInformation("Starting extraction with {Method}", methodName);
_logger.LogInformation("Trying {Method} (priority {Priority})", method, priority);
_logger.LogInformation("Successfully extracted {CharCount} characters", text.Length);
\`\`\`

### LogWarning
- Fallback scenarios
- Recoverable errors
- Unexpected but handled situations

\`\`\`csharp
_logger.LogWarning(ex, "Document Intelligence failed, trying fallback");
_logger.LogWarning("No results found for query: {Query}", query);
\`\`\`

### LogError
- Final failures (after all fallbacks)
- Data loss scenarios
- Critical errors

\`\`\`csharp
_logger.LogError(ex, "All extraction methods failed for document {DocId}", docId);
\`\`\`

## Structured Logging
Always use structured properties (not string concatenation):

✅ Good:
\`\`\`csharp
_logger.LogInformation("Analyzing document {FileName} with {Size} bytes", fileName, size);
\`\`\`

❌ Bad:
\`\`\`csharp
_logger.LogInformation($"Analyzing document {fileName} with {size} bytes");
\`\`\`

## See Also
- All Service classes in Services/ folder
`;
            }
        },
        'architecture://setup/document-intelligence': {
            name: 'Document Intelligence Setup',
            description: 'Complete setup guide for Azure Document Intelligence',
            uri: 'architecture://setup/document-intelligence',
            mimeType: 'text/markdown',
            async getText() {
                logger.info('Reading Document Intelligence setup guide');
                try {
                    const content = await repoClient.readFile('DOCUMENT_INTELLIGENCE_SETUP.md');
                    return content;
                }
                catch (error) {
                    return '# Document Intelligence Setup\n\nSetup file not found in repository.';
                }
            }
        }
    };
}
//# sourceMappingURL=architecture.js.map