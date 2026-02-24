import { z } from 'zod';
import { BackendRegistry, Backend } from '../services/backend-registry.js';
import { APIDiscoveryService } from '../services/api-discovery.js';
import { DynamicToolGenerator } from './dynamic-tools.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('BackendTools');

export function createBackendManagementTools(registry: BackendRegistry, discovery: APIDiscoveryService, toolGenerator: DynamicToolGenerator) {
    return {
        add_backend: {
            description: 'Add a new API backend by discovering its OpenAPI/Swagger specification',
            inputSchema: z.object({
                name: z.string().describe('Name of the backend (e.g., "SAP API", "Customer API")'),
                openApiUrl: z.string().url().describe('URL to the OpenAPI/Swagger specification'),
                authType: z.enum(['none', 'apiKey', 'bearer', 'basic', 'oauth2']).optional().describe('Authentication type'),
                authConfig: z.record(z.string()).optional().describe('Authentication configuration (e.g., {apiKey: "xxx"})')
            }),
            handler: async (args: { name: string; openApiUrl: string; authType?: string; authConfig?: Record<string, string> }) => {
                try {
                    logger.info(`[AddBackend] Discovering API: ${args.name} from ${args.openApiUrl}`);

                    // Discover API
                    const api = await discovery.discoverAPI(args.openApiUrl);

                    // Generate backend ID
                    const backendId = BackendRegistry.generateId(args.name);

                    // Check if already exists
                    if (registry.hasBackend(backendId)) {
                        return {
                            success: false,
                            error: `Backend with ID '${backendId}' already exists. Use update_backend or choose a different name.`
                        };
                    }

                    // Generate tools
                    const tools = toolGenerator.generateTools(api, backendId);

                    // Create backend entry
                    const backend: Backend = {
                        id: backendId,
                        name: args.name,
                        type: 'openapi',
                        apiUrl: api.baseUrl,
                        openApiUrl: args.openApiUrl,
                        description: api.description,
                        auth: args.authType && args.authType !== 'none' ? {
                            type: args.authType as any,
                            config: args.authConfig || {}
                        } : undefined,
                        enabled: true,
                        toolsGenerated: tools.length,
                        lastUpdated: new Date().toISOString(),
                        metadata: {
                            title: api.title,
                            version: api.version,
                            endpoints: api.endpoints.length
                        }
                    };

                    // Add to registry
                    await registry.addBackend(backend);

                    logger.info(`[AddBackend] Successfully added backend: ${backendId} with ${tools.length} tools`);

                    return {
                        success: true,
                        backend: {
                            id: backend.id,
                            name: backend.name,
                            apiUrl: backend.apiUrl,
                            toolsGenerated: backend.toolsGenerated,
                            endpoints: api.endpoints.length
                        },
                        message: `Backend '${args.name}' added successfully with ${tools.length} tools generated from ${api.endpoints.length} endpoints.`
                    };
                } catch (error: any) {
                    logger.error(`[AddBackend] Failed: ${error.message}`);
                    return {
                        success: false,
                        error: error.message
                    };
                }
            }
        },

        list_backends: {
            description: 'List all configured API backends',
            inputSchema: z.object({
                includeDisabled: z.boolean().optional().describe('Include disabled backends in the list')
            }),
            handler: async (args: { includeDisabled?: boolean }) => {
                const backends = args.includeDisabled 
                    ? registry.getAllBackends()
                    : registry.getEnabledBackends();

                return {
                    success: true,
                    count: backends.length,
                    backends: backends.map(b => ({
                        id: b.id,
                        name: b.name,
                        type: b.type,
                        apiUrl: b.apiUrl,
                        enabled: b.enabled,
                        toolsGenerated: b.toolsGenerated,
                        lastUpdated: b.lastUpdated,
                        description: b.description
                    }))
                };
            }
        },

        get_backend: {
            description: 'Get detailed information about a specific backend',
            inputSchema: z.object({
                backendId: z.string().describe('ID of the backend to retrieve')
            }),
            handler: async (args: { backendId: string }) => {
                const backend = registry.getBackend(args.backendId);

                if (!backend) {
                    return {
                        success: false,
                        error: `Backend '${args.backendId}' not found`
                    };
                }

                return {
                    success: true,
                    backend
                };
            }
        },

        remove_backend: {
            description: 'Remove a configured API backend',
            inputSchema: z.object({
                backendId: z.string().describe('ID of the backend to remove')
            }),
            handler: async (args: { backendId: string }) => {
                const existed = await registry.removeBackend(args.backendId);

                if (!existed) {
                    return {
                        success: false,
                        error: `Backend '${args.backendId}' not found`
                    };
                }

                return {
                    success: true,
                    message: `Backend '${args.backendId}' removed successfully`
                };
            }
        },

        enable_backend: {
            description: 'Enable or disable a backend',
            inputSchema: z.object({
                backendId: z.string().describe('ID of the backend'),
                enabled: z.boolean().describe('Whether to enable or disable the backend')
            }),
            handler: async (args: { backendId: string; enabled: boolean }) => {
                const success = await registry.setBackendEnabled(args.backendId, args.enabled);

                if (!success) {
                    return {
                        success: false,
                        error: `Backend '${args.backendId}' not found`
                    };
                }

                return {
                    success: true,
                    message: `Backend '${args.backendId}' ${args.enabled ? 'enabled' : 'disabled'} successfully`
                };
            }
        },

        refresh_backend: {
            description: 'Refresh a backend by re-discovering its API and regenerating tools',
            inputSchema: z.object({
                backendId: z.string().describe('ID of the backend to refresh')
            }),
            handler: async (args: { backendId: string }) => {
                const backend = registry.getBackend(args.backendId);

                if (!backend) {
                    return {
                        success: false,
                        error: `Backend '${args.backendId}' not found`
                    };
                }

                if (!backend.openApiUrl) {
                    return {
                        success: false,
                        error: `Backend '${args.backendId}' does not have an OpenAPI URL`
                    };
                }

                try {
                    logger.info(`[RefreshBackend] Refreshing backend: ${args.backendId}`);

                    // Re-discover API
                    const api = await discovery.discoverAPI(backend.openApiUrl);

                    // Re-generate tools
                    const tools = toolGenerator.generateTools(api, args.backendId);

                    // Update backend
                    backend.apiUrl = api.baseUrl;
                    backend.description = api.description;
                    backend.toolsGenerated = tools.length;
                    backend.lastUpdated = new Date().toISOString();
                    backend.metadata = {
                        ...backend.metadata,
                        title: api.title,
                        version: api.version,
                        endpoints: api.endpoints.length
                    };

                    await registry.addBackend(backend);

                    logger.info(`[RefreshBackend] Successfully refreshed backend: ${args.backendId} with ${tools.length} tools`);

                    return {
                        success: true,
                        message: `Backend '${args.backendId}' refreshed successfully`,
                        toolsGenerated: tools.length,
                        endpoints: api.endpoints.length
                    };
                } catch (error: any) {
                    logger.error(`[RefreshBackend] Failed: ${error.message}`);
                    return {
                        success: false,
                        error: error.message
                    };
                }
            }
        }
    };
}
