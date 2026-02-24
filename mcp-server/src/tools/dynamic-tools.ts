import { z } from 'zod';
import axios, { AxiosRequestConfig } from 'axios';
import { DiscoveredAPI, DiscoveredEndpoint, ParameterInfo } from '../services/api-discovery.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('DynamicTools');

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

export class DynamicToolGenerator {
    /**
     * Generate MCP tools from discovered API
     */
    generateTools(api: DiscoveredAPI, backendId: string): DynamicTool[] {
        const tools: DynamicTool[] = [];

        for (const endpoint of api.endpoints) {
            try {
                const tool = this.generateTool(api, endpoint, backendId);
                tools.push(tool);
            } catch (error) {
                logger.warn(`[DynamicTools] Failed to generate tool for ${endpoint.method} ${endpoint.path}: ${error}`);
            }
        }

        logger.info(`[DynamicTools] Generated ${tools.length} tools for ${api.title}`);
        return tools;
    }

    /**
     * Generate a single MCP tool from an endpoint
     */
    private generateTool(api: DiscoveredAPI, endpoint: DiscoveredEndpoint, backendId: string): DynamicTool {
        // Generate tool name
        const toolName = this.generateToolName(endpoint, backendId);

        // Generate description
        const description = endpoint.summary || endpoint.description || `${endpoint.method} ${endpoint.path}`;

        // Generate Zod input schema
        const inputSchema = this.generateInputSchema(endpoint);

        // Generate handler function
        const handler = this.generateHandler(api.baseUrl, endpoint);

        return {
            name: toolName,
            description,
            inputSchema,
            handler,
            endpoint
        };
    }

    /**
     * Generate tool name from endpoint
     */
    private generateToolName(endpoint: DiscoveredEndpoint, backendId: string): string {
        // Use operationId if available
        if (endpoint.operationId) {
            return `${backendId}_${endpoint.operationId}`;
        }

        // Generate from method and path
        const pathParts = endpoint.path
            .split('/')
            .filter(p => p && !p.startsWith('{'))
            .map(p => p.replace(/[^a-zA-Z0-9]/g, '_'));

        const method = endpoint.method.toLowerCase();
        const name = `${backendId}_${method}_${pathParts.join('_')}`;

        return name.replace(/__+/g, '_').replace(/^_|_$/g, '');
    }

    /**
     * Generate Zod input schema from endpoint parameters
     */
    private generateInputSchema(endpoint: DiscoveredEndpoint): z.ZodObject<any> {
        const schemaFields: Record<string, z.ZodTypeAny> = {};

        // Add parameters
        for (const param of endpoint.parameters) {
            const zodType = this.convertToZodType(param.schema);
            schemaFields[param.name] = param.required ? zodType : zodType.optional();

            // Add description if available
            if (param.description) {
                schemaFields[param.name] = schemaFields[param.name].describe(param.description);
            }
        }

        // Add request body
        if (endpoint.requestBody) {
            const bodyType = this.convertToZodType(endpoint.requestBody.schema);
            schemaFields.body = endpoint.requestBody.required ? bodyType : bodyType.optional();

            if (endpoint.requestBody.description) {
                schemaFields.body = schemaFields.body.describe(endpoint.requestBody.description);
            }
        }

        return z.object(schemaFields);
    }

