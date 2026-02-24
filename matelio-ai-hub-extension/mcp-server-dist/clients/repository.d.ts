export interface FileInfo {
    path: string;
    relativePath: string;
    content: string;
    type: 'code' | 'documentation' | 'config';
}
export declare class RepositoryClient {
    private repoPath;
    constructor();
    /**
     * Read all documentation files
     */
    readDocumentation(): Promise<FileInfo[]>;
    /**
     * Read code files
     */
    readCodeFiles(pattern?: string): Promise<FileInfo[]>;
    /**
     * Read specific file
     */
    readFile(relativePath: string): Promise<string>;
    /**
     * Search in files
     */
    searchInFiles(query: string, fileTypes?: string[]): Promise<Array<{
        file: string;
        matches: string[];
    }>>;
    /**
     * Get project structure
     */
    getProjectStructure(): Promise<{
        services: string[];
        functions: string[];
        docs: string[];
        configs: string[];
    }>;
}
//# sourceMappingURL=repository.d.ts.map