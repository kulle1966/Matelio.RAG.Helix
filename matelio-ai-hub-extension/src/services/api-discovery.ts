import { z } from 'zod';
import axios from 'axios';
import { Logger } from '../utils/logger';
import type { Backend } from './backend-registry';
import { XMLParser } from 'fast-xml-parser';

const logger = new Logger('APIDiscoveryService');

/**
 * API endpoint information
 */
export interface APIEndpoint {
  path: string;
  method: string;
  description?: string;
  parameters?: Array<{
    name: string;
    type: string;
    required: boolean;
    description?: string;
  }>;
  responses?: Record<string, any>;
}

/**
 * Discovered API information
 */
export interface DiscoveredAPI {
  backend: string;
  type: 'openapi' | 'graphql' | 'odata' | 'unknown';
  version?: string;
  endpoints: APIEndpoint[];
  schema?: any;
}

/**
 * Service for discovering API capabilities
 */
export class APIDiscoveryService {
  constructor() {
    logger.info('API Discovery Service initialized');
  }

  /**
   * Discover API from a backend
   */
  async discoverAPI(backend: Backend): Promise<DiscoveredAPI> {
    logger.info(`Discovering API for backend: ${backend.name}`);

    try {
      switch (backend.type) {
        case 'rest':
          return await this.discoverRestAPI(backend);
        case 'graphql':
          return await this.discoverGraphQL(backend);
        case 'odata':
          return await this.discoverOData(backend);
        case 'azure-functions':
          return await this.discoverAzureFunctions(backend);
        default:
          throw new Error(`Unsupported backend type: ${backend.type}`);
      }
    } catch (error) {
      logger.error(`API discovery failed for ${backend.name}: ${error}`);
      throw error;
    }
  }

  /**
   * Discover REST API (try OpenAPI/Swagger first)
   */
  private async discoverRestAPI(backend: Backend): Promise<DiscoveredAPI> {
    if (backend.openApiUrl) {
      logger.info(`Using configured OpenAPI URL: ${backend.openApiUrl}`);
      
      // Try with retry for DNS issues
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await axios.get(backend.openApiUrl, {
            headers: this.getAuthHeaders(backend),
            timeout: 10000,
            validateStatus: (status) => status >= 200 && status < 300
          });

          return this.parseOpenAPI(backend.name, response.data);
        } catch (error: any) {
          logger.error(`Attempt ${attempt}/3 - Failed to fetch OpenAPI from ${backend.openApiUrl}: ${error.message}`);
          
          if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
            if (attempt < 3) {
              logger.info(`Retrying in 1 second...`);
              await new Promise(resolve => setTimeout(resolve, 1000));
              continue;
            }
            throw new Error(`DNS resolution failed after 3 attempts. The hostname cannot be resolved. Please check:\n- Are you connected to VPN?\n- Is the URL correct?\n- Try again later if it's a temporary network issue.\n\nURL: ${backend.openApiUrl}`);
          }
          
          if (attempt === 3) {
            throw error;
          }
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }

    if (this.looksLikeOpenApiSpecUrl(backend.url)) {
      logger.info(`Treating backend URL as OpenAPI spec: ${backend.url}`);
      try {
        const response = await axios.get(backend.url, {
          headers: this.getAuthHeaders(backend)
        });
        return this.parseOpenAPI(backend.name, response.data);
      } catch (error) {
        logger.warn(`Failed to fetch OpenAPI spec from ${backend.url}: ${error}`);
      }
    }

    const possiblePaths = [
      '/swagger.json',
      '/swagger/v1/swagger.json',
      '/openapi.json',
      '/api-docs',
      '/docs/swagger.json'
    ];

    for (const path of possiblePaths) {
      try {
        const url = new URL(path, backend.url).toString();
        logger.info(`Trying OpenAPI at: ${url}`);
        
        const response = await axios.get(url, {
          headers: this.getAuthHeaders(backend)
        });

        return this.parseOpenAPI(backend.name, response.data);
      } catch (error) {
        // Continue to next path
        logger.debug(`Failed to fetch from ${path}: ${error}`);
      }
    }