    /**
     * Convert OpenAPI schema to Zod type
     */
    private convertToZodType(schema: any): z.ZodTypeAny {
        if (!schema) {
            return z.any();
        }

        // Handle $ref (simplified - in production, resolve refs)
        if (schema.$ref) {
            return z.any();
        }

        const type = schema.type;

        switch (type) {
            case 'string':
                if (schema.enum) {
                    return z.enum(schema.enum);
                }
                if (schema.format === 'date-time') {
                    return z.string().datetime();
                }
                if (schema.format === 'email') {
                    return z.string().email();
                }
                if (schema.format === 'uri') {
                    return z.string().url();
                }
                return z.string();

            case 'number':
            case 'integer':
                let numType = type === 'integer' ? z.number().int() : z.number();
                if (schema.minimum !== undefined) {
                    numType = numType.min(schema.minimum);
                }
                if (schema.maximum !== undefined) {
                    numType = numType.max(schema.maximum);
                }
                return numType;

            case 'boolean':
                return z.boolean();

            case 'array':
                const itemType = schema.items ? this.convertToZodType(schema.items) : z.any();
                return z.array(itemType);

            case 'object':
                if (schema.properties) {
                    const objFields: Record<string, z.ZodTypeAny> = {};
                    for (const [key, propSchema] of Object.entries(schema.properties)) {
                        objFields[key] = this.convertToZodType(propSchema);
                        if (!schema.required?.includes(key)) {
                            objFields[key] = objFields[key].optional();
                        }
                    }
                    return z.object(objFields);
                }
                return z.record(z.any());

            default:
                return z.any();
        }
    }

    /**
     * Generate handler function for endpoint
     */
    private generateHandler(baseUrl: string, endpoint: DiscoveredEndpoint) {
        return async (args: any, authConfig?: AuthConfig): Promise<any> => {
            try {
                // Build URL with path parameters
                let url = `${baseUrl}${endpoint.path}`;

                // Replace path parameters
                const pathParams = endpoint.parameters.filter(p => p.in === 'path');
                for (const param of pathParams) {
                    const value = args[param.name];
                    if (value !== undefined) {
                        url = url.replace(`{${param.name}}`, encodeURIComponent(String(value)));
                    }
                }

                // Build query parameters
                const queryParams = endpoint.parameters.filter(p => p.in === 'query');
                const queryString = queryParams
                    .filter(p => args[p.name] !== undefined)
                    .map(p => `${p.name}=${encodeURIComponent(args[p.name])}`)
                    .join('&');

                if (queryString) {
                    url += `?${queryString}`;
                }

                // Build headers
                const headers: Record<string, string> = {};
                const headerParams = endpoint.parameters.filter(p => p.in === 'header');
                for (const param of headerParams) {
                    if (args[param.name] !== undefined) {
                        headers[param.name] = String(args[param.name]);
                    }
                }

                // Add authentication
                if (authConfig) {
                    this.addAuthentication(headers, authConfig);
                }

                // Build request config
                const config: AxiosRequestConfig = {
                    method: endpoint.method as any,
                    url,
                    headers,
                    timeout: 30000
                };

                // Add request body
                if (endpoint.requestBody && args.body) {
                    config.data = args.body;
                    config.headers!['Content-Type'] = endpoint.requestBody.contentType || 'application/json';
                }

                logger.info(`[DynamicTools] Executing: ${endpoint.method} ${url}`);

                // Execute request
                const response = await axios(config);

                return {
                    success: true,
                    status: response.status,
                    data: response.data
                };
            } catch (error: any) {
                logger.error(`[DynamicTools] Request failed: ${error.message}`);

                return {
                    success: false,
                    error: error.message,
                    status: error.response?.status,
                    data: error.response?.data
                };
            }
        };
    }

    /**
     * Add authentication to request headers
     */
    private addAuthentication(headers: Record<string, string>, authConfig: AuthConfig): void {
        switch (authConfig.type) {
            case 'apiKey':
                // API Key can be in header or query
                const keyName = authConfig.credentials.keyName || 'X-API-Key';
                headers[keyName] = authConfig.credentials.apiKey;
                break;

            case 'bearer':
                headers.Authorization = `Bearer ${authConfig.credentials.token}`;
                break;

            case 'basic':
                const credentials = Buffer.from(
                    `${authConfig.credentials.username}:${authConfig.credentials.password}`
                ).toString('base64');
                headers.Authorization = `Basic ${credentials}`;
                break;

            case 'oauth2':
                headers.Authorization = `Bearer ${authConfig.credentials.accessToken}`;
                break;
        }
    }
}
