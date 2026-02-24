import { z } from 'zod';
import { Logger } from '../utils/logger';

const logger = new Logger('BackendRegistry');

/**
 * Backend configuration schema
 */
export const BackendConfigSchema = z
  .object({
    name: z.string().describe('Unique backend identifier'),
    displayName: z.string().optional().describe('Human-readable name'),
    type: z
      .enum(['rest', 'rest-api', 'graphql', 'odata', 'azure-functions'])
      .describe('Backend type'),
    url: z.string().url().describe('Base URL of the backend'),
    openApiUrl: z.string().url().optional().describe('Optional OpenAPI/Swagger specification URL'),
    auth: z
      .object({
        type: z.enum(['none', 'apiKey', 'bearer', 'basic', 'oauth']),
        config: z.record(z.string()).optional()
      })
      .optional()
      .describe('Authentication configuration'),
    enabled: z.boolean().default(true).describe('Whether backend is active'),
    tools: z.array(z.string()).optional().describe('Available tools/operations')
  })
  .transform((config) => ({
    ...config,
    displayName: config.displayName ?? config.name,
    type: config.type === 'rest-api' ? 'rest' : config.type
  }));

export type BackendConfig = z.infer<typeof BackendConfigSchema>;

/**
 * Backend metadata after discovery
 */
export interface Backend extends BackendConfig {
  discovered?: boolean;
  discoveredAt?: Date;
  endpoints?: Record<string, any>;
  schema?: any;
}

/**
 * Registry for managing multiple backend configurations
 */
export class BackendRegistry {
  private backends: Map<string, Backend> = new Map();

  constructor() {
    logger.info('Backend Registry initialized');
  }

  /**
   * Register a new backend
   */
  register(config: BackendConfig): void {
    try {
      // Validate config
      const validated = BackendConfigSchema.parse(config);
      
      if (this.backends.has(validated.name)) {
        logger.warn(`Backend ${validated.name} already registered, updating...`);
      }

      this.backends.set(validated.name, validated);
      logger.info(`Registered backend: ${validated.name} (${validated.type})`);
    } catch (error) {
      logger.error(`Failed to register backend: ${error}`);
      throw error;
    }
  }

  /**
   * Unregister a backend
   */
  unregister(name: string): boolean {
    const result = this.backends.delete(name);
    if (result) {
      logger.info(`Unregistered backend: ${name}`);
    }
    return result;
  }

  /**
   * Get a backend by name
   */
  get(name: string): Backend | undefined {
    return this.backends.get(name);
  }

  /**
   * Get all backends
   */
  getAll(): Backend[] {
    return Array.from(this.backends.values());
  }

  /**
   * Get all enabled backends
   */
  getEnabled(): Backend[] {
    return this.getAll().filter(b => b.enabled);
  }

  /**
   * Get backends by type
   */
  getByType(type: BackendConfig['type']): Backend[] {
    return this.getAll().filter(b => b.type === type);
  }

  /**
   * Check if backend exists
   */
  has(name: string): boolean {
    return this.backends.has(name);
  }

  /**
   * Enable/disable a backend
   */
  setEnabled(name: string, enabled: boolean): void {
    const backend = this.backends.get(name);
    if (backend) {
      backend.enabled = enabled;
      logger.info(`Backend ${name} ${enabled ? 'enabled' : 'disabled'}`);
    }
  }

  /**
   * Update backend configuration
   */
  update(name: string, updates: Partial<BackendConfig>): void {
    const backend = this.backends.get(name);
    if (backend) {
      Object.assign(backend, updates);
      logger.info(`Updated backend: ${name}`);
    } else {
      throw new Error(`Backend ${name} not found`);
    }
  }

  /**
   * Load backends from configuration
   */
  loadFromConfig(backends: BackendConfig[]): void {
    logger.info(`Loading ${backends.length} backends from config...`);
    
    for (const config of backends) {
      try {
        this.register(config);
      } catch (error) {
        logger.error(`Failed to load backend ${config.name}: ${error}`);
      }
    }
    
    logger.info(`Loaded ${this.backends.size} backends successfully`);
  }

  /**
   * Export current configuration
   */
  exportConfig(): BackendConfig[] {
    return this.getAll().map(b => ({
      name: b.name,
      displayName: b.displayName,
      type: b.type,
      url: b.url,
      openApiUrl: b.openApiUrl,
      auth: b.auth,
      enabled: b.enabled,
      tools: b.tools
    }));
  }

  /**
   * Get registry statistics
   */
  getStats() {
    const all = this.getAll();
    return {
      total: all.length,
      enabled: all.filter(b => b.enabled).length,
      disabled: all.filter(b => !b.enabled).length,
      byType: {
        rest: this.getByType('rest').length,
        graphql: this.getByType('graphql').length,
        odata: this.getByType('odata').length,
        'azure-functions': this.getByType('azure-functions').length
      }
    };
  }
}
