#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { AzureFunctionsClient } from './clients/azure-functions.js';
import { RepositoryClient } from './clients/repository.js';
import { createDocumentTools } from './tools/document-tools.js';
import { createRepositoryTools } from './tools/repository-tools.js';
import { createArchitectureResources } from './resources/architecture.js';
import { config } from './config.js';
import { Logger } from './utils/logger.js';
const logger = new Logger('MCPServer');
async function main() {
    logger.info('Starting Matelio RAG MCP Server...');
    logger.info(`Azure Functions: ${config.azureFunctions.baseUrl}`);
    logger.info(`Repository: ${config.repository.path}`);
    // Initialize clients
    const azureClient = new AzureFunctionsClient();
    const repoClient = new RepositoryClient();
    // Create tools
    const documentTools = createDocumentTools(azureClient);
    const repositoryTools = createRepositoryTools(repoClient);
    const architectureResources = createArchitectureResources(repoClient);
    const allTools = {
        ...documentTools,
        ...repositoryTools
    };
    // Create MCP server
    const server = new Server({
        name: config.server.name,
        version: config.server.version
    }, {
        capabilities: {
            tools: {},
            resources: {}
        }
    });
    // Register tools handlers
    logger.info('Registering tools...');
    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: Object.entries(allTools).map(([name, tool]) => ({
                name,
                description: tool.description,
                inputSchema: tool.inputSchema
            }))
        };
    });
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const toolName = request.params.name;
        const args = request.params.arguments || {};
        logger.info(`Tool called: ${toolName}`);
        const tool = allTools[toolName];
        if (!tool) {
            throw new Error(`Tool not found: ${toolName}`);
        }
        try {
            const result = await tool.handler(args);
            return result;
        }
        catch (error) {
            logger.error(`Tool ${toolName} failed`, error);
            return {
                content: [
                    {
                        type: 'text',
                        text: `Error: ${error.message}`
                    }
                ],
                isError: true
            };
        }
    });
    // Register resources handlers
    logger.info('Registering resources...');
    server.setRequestHandler(ListResourcesRequestSchema, async () => {
        return {
            resources: Object.entries(architectureResources).map(([uri, resource]) => ({
                uri: resource.uri,
                name: resource.name,
                description: resource.description,
                mimeType: resource.mimeType
            }))
        };
    });
    server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
        const uri = request.params.uri;
        logger.info(`Resource requested: ${uri}`);
        const resource = architectureResources[uri];
        if (!resource) {
            throw new Error(`Resource not found: ${uri}`);
        }
        try {
            const text = await resource.getText();
            return {
                contents: [
                    {
                        uri: resource.uri,
                        mimeType: resource.mimeType,
                        text
                    }
                ]
            };
        }
        catch (error) {
            logger.error(`Resource ${uri} failed`, error);
            throw error;
        }
    });
    // Start server with stdio transport
    const transport = new StdioServerTransport();
    await server.connect(transport);
    logger.info('✅ MCP Server running and ready');
    logger.info('Available tools:');
    logger.info('  - analyze_document: Analyze PDFs with Document Intelligence');
    logger.info('  - search_documents: Search in RAG system');
    logger.info('  - get_analysis: Get analysis results');
    logger.info('  - read_repository_file: Read project files');
    logger.info('  - search_repository: Search in codebase');
    logger.info('  - get_project_structure: Get project overview');
    logger.info('  - list_documentation: List all docs');
    logger.info('');
    logger.info('Available resources:');
    logger.info('  - architecture://patterns/fallback-strategy');
    logger.info('  - architecture://patterns/stream-management');
    logger.info('  - architecture://patterns/logging');
    logger.info('  - architecture://setup/document-intelligence');
}
// Error handling
process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', error);
    process.exit(1);
});
process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', reason);
    process.exit(1);
});
// Start server
main().catch((error) => {
    logger.error('Failed to start server', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map