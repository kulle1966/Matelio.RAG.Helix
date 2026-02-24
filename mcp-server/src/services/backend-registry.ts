import { readFile, writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { Logger } from '../utils/logger.js';

const logger = new Logger('BackendRegistry');

export interface Backend {
    id: string;
    name: string;
    type: 'openapi' | 'graphql' | 'custom';
    apiUrl: string;
    openApiUrl?: string;
    description?: string;
    auth?: BackendAuth;
    enabled: boolean;
    toolsGenerated: number;
    lastUpdated: string;
    metadata?: Record<string, any>;
}

export interface BackendAuth {
    type: 'apiKey' | 'bearer' | 'basic' | 'oauth2' | 'none';
    config: Record<string, string>;
}

export class BackendRegistry {
    private backends: Map<string, Backend> = new Map();
    private registryPath: string;

    constructor(registryPath?: string) {
        this.registryPath = registryPath || join(process.cwd(), 'backends.json');
    }

    /**
     * Load backends from file
     */
    async load(): Promise<void> {
        try {
            if (!existsSync(this.registryPath)) {
                logger.info('[Registry] No backends.json found, starting with empty registry');
                return;
            }

            const data = await readFile(this.registryPath, 'utf-8');
            const backends: Backend[] = JSON.parse(data);

            this.backends.clear();
            for (const backend of backends) {
                this.backends.set(backend.id, backend);
            }

            logger.info(`[Registry] Loaded ${this.backends.size} backends`);
        } catch (error) {
            logger.error(`[Registry] Failed to load backends: ${error}`);
            throw error;
        }
    }

    /**
     * Save backends to file
     */
    async save(): Promise<void> {
        try {
            // Ensure directory exists
            const dir = dirname(this.registryPath);
            if (!existsSync(dir)) {
                await mkdir(dir, { recursive: true });
            }

            const backends = Array.from(this.backends.values());
            const data = JSON.stringify(backends, null, 2);

            await writeFile(this.registryPath, data, 'utf-8');
            logger.info(`[Registry] Saved ${backends.length} backends`);
        } catch (error) {
            logger.error(`[Registry] Failed to save backends: ${error}`);
            throw error;
        }
    }

    /**
     * Add or update a backend
     */
    async addBackend(backend: Backend): Promise<void> {
        backend.lastUpdated = new Date().toISOString();
        this.backends.set(backend.id, backend);
        await this.save();
        logger.info(`[Registry] Added/updated backend: ${backend.id} (${backend.name})`);
    }

    /**
     * Remove a backend
     */
    async removeBackend(id: string): Promise<boolean> {
        const existed = this.backends.delete(id);
        if (existed) {
            await this.save();
            logger.info(`[Registry] Removed backend: ${id}`);
        }
        return existed;
    }

    /**
     * Get a backend by ID
     */
    getBackend(id: string): Backend | undefined {
        return this.backends.get(id);
    }

    /**
     * Get all backends
     */
    getAllBackends(): Backend[] {
        return Array.from(this.backends.values());
    }

    /**
     * Get enabled backends
     */
    getEnabledBackends(): Backend[] {
        return this.getAllBackends().filter(b => b.enabled);
    }

    /**
     * Update backend enabled status
     */
    async setBackendEnabled(id: string, enabled: boolean): Promise<boolean> {
        const backend = this.backends.get(id);
        if (!backend) {
            return false;
        }

        backend.enabled = enabled;
        backend.lastUpdated = new Date().toISOString();
        await this.save();

        logger.info(`[Registry] Backend ${id} ${enabled ? 'enabled' : 'disabled'}`);
        return true;
    }

    /**
     * Update backend tools count
     */
    async updateToolsCount(id: string, count: number): Promise<void> {
        const backend = this.backends.get(id);
        if (!backend) {
            return;
        }

        backend.toolsGenerated = count;
        backend.lastUpdated = new Date().toISOString();
        await this.save();
    }

    /**
     * Check if backend exists
     */
    hasBackend(id: string): boolean {
        return this.backends.has(id);
    }

    /**
     * Generate unique backend ID from name
     */
    static generateId(name: string): string {
        return name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '');
    }
}
