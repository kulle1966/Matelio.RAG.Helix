import { z } from 'zod';
import { BackendRegistry, Backend } from '../services/backend-registry';
import { APIDiscoveryService, DiscoveredAPI } from '../services/api-discovery';
import { DynamicToolGenerator } from './dynamic-tools';
import { Logger } from '../utils/logger';

const logger = new Logger('BackendTools');

/**
 * Create backend management tools for MCP
 */
export function createBackendManagementTools(registry: BackendRegistry) {
  return {
    add_backend: {
      description: 'Add a new API backend by discovering its capabilities (OpenAPI, GraphQL, OData)',
      inputSchema: z.object({
        name: z.string().describe('Name of the backend (e.g., "sap_api")'),
        openApiUrl: z.string().url().optional().describe('URL to OpenAPI/Swagger spec'),
        baseUrl: z.string().url().optional().describe('Base URL for manual config'),
        authType: z.enum(['none', 'apiKey', 'bearer', 'basic']).default('none'),
        authConfig: z.record(z.string()).optional().describe('Auth credentials')
      }),
      handler: async (args: { 
        name: string; 
        openApiUrl?: string; 
        baseUrl?: string;
        authType?: 'none' | 'apiKey' | 'bearer' | 'basic';
        authConfig?: Record<string, string>;
      }) => {
        try {
          logger.info(`[AddBackend] Discovering API for: ${args.name}`);

          // Discover API
          const discovery = new APIDiscoveryService();
          let api: DiscoveredAPI;

          if (args.openApiUrl) {
            // Fetch and parse OpenAPI spec
            const response = await fetch(args.openApiUrl);
            if (!response.ok) {
              throw new Error(`Failed to fetch OpenAPI spec: ${response.statusText}`);
            }
            const spec = await response.json();
            api = await discovery['parseOpenAPI'](args.name, spec);
          } else if (args.baseUrl) {
            // Try auto-discovery
            const tempBackend: Backend = {
              name: args.name,
              displayName: args.name,
              type: 'rest',
              url: args.baseUrl,
              auth: args.authType ? {
                type: args.authType,
                config: args.authConfig
              } : undefined,
              enabled: true
            };
            api = await discovery.discoverAPI(tempBackend);
          } else {
            throw new Error('Either openApiUrl or baseUrl must be provided');
          }

          // Register backend
          registry.register({
            name: args.name,
            displayName: api.backend,
            type: 'rest',
            url: args.baseUrl || args.openApiUrl || '',
            openApiUrl: args.openApiUrl,
            auth: args.authType ? {
              type: args.authType,
              config: args.authConfig
            } : undefined,
            enabled: true,
            tools: api.endpoints.map(e => `${e.method.toLowerCase()}_${e.path.replace(/\//g, '_')}`)
          });

          logger.info(`Backend ${args.name} registered with ${api.endpoints.length} endpoints`);

          return {
            success: true,
            backend: args.name,
            endpoints: api.endpoints.length,
            discovered: api.endpoints.map(e => ({
              path: e.path,
              method: e.method,
              description: e.description
            }))
          };
        } catch (error: any) {
          logger.error(`Failed to add backend: ${error.message}`);
          return {
            success: false,
            error: error.message
          };
        }
      }
    },

    list_backends: {
      description: 'List all registered backends',
      inputSchema: z.object({
        enabled: z.boolean().optional().describe('Filter by enabled status')
      }),
      handler: async (args: { enabled?: boolean }) => {
        const backends = args.enabled !== undefined
          ? registry.getAll().filter(b => b.enabled === args.enabled)
          : registry.getAll();

        return {
          total: backends.length,
          backends: backends.map(b => ({
            name: b.name,
            displayName: b.displayName,
            type: b.type,
            url: b.url,
            enabled: b.enabled,
            tools: b.tools?.length || 0
          }))
        };
      }
    },

    get_backend: {
      description: 'Get detailed information about a specific backend',
      inputSchema: z.object({
        name: z.string().describe('Backend name')
      }),
      handler: async (args: { name: string }) => {
        const backend = registry.get(args.name);
        if (!backend) {
          return {
            success: false,
            error: `Backend ${args.name} not found`
          };
        }

        return {
          success: true,
          backend: {
            name: backend.name,
            displayName: backend.displayName,
            type: backend.type,
            url: backend.url,
            enabled: backend.enabled,
            auth: backend.auth ? {
              type: backend.auth.type
            } : undefined,
            tools: backend.tools || [],
            discovered: backend.discovered,
            discoveredAt: backend.discoveredAt
          }
        };
      }
    },

    enable_backend: {
      description: 'Enable or disable a backend',
      inputSchema: z.object({
        name: z.string().describe('Backend name'),
        enabled: z.boolean().describe('Whether to enable or disable')
      }),
      handler: async (args: { name: string; enabled: boolean }) => {
        try {
          registry.setEnabled(args.name, args.enabled);
          return {
            success: true,
            backend: args.name,
            enabled: args.enabled
          };
        } catch (error: any) {
          return {
            success: false,
            error: error.message
          };
        }
      }
    },

    remove_backend: {
      description: 'Remove a backend from the registry',
      inputSchema: z.object({
        name: z.string().describe('Backend name')
      }),
      handler: async (args: { name: string }) => {
        const result = registry.unregister(args.name);
        return {
          success: result,
          message: result 
            ? `Backend ${args.name} removed successfully`
            : `Backend ${args.name} not found`
        };
      }
    },

    test_backend: {
      description: 'Test connection to a backend',
      inputSchema: z.object({
        name: z.string().describe('Backend name')
      }),
      handler: async (args: { name: string }) => {
        const backend = registry.get(args.name);
        if (!backend) {
          return {
            success: false,
            error: `Backend ${args.name} not found`
          };
        }

        try {
          const startTime = Date.now();
          const response = await fetch(backend.url, {
            method: 'HEAD',
            signal: AbortSignal.timeout(5000)
          });
          const duration = Date.now() - startTime;

          return {
            success: response.ok,
            backend: args.name,
            status: response.status,
            statusText: response.statusText,
            duration: `${duration}ms`,
            reachable: true
          };
        } catch (error: any) {
          return {
            success: false,
            backend: args.name,
            reachable: false,
            error: error.message
          };
        }
      }
    },

    backend_stats: {
      description: 'Get statistics about registered backends',
      inputSchema: z.object({}),
      handler: async () => {
        return registry.getStats();
      }
    }
  };
}
