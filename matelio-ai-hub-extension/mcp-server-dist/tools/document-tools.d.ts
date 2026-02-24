import { AzureFunctionsClient } from '../clients/azure-functions.js';
export declare function createDocumentTools(client: AzureFunctionsClient): {
    analyze_document: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {
                filePath: {
                    type: string;
                    description: string;
                };
                expectedSchema: {
                    type: string;
                    description: string;
                };
                tenantId: {
                    type: string;
                    description: string;
                };
            };
            required: string[];
        };
        handler: (args: unknown) => Promise<{
            content: {
                type: string;
                text: string;
            }[];
        }>;
    };
    search_documents: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {
                query: {
                    type: string;
                    description: string;
                };
                top: {
                    type: string;
                    description: string;
                    default: number;
                };
                tenantId: {
                    type: string;
                    description: string;
                };
            };
            required: string[];
        };
        handler: (args: unknown) => Promise<{
            content: {
                type: string;
                text: string;
            }[];
        }>;
    };
    get_analysis: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {
                analysisId: {
                    type: string;
                    description: string;
                };
                tenantId: {
                    type: string;
                    description: string;
                };
            };
            required: string[];
        };
        handler: (args: unknown) => Promise<{
            content: {
                type: string;
                text: string;
            }[];
        }>;
    };
};
//# sourceMappingURL=document-tools.d.ts.map