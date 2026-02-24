export interface AnalysisResult {
    analysisId: string;
    documentId: string;
    fileName: string;
    documentClass: string;
    extractedData: Record<string, any>;
    confidence?: number;
    currentIteration: number;
}
export interface SearchResult {
    results: Array<{
        id: string;
        content: string;
        title: string;
        score: number;
        source: string;
    }>;
    totalCount: number;
}
export declare class AzureFunctionsClient {
    private client;
    constructor();
    /**
     * Upload and analyze a document
     */
    analyzeDocument(fileBuffer: Buffer, fileName: string, options?: {
        tenantId?: string;
        expectedSchema?: Record<string, any>;
        useSemanticSearch?: boolean;
    }): Promise<AnalysisResult>;
    /**
     * Search documents using RAG
     */
    searchDocuments(query: string, options?: {
        tenantId?: string;
        top?: number;
    }): Promise<SearchResult>;
    /**
     * Get analysis by ID
     */
    getAnalysis(analysisId: string, tenantId?: string): Promise<AnalysisResult>;
    /**
     * Improve extraction with corrections
     */
    improveExtraction(analysisId: string, corrections: Record<string, any>, options?: {
        tenantId?: string;
        expectedSchema?: Record<string, any>;
    }): Promise<AnalysisResult>;
}
//# sourceMappingURL=azure-functions.d.ts.map