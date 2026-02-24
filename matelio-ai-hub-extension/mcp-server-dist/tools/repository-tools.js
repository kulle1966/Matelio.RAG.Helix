import { Logger } from '../utils/logger.js';
import { z } from 'zod';
const logger = new Logger('RepositoryTools');
const ReadFileArgsSchema = z.object({
    path: z.string().describe('Relative path to the file in the repository')
});
const SearchCodeArgsSchema = z.object({
    query: z.string().describe('Search query'),
    fileTypes: z.array(z.string()).optional().describe('File types to search (e.g., ["*.cs", "*.md"])')
});
export function createRepositoryTools(client) {
    return {
        read_repository_file: {
            description: 'Read a specific file from the Matelio.RAG.Helix repository (e.g., DOCUMENT_INTELLIGENCE_SETUP.md, Services/DocumentExtractionService.cs)',
            inputSchema: {
                type: 'object',
                properties: {
                    path: {
                        type: 'string',
                        description: 'Relative path to the file (e.g., "DOCUMENT_INTELLIGENCE_SETUP.md", "Services/DocumentProcessingService.cs")'
                    }
                },
                required: ['path']
            },
            handler: async (args) => {
                const parsed = ReadFileArgsSchema.parse(args);
                logger.info(`Reading file: ${parsed.path}`);
                try {
                    const content = await client.readFile(parsed.path);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `# ${parsed.path}\n\n${content}`
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error(`Failed to read file: ${parsed.path}`, error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Error: ${error.message}`
                            }
                        ]
                    };
                }
            }
        },
        search_repository: {
            description: 'Search for code or text in the Matelio.RAG.Helix repository',
            inputSchema: {
                type: 'object',
                properties: {
                    query: {
                        type: 'string',
                        description: 'Search query (e.g., "fallback strategy", "ExtractTextFromPdf")'
                    },
                    fileTypes: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'File types to search (default: ["*.cs", "*.md"])'
                    }
                },
                required: ['query']
            },
            handler: async (args) => {
                const parsed = SearchCodeArgsSchema.parse(args);
                logger.info(`Searching repository: "${parsed.query}"`);
                try {
                    const results = await client.searchInFiles(parsed.query, parsed.fileTypes || ['*.cs', '*.md']);
                    if (results.length === 0) {
                        return {
                            content: [
                                {
                                    type: 'text',
                                    text: `No matches found for "${parsed.query}"`
                                }
                            ]
                        };
                    }
                    const resultText = results.map(r => `**${r.file}**\n${r.matches.map(m => `  - ${m}`).join('\n')}`).join('\n\n');
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Found matches in ${results.length} files:\n\n${resultText}`
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error('Repository search failed', error);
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
        get_project_structure: {
            description: 'Get an overview of the Matelio.RAG.Helix project structure (services, functions, docs, configs)',
            inputSchema: {
                type: 'object',
                properties: {}
            },
            handler: async () => {
                logger.info('Getting project structure');
                try {
                    const structure = await client.getProjectStructure();
                    const structureText = `
# Project Structure

## Services (${structure.services.length})
${structure.services.map(s => `- ${s}`).join('\n')}

## Functions (${structure.functions.length})
${structure.functions.map(f => `- ${f}`).join('\n')}

## Documentation (${structure.docs.length})
${structure.docs.map(d => `- ${d}`).join('\n')}

## Configurations (${structure.configs.length})
${structure.configs.map(c => `- ${c}`).join('\n')}
          `.trim();
                    return {
                        content: [
                            {
                                type: 'text',
                                text: structureText
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error('Failed to get project structure', error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Error: ${error.message}`
                            }
                        ]
                    };
                }
            }
        },
        list_documentation: {
            description: 'List all documentation files in the repository (*.md files)',
            inputSchema: {
                type: 'object',
                properties: {}
            },
            handler: async () => {
                logger.info('Listing documentation files');
                try {
                    const docs = await client.readDocumentation();
                    const docsList = docs.map(d => `- **${d.relativePath}** (${d.content.length} chars)`).join('\n');
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `# Documentation Files (${docs.length})\n\n${docsList}`
                            }
                        ]
                    };
                }
                catch (error) {
                    logger.error('Failed to list documentation', error);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Error: ${error.message}`
                            }
                        ]
                    };
                }
            }
        }
    };
}
//# sourceMappingURL=repository-tools.js.map