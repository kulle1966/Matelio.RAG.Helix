import { RepositoryClient } from '../clients/repository.js';
export declare function createArchitectureResources(repoClient: RepositoryClient): {
    'architecture://patterns/fallback-strategy': {
        name: string;
        description: string;
        uri: string;
        mimeType: string;
        getText(): Promise<string>;
    };
    'architecture://patterns/stream-management': {
        name: string;
        description: string;
        uri: string;
        mimeType: string;
        getText(): Promise<string>;
    };
    'architecture://patterns/logging': {
        name: string;
        description: string;
        uri: string;
        mimeType: string;
        getText(): Promise<string>;
    };
    'architecture://setup/document-intelligence': {
        name: string;
        description: string;
        uri: string;
        mimeType: string;
        getText(): Promise<string>;
    };
};
//# sourceMappingURL=architecture.d.ts.map