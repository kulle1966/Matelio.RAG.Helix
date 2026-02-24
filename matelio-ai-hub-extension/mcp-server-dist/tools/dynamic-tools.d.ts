import { z } from 'zod';
import { DiscoveredAPI, DiscoveredEndpoint } from '../services/api-discovery.js';
export interface DynamicTool {
    name: string;
    description: string;
    inputSchema: z.ZodObject<any>;
    handler: (args: any, authConfig?: AuthConfig) => Promise<any>;
    endpoint: DiscoveredEndpoint;
}
export interface AuthConfig {
    type: 'apiKey' | 'bearer' | 'basic' | 'oauth2';
    credentials: Record<string, string>;
}
export declare class DynamicToolGenerator {
    /**
     * Generate MCP tools from discovered API
     */
    generateTools(api: DiscoveredAPI, backendId: string): DynamicTool[];
    /**
     * Generate a single MCP tool from an endpoint
     */
    private generateTool;
    /**
     * Generate tool name from endpoint
     */
    private generateToolName;
    /**
     * Generate Zod input schema from endpoint parameters
     */
    private generateInputSchema;
    /**
     * Convert OpenAPI schema to Zod type
     */
    private convertToZodType;
    /**
     * Generate handler function for endpoint
     */
    private generateHandler;
    /**
     * Add authentication to request headers
     */
    private addAuthentication;
}
//# sourceMappingURL=dynamic-tools.d.ts.map