    // Fallback: return minimal info
    logger.warn(`No OpenAPI spec found for ${backend.name}, using minimal discovery`);
    return {
      backend: backend.name,
      type: 'unknown',
      endpoints: []
    };
  }

  private looksLikeOpenApiSpecUrl(url: string): boolean {
    return /openapi\.json$|swagger\.json$|swagger\/v\d+\/swagger\.json$/i.test(url);
  }

  /**
   * Parse OpenAPI specification
   */
  private parseOpenAPI(backendName: string, spec: any): DiscoveredAPI {
    const endpoints: APIEndpoint[] = [];

    if (spec.paths) {
      for (const [path, methods] of Object.entries(spec.paths as Record<string, any>)) {
        for (const [method, details] of Object.entries(methods)) {
          if (typeof details === 'object' && details !== null) {
            const detailsObj = details as any;
            endpoints.push({
              path,
              method: method.toUpperCase(),
              description: detailsObj.summary || detailsObj.description,
              parameters: detailsObj.parameters?.map((p: any) => ({
                name: p.name,
                type: p.schema?.type || 'string',
                required: p.required || false,
                description: p.description
              })),
              responses: detailsObj.responses
            });
          }
        }
      }
    }

    logger.info(`Discovered ${endpoints.length} endpoints from OpenAPI spec`);

    return {
      backend: backendName,
      type: 'openapi',
      version: spec.openapi || spec.swagger,
      endpoints,
      schema: spec
    };
  }

  /**
   * Discover GraphQL API via introspection
   */
  private async discoverGraphQL(backend: Backend): Promise<DiscoveredAPI> {
    logger.info(`Discovering GraphQL API: ${backend.url}`);

    const introspectionQuery = `
      {
        __schema {
          queryType { name }
          mutationType { name }
          types {
            name
            kind
            description
            fields {
              name
              description
              args {
                name
                type { name }
              }
            }
          }
        }
      }
    `;

    try {
      const response = await axios.post(backend.url, 
        { query: introspectionQuery },
        {
          headers: {
            'Content-Type': 'application/json',
            ...this.getAuthHeaders(backend)
          }
        }
      );

      const result = response.data;
      const schema = result.data.__schema;

      const endpoints: APIEndpoint[] = [];
      
      // Convert GraphQL schema to endpoints
      for (const type of schema.types) {
        if (type.fields) {
          for (const field of type.fields) {
            endpoints.push({
              path: `/${type.name}.${field.name}`,
              method: 'POST',
              description: field.description,
              parameters: field.args?.map((arg: any) => ({
                name: arg.name,
                type: arg.type.name || 'unknown',
                required: true,
                description: ''
              }))
            });
          }
        }
      }

      logger.info(`Discovered ${endpoints.length} GraphQL operations`);

      return {
        backend: backend.name,
        type: 'graphql',
        endpoints,
        schema: result.data
      };
    } catch (error) {
      logger.error(`GraphQL discovery failed: ${error}`);
      throw error;
    }
  }

  /**
   * Discover OData API via $metadata
   */
  private async discoverOData(backend: Backend): Promise<DiscoveredAPI> {
    logger.info(`Discovering OData API: ${backend.url}`);

    try {
      const metadataUrl = new URL('$metadata', backend.url).toString();
      const response = await axios.get(metadataUrl, {
        headers: this.getAuthHeaders(backend)
      });

      const metadata = response.data;
      
      // Parse OData metadata XML to JSON
      const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '@_'
      });
      const metadataJson = parser.parse(metadata);
      
      // Parse endpoint summary (simplified)
      const endpoints = this.parseODataMetadata(metadata);

      logger.info(`Discovered ${endpoints.length} OData entity sets`);

      return {
        backend: backend.name,
        type: 'odata',
        endpoints,
        schema: metadataJson // Return parsed JSON for code generation
      };
    } catch (error) {
      logger.error(`OData discovery failed: ${error}`);
      throw error;
    }
  }

  /**
   * Simple OData metadata parser
   */
  private parseODataMetadata(metadata: string): APIEndpoint[] {
    const endpoints: APIEndpoint[] = [];
    
    // Extract EntitySet names (simplified regex)
    const entitySetRegex = /<EntitySet\s+Name="([^"]+)"/g;
    let match;
    
    while ((match = entitySetRegex.exec(metadata)) !== null) {
      const entityName = match[1];
      endpoints.push({
        path: `/${entityName}`,
        method: 'GET',
        description: `OData entity set: ${entityName}`
      });
    }

    return endpoints;
  }

  /**
   * Discover Azure Functions API
   */
  private async discoverAzureFunctions(backend: Backend): Promise<DiscoveredAPI> {
    logger.info(`Discovering Azure Functions: ${backend.url}`);

    // Azure Functions typically expose a list endpoint
    // This is a placeholder - adjust based on your actual Azure Functions setup
    return {
      backend: backend.name,
      type: 'unknown',
      endpoints: [
        {
          path: '/documents/analyze',
          method: 'POST',
          description: 'Analyze document with Document Intelligence'
        },
        {
          path: '/documents/search',
          method: 'POST',
          description: 'Search documents in RAG system'
        }
      ]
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
