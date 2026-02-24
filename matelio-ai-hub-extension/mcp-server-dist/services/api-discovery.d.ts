export interface DiscoveredEndpoint {
    path: string;
    method: string;
    operationId?: string;
    summary?: string;
    description?: string;
    parameters: ParameterInfo[];
    requestBody?: RequestBodyInfo;
    responses: Record<string, ResponseInfo>;
    tags?: string[];
}
export interface ParameterInfo {
    name: string;
    in: 'query' | 'header' | 'path' | 'cookie';
    required: boolean;
    description?: string;
    schema: any;
}
export interface RequestBodyInfo {
    required: boolean;
    description?: string;
    contentType: string;
    schema: any;
}
export interface ResponseInfo {
    description: string;
    contentType?: string;
    schema?: any;
}
export interface DiscoveredAPI {
    title: string;
    version: string;
    description?: string;
    baseUrl: string;
    endpoints: DiscoveredEndpoint[];
    securitySchemes?: Record<string, any>;
}
export declare class APIDiscoveryService {
    /**
     * Fetch and parse OpenAPI/Swagger specification
     */
    discoverAPI(openApiUrl: string): Promise<DiscoveredAPI>;
    /**
     * Extract base URL from OpenAPI spec
     */
    private extractBaseUrl;
    /**
     * Extract all endpoints from OpenAPI spec
     */
    private extractEndpoints;
    /**
     * Extract parameters from operation
     */
    private extractParameters;
    /**
     * Extract request body (OpenAPI 3.x)
     */
    private extractRequestBody;
    /**
     * Extract responses from operation
     */
    private extractResponses;
    /**
     * Extract security schemes
     */
    private extractSecuritySchemes;
    /**
     * Test API endpoint connectivity
     */
    testEndpoint(baseUrl: string, endpoint: DiscoveredEndpoint): Promise<boolean>;
}
//# sourceMappingURL=api-discovery.d.ts.map