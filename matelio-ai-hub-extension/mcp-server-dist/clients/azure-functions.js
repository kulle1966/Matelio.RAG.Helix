import axios from 'axios';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';
const logger = new Logger('AzureFunctionsClient');
export class AzureFunctionsClient {
    client;
    constructor() {
        this.client = axios.create({
            baseURL: config.azureFunctions.baseUrl,
            timeout: 120000, // 2 minutes for large documents
            headers: {
                'Content-Type': 'application/json'
            }
        });
        logger.info(`Initialized with base URL: ${config.azureFunctions.baseUrl}`);
    }
    /**
     * Upload and analyze a document
     */
    async analyzeDocument(fileBuffer, fileName, options = {}) {
        logger.info(`Analyzing document: ${fileName} (${fileBuffer.length} bytes)`);
        const headers = {
            'X-Tenant-Id': options.tenantId || config.azureFunctions.defaultTenant,
            'X-File-Name': encodeURIComponent(fileName),
            'Content-Type': 'application/octet-stream'
        };
        if (options.expectedSchema) {
            headers['X-Expected-Schema'] = encodeURIComponent(JSON.stringify(options.expectedSchema));
            logger.info('Using custom schema');
        }
        try {
            const response = await this.client.post('/analysis/upload', fileBuffer, {
                headers
            });
            logger.info(`Analysis completed: ${response.data.analysisId}`);
            return response.data;
        }
        catch (error) {
            logger.error('Analysis failed', error);
            throw new Error(`Document analysis failed: ${error.message}`);
        }
    }
    /**
     * Search documents using RAG
     */
    async searchDocuments(query, options = {}) {
        logger.info(`Searching for: "${query}"`);
        try {
            const response = await this.client.get('/documents/search', {
                params: {
                    query,
                    tenantId: options.tenantId || config.azureFunctions.defaultTenant,
                    top: options.top || 10
                }
            });
            logger.info(`Found ${response.data.results?.length || 0} results`);
            return response.data;
        }
        catch (error) {
            logger.error('Search failed', error);
            throw new Error(`Document search failed: ${error.message}`);
        }
    }
    /**
     * Get analysis by ID
     */
    async getAnalysis(analysisId, tenantId) {
        logger.info(`Getting analysis: ${analysisId}`);
        try {
            const response = await this.client.get(`/analysis/${analysisId}`, {
                params: {
                    tenantId: tenantId || config.azureFunctions.defaultTenant
                }
            });
            return response.data;
        }
        catch (error) {
            logger.error('Get analysis failed', error);
            throw new Error(`Failed to get analysis: ${error.message}`);
        }
    }
    /**
     * Improve extraction with corrections
     */
    async improveExtraction(analysisId, corrections, options = {}) {
        logger.info(`Improving extraction for analysis: ${analysisId}`);
        try {
            const payload = { ...corrections };
            if (options.expectedSchema) {
                payload.__expectedSchema = options.expectedSchema;
            }
            const response = await this.client.put(`/analysis/${analysisId}/improve`, payload, {
                headers: {
                    'X-Tenant-Id': options.tenantId || config.azureFunctions.defaultTenant
                }
            });
            logger.info('Extraction improved successfully');
            return response.data;
        }
        catch (error) {
            logger.error('Improve extraction failed', error);
            throw new Error(`Failed to improve extraction: ${error.message}`);
        }
    }
}
//# sourceMappingURL=azure-functions.js.map