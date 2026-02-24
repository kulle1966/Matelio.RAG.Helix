import { z } from 'zod';
import { Logger } from '../utils/logger';
import type { Backend } from '../services/backend-registry';
import type { DiscoveredAPI, APIEndpoint } from '../services/api-discovery';

const logger = new Logger('DynamicToolGenerator');

/**
 * Generated MCP tool definition
 */
export interface MCPTool {
  name: string;
  description: string;
  inputSchema: z.ZodObject<any>;
  handler: (args: any) => Promise<any>;
}

/**
 * Generates MCP tools dynamically from discovered APIs
 */
export class DynamicToolGenerator {
  constructor() {
    logger.info('Dynamic Tool Generator initialized');
  }

  /**
   * Generate tools from discovered API
   */
  generateTools(api: DiscoveredAPI, backend: Backend): MCPTool[] {
    logger.info(`Generating tools for ${api.backend} (${api.endpoints.length} endpoints)`);

    const tools: MCPTool[] = [];

    for (const endpoint of api.endpoints) {
      try {
        const tool = this.createToolFromEndpoint(endpoint, backend);
        tools.push(tool);
      } catch (error) {
        logger.error(`Failed to create tool for ${endpoint.path}: ${error}`);
      }
    }

    logger.info(`Generated ${tools.length} tools for ${api.backend}`);
    return tools;
  }

  /**
   * Create an MCP tool from an API endpoint
   */
  private createToolFromEndpoint(endpoint: APIEndpoint, backend: Backend): MCPTool {
    // Generate tool name from endpoint
    const toolName = this.generateToolName(endpoint, backend.name);

    // Generate input schema
    const inputSchema = this.generateInputSchema(endpoint);

    // Create handler
    const handler = this.createHandler(endpoint, backend);

    return {
      name: toolName,
      description: endpoint.description || `${endpoint.method} ${endpoint.path}`,
      inputSchema,
      handler
    };
  }

  /**
   * Generate a valid tool name from endpoint
   */
  private generateToolName(endpoint: APIEndpoint, backendName: string): string {
    // Convert path to snake_case identifier
    const path = endpoint.path
      .replace(/^\//, '')
      .replace(/\//g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .toLowerCase();

    const method = endpoint.method.toLowerCase();

    return `${backendName}_${method}_${path}`;
  }

  /**
   * Generate Zod schema from endpoint parameters
   */
  private generateInputSchema(endpoint: APIEndpoint): z.ZodObject<any> {
    const schemaFields: Record<string, z.ZodType<any>> = {};

    if (endpoint.parameters) {
      for (const param of endpoint.parameters) {
        let fieldSchema: z.ZodType<any>;

        // Map parameter types to Zod types
        switch (param.type) {
          case 'integer':
          case 'number':
            fieldSchema = z.number();
            break;
          case 'boolean':
            fieldSchema = z.boolean();
            break;
          case 'array':
            fieldSchema = z.array(z.any());
            break;
          case 'object':
            fieldSchema = z.record(z.any());
            break;
          default:
            fieldSchema = z.string();
        }

        // Add description if available
        if (param.description) {
          fieldSchema = fieldSchema.describe(param.description);
        }

        // Make optional if not required
        if (!param.required) {
          fieldSchema = fieldSchema.optional();
        }

        schemaFields[param.name] = fieldSchema;
      }
    }

    return z.object(schemaFields);
  }

  /**
   * Create handler function for endpoint
   */
  private createHandler(endpoint: APIEndpoint, backend: Backend) {
    return async (args: any) => {
      try {
        logger.info(`Calling ${backend.name}: ${endpoint.method} ${endpoint.path}`);

        // Build URL with path parameters
        let url = new URL(endpoint.path, backend.url).toString();

        // Prepare request options
        const options: RequestInit = {
          method: endpoint.method,
          headers: {
            'Content-Type': 'application/json',
            ...this.getAuthHeaders(backend)
          }
        };

        // Add body for POST/PUT/PATCH
        if (['POST', 'PUT', 'PATCH'].includes(endpoint.method)) {
          options.body = JSON.stringify(args);
        } else if (endpoint.method === 'GET' && Object.keys(args).length > 0) {
          // Add query parameters for GET
          const searchParams = new URLSearchParams(args);
          url += `?${searchParams.toString()}`;
        }

        // Make request
        const response = await fetch(url, options);

        // Parse response
        const contentType = response.headers.get('content-type');
        let data: any;

        if (contentType?.includes('application/json')) {
          data = await response.json();
        } else {
          data = await response.text();
        }

        if (!response.ok) {
          return {
            success: false,
            status: response.status,
            statusText: response.statusText,
            error: data
          };
        }

        return {
          success: true,
          status: response.status,
          data
        };
      } catch (error: any) {
        logger.error(`Handler error for ${endpoint.path}: ${error.message}`);
        return {
          success: false,
          error: error.message
        };
      }
    };
  }

  /**
   * Get authentication headers for backend
   */
  private getAuthHeaders(backend: Backend): Record<string, string> {
    if (!backend.auth || backend.auth.type === 'none') {
      return {};
    }

    switch (backend.auth.type) {
      case 'apiKey':
        return {
          'X-API-Key': backend.auth.config?.apiKey || ''
        };
      case 'bearer':
        return {
          'Authorization': `Bearer ${backend.auth.config?.token || ''}`
        };
      case 'basic':
        const credentials = Buffer.from(
          `${backend.auth.config?.username || ''}:${backend.auth.config?.password || ''}`
        ).toString('base64');
        return {
          'Authorization': `Basic ${credentials}`
        };
      default:
        return {};
    }
  }
}
