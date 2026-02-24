import { Logger } from '../utils/logger.js';
import { z } from 'zod';
const logger = new Logger('DocumentTools');
const AnalyzeDocumentArgsSchema = z.object({
    filePath: z.string().describe('Path to the document file'),
    expectedSchema: z.record(z.any()).optional().describe('Expected JSON schema for extraction'),
    tenantId: z.string().optional().describe('Tenant ID for multi-tenant support')
});
const SearchDocumentsArgsSchema = z.object({
    query: z.string().describe('Search query'),
    top: z.number().optional().describe('Number of results to return'),
    tenantId: z.string().optional().describe('Tenant ID')
});
const GetAnalysisArgsSchema = z.object({
    analysisId: z.string().describe('Analysis ID to retrieve'),
    tenantId: z.string().optional().describe('Tenant ID')
});
export function createDocumentTools(client) {
    return {
        analyze_document: {
            description: 'Analyze a document (PDF, TXT, MD) using Azure Document Intelligence with semantic search and schema-based extraction',
            inputSchema: {
                type: 'object',
                properties: {
                    filePath: {
                        type: 'string',
                        description: 'Path to the document file to analyze'
                    },
                    expectedSchema: {
                        type: 'object',
                        description: 'Expected JSON schema for structured data extraction (e.g., {"firma": "", "betrag": "", "datum": ""})'
                    },
                    tenantId: {
                        type: 'string',
                        description: 'Optional tenant ID for multi-tenant scenarios'
                    }
                },
                required: ['filePath']
            },
            handler: async (args) => {
                const parsed = AnalyzeDocumentArgsSchema.parse(args);
                logger.info(`Analyzing document: ${parsed.filePath}`);
                try {
                    // Read file (in real implementation, would use fs.readFile)
                    // For now, return instruction to use search or other tools
                    throw new Error('Direct file reading not yet implemented. Use search_documents or read_repository_file tools.');
                }
                catch (error) {
                    logger.error('Document analysis failed', error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Error: ${error.message}\n\nTo analyze documents, use the Azure Functions API directly or upload via the web interface.`
                            }
                        ]
                    };
                }
            }
        },
        search_documents: {
            description: 'Search for documents in the RAG system using semantic search',
            inputSchema: {
                type: 'object',
                properties: {
                    query: {
                        type: 'string',
                        description: 'Search query (e.g., "Rechnungen von Firma X", "Verträge 2024")'
                    },
                    top: {
                        type: 'number',
                        description: 'Number of results to return (default: 10)',
                        default: 10
                    },
                    tenantId: {
                        type: 'string',
                        description: 'Optional tenant ID'
                    }
                },
                required: ['query']
            },
            handler: async (args) => {
                const parsed = SearchDocumentsArgsSchema.parse(args);
                logger.info(`Searching documents: "${parsed.query}"`);
                try {
                    const result = await client.searchDocuments(parsed.query, {
                        top: parsed.top,
                        tenantId: parsed.tenantId
                    });
                    const resultText = result.results && result.results.length > 0
                        ? result.results.map((r, idx) => `${idx + 1}. **${r.title}** (Score: ${r.score.toFixed(2)})\n   Source: ${r.source}\n   ${r.content.substring(0, 200)}...`).join('\n\n')
                        : 'No documents found.';
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Found ${result.totalCount || 0} documents:\n\n${resultText}`
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error('Document search failed', error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Search failed: ${error.message}`
                            }
                        ]
                    };
                }
            }
        },
        get_analysis: {
            description: 'Get the results of a previous document analysis by ID',
            inputSchema: {
                type: 'object',
                properties: {
                    analysisId: {
                        type: 'string',
                        description: 'The analysis ID returned from a previous analyze_document call'
                    },
                    tenantId: {
                        type: 'string',
                        description: 'Optional tenant ID'
                    }
                },
                required: ['analysisId']
            },
            handler: async (args) => {
                const parsed = GetAnalysisArgsSchema.parse(args);
                logger.info(`Getting analysis: ${parsed.analysisId}`);
                try {
                    const result = await client.getAnalysis(parsed.analysisId, parsed.tenantId);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: JSON.stringify(result, null, 2)
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error('Get analysis failed', error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Failed to get analysis: ${error.message}`
                            }
                        ]
                    };
                }
            }
        }
    };
}
//# sourceMappingURL=document-tools.js.map