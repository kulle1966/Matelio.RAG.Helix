import SwaggerParser from '@apidevtools/swagger-parser';
import { OpenAPIV2, OpenAPIV3, OpenAPIV3_1 } from 'openapi-types';
import axios from 'axios';
import { Logger } from '../utils/logger.js';

const logger = new Logger('APIDiscovery');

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

export class APIDiscoveryService {
    /**
     * Fetch and parse OpenAPI/Swagger specification
     */
    async discoverAPI(openApiUrl: string): Promise<DiscoveredAPI> {
        logger.info(`[APIDiscovery] Fetching OpenAPI spec from: ${openApiUrl}`);

        try {
            // Parse the OpenAPI/Swagger spec (supports 2.0, 3.0, 3.1)
            const api = await SwaggerParser.validate(openApiUrl) as OpenAPIV3.Document | OpenAPIV2.Document;

            logger.info(`[APIDiscovery] Successfully parsed API: ${api.info.title} v${api.info.version}`);

            // Determine base URL
            const baseUrl = this.extractBaseUrl(api, openApiUrl);

            // Extract endpoints
            const endpoints = this.extractEndpoints(api);

            // Extract security schemes
            const securitySchemes = this.extractSecuritySchemes(api);

            return {
                title: api.info.title,
                version: api.info.version,
                description: api.info.description,
                baseUrl,
                endpoints,
                securitySchemes
            };
        } catch (error) {
            logger.error(`[APIDiscovery] Failed to discover API: ${error}`);
            throw new Error(`Failed to discover API from ${openApiUrl}: ${error}`);
        }
    }

    /**
     * Extract base URL from OpenAPI spec
     */
    private extractBaseUrl(api: OpenAPIV3.Document | OpenAPIV2.Document, fallbackUrl: string): string {
        // OpenAPI 3.x
        if ('servers' in api && api.servers && api.servers.length > 0) {
            return api.servers[0].url;
        }

        // Swagger 2.0
        if ('host' in api && api.host) {
            const scheme = api.schemes?.[0] || 'https';
            const basePath = api.basePath || '';
            return `${scheme}://${api.host}${basePath}`;
        }

        // Fallback: use the URL of the spec itself
        const url = new URL(fallbackUrl);
        return `${url.protocol}//${url.host}`;
    }

    /**
     * Extract all endpoints from OpenAPI spec
     */
    private extractEndpoints(api: OpenAPIV3.Document | OpenAPIV2.Document): DiscoveredEndpoint[] {
        const endpoints: DiscoveredEndpoint[] = [];

        if (!api.paths) {
            return endpoints;
        }

        for (const [path, pathItem] of Object.entries(api.paths)) {
            if (!pathItem) continue;

            // Process each HTTP method
            const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'] as const;

            for (const method of methods) {
                const operation = (pathItem as any)[method];
                if (!operation) continue;

                // Extract parameters
                const parameters = this.extractParameters(operation, pathItem);

                // Extract request body (OpenAPI 3.x)
                const requestBody = this.extractRequestBody(operation);

                // Extract responses
                const responses = this.extractResponses(operation);

                endpoints.push({
                    path,
                    method: method.toUpperCase(),
                    operationId: operation.operationId,
                    summary: operation.summary,
                    description: operation.description,
                    parameters,
                    requestBody,
                    responses,
                    tags: operation.tags
                });
            }
        }

        logger.info(`[APIDiscovery] Extracted ${endpoints.length} endpoints`);
        return endpoints;
    }

    /**
     * Extract parameters from operation
     */
    private extractParameters(operation: any, pathItem: any): ParameterInfo[] {
        const parameters: ParameterInfo[] = [];

        // Combine path-level and operation-level parameters
        const allParams = [...(pathItem.parameters || []), ...(operation.parameters || [])];

        for (const param of allParams) {
            // Handle $ref parameters
            const resolvedParam = param.$ref ? param : param;

            parameters.push({
                name: resolvedParam.name,
                in: resolvedParam.in,
                required: resolvedParam.required || false,
                description: resolvedParam.description,
                schema: resolvedParam.schema || resolvedParam.type // Swagger 2.0 uses 'type'
            });
        }

        return parameters;
    }

    /**
     * Extract request body (OpenAPI 3.x)
     */
    private extractRequestBody(operation: any): RequestBodyInfo | undefined {
        if (!operation.requestBody) {
            return undefined;
        }

        const requestBody = operation.requestBody;
        const content = requestBody.content || {};

        // Prefer JSON content type
        const contentType = Object.keys(content).find(ct => ct.includes('json')) || Object.keys(content)[0];

        if (!contentType) {
            return undefined;
        }

        return {
            required: requestBody.required || false,
            description: requestBody.description,
            contentType,
            schema: content[contentType].schema
        };
    }

    /**
     * Extract responses from operation
     */
    private extractResponses(operation: any): Record<string, ResponseInfo> {
        const responses: Record<string, ResponseInfo> = {};

        if (!operation.responses) {
            return responses;
        }

        for (const [statusCode, response] of Object.entries(operation.responses)) {
            const responseObj = response as any;

            let contentType: string | undefined;
            let schema: any | undefined;

            // OpenAPI 3.x
            if (responseObj.content) {
                const content = responseObj.content;
                contentType = Object.keys(content).find(ct => ct.includes('json')) || Object.keys(content)[0];
                schema = content[contentType]?.schema;
            }

            // Swagger 2.0
            if (responseObj.schema) {
                contentType = 'application/json';
                schema = responseObj.schema;
            }

            responses[statusCode] = {
                description: responseObj.description || '',
                contentType,
                schema
            };
        }

        return responses;
    }

    /**
     * Extract security schemes
     */
    private extractSecuritySchemes(api: OpenAPIV3.Document | OpenAPIV2.Document): Record<string, any> | undefined {
        // OpenAPI 3.x
        if ('components' in api && api.components?.securitySchemes) {
            return api.components.securitySchemes;
        }

        // Swagger 2.0
        if ('securityDefinitions' in api) {
            return api.securityDefinitions;
        }

        return undefined;
    }

    /**
     * Test API endpoint connectivity
     */
    async testEndpoint(baseUrl: string, endpoint: DiscoveredEndpoint): Promise<boolean> {
        try {
            const url = `${baseUrl}${endpoint.path}`;
            logger.info(`[APIDiscovery] Testing endpoint: ${endpoint.method} ${url}`);

            // For GET requests, try a simple request
            if (endpoint.method === 'GET') {
                const response = await axios.get(url, { timeout: 5000, validateStatus: () => true });
                return response.status < 500;
            }

            return true; // Can't safely test POST/PUT/DELETE without data
        } catch (error) {
            logger.warn(`[APIDiscovery] Failed to test endpoint: ${error}`);
            return false;
        }
    }
}
