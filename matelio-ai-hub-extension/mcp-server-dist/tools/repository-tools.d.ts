import { RepositoryClient } from '../clients/repository.js';
export declare function createRepositoryTools(client: RepositoryClient): {
    read_repository_file: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {
                path: {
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
    search_repository: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {
                query: {
                    type: string;
                    description: string;
                };
                fileTypes: {
                    type: string;
                    items: {
                        type: string;
                    };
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
    get_project_structure: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {};
        };
        handler: () => Promise<{
            content: {
                type: string;
                text: string;
            }[];
        }>;
    };
    list_documentation: {
        description: string;
        inputSchema: {
            type: "object";
            properties: {};
        };
        handler: () => Promise<{
            content: {
                type: string;
                text: string;
            }[];
        }>;
    };
};
//# sourceMappingURL=repository-tools.d.ts.map