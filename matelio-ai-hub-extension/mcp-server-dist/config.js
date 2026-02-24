import dotenv from 'dotenv';
dotenv.config();
export const config = {
    // Azure Functions Backend
    azureFunctions: {
        baseUrl: process.env.AZURE_FUNCTIONS_URL || 'http://localhost:7071/api',
        defaultTenant: process.env.DEFAULT_TENANT_ID || 'default'
    },
    // Azure DevOps (Optional)
    azureDevOps: {
        organization: process.env.AZURE_DEVOPS_ORG || '',
        project: process.env.AZURE_DEVOPS_PROJECT || 'Matelio.RAG',
        pat: process.env.AZURE_DEVOPS_PAT || '',
        enabled: !!process.env.AZURE_DEVOPS_PAT
    },
    // Local Repository
    repository: {
        path: process.env.REPO_PATH || 'c:/DEV/Matelio.RAG.Helix',
        excludePatterns: [
            '**/node_modules/**',
            '**/bin/**',
            '**/obj/**',
            '**/.git/**',
            '**/dist/**',
            '**/mcp-server/node_modules/**'
        ]
    },
    // MCP Server
    server: {
        name: 'matelio-rag-helix',
        version: '1.0.0'
    },
    // Logging
    logging: {
        level: process.env.LOG_LEVEL || 'info'
    }
};
//# sourceMappingURL=config.js.map