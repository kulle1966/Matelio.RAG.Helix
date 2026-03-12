import axios, { AxiosInstance } from 'axios';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('RagClient');

export interface RagSearchResult {
  content: string;
  score: number;
  metadata: {
    source: string;
    ticketKey?: string;
    title?: string;
    [key: string]: any;
  };
}

export interface RagSearchResponse {
  results: RagSearchResult[];
  query: string;
  totalResults: number;
}

export class RagClient {
  private http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      baseURL: config.rag.baseUrl,
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    logger.info(`Matelio Cortex client initialized: ${config.rag.baseUrl}`);
  }

  /**
   * Search the Matelio Cortex knowledge base for solutions
   */
  async searchKnowledge(query: string, top: number = 5): Promise<RagSearchResponse> {
    logger.info(`Cortex search: "${query.substring(0, 80)}..."`);

    try {
      const response = await this.http.post('/search', {
        query,
        top,
        tenantId: config.rag.tenantId
      });

      const results: RagSearchResult[] = response.data.results || response.data.value || [];
      logger.info(`Cortex found ${results.length} results`);

      return {
        results,
        query,
        totalResults: results.length
      };
    } catch (error: any) {
      logger.error('Cortex search failed', error);
      return { results: [], query, totalResults: 0 };
    }
  }

  /**
   * Index a solved ticket solution into the Matelio Cortex knowledge base
   */
  async indexSolution(data: {
    ticketKey: string;
    summary: string;
    problem: string;
    solution: string;
    labels: string[];
  }): Promise<boolean> {
    logger.info(`Indexing solution for ${data.ticketKey}`);

    try {
      const document = {
        tenantId: config.rag.tenantId,
        title: `[${data.ticketKey}] ${data.summary}`,
        content: [
          `# Ticket: ${data.ticketKey}`,
          `## Problem`,
          data.problem,
          `## Loesung / Solution`,
          data.solution,
          `## Labels`,
          data.labels.join(', ')
        ].join('\n\n'),
        metadata: {
          source: 'jira-resolved',
          ticketKey: data.ticketKey,
          labels: data.labels,
          indexedAt: new Date().toISOString()
        }
      };

      await this.http.post('/documents', document);
      logger.info(`Solution for ${data.ticketKey} indexed successfully`);
      return true;
    } catch (error: any) {
      logger.error(`Failed to index solution for ${data.ticketKey}`, error);
      return false;
    }
  }

  /**
   * Check if a Cortex result has high enough confidence for auto-response
   */
  hasHighConfidence(results: RagSearchResult[]): boolean {
    if (results.length === 0) return false;
    return results[0].score >= config.rag.confidenceThreshold;
  }

  /**
   * Get the best matching result if confidence is high enough
   */
  getBestMatch(results: RagSearchResult[]): RagSearchResult | null {
    if (results.length === 0) return null;
    const best = results[0];
    if (best.score >= config.rag.confidenceThreshold) return best;
    return null;
  }
}
