import { RagClient } from '../clients/rag-client.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('RagTools');

export function createRagTools(client: RagClient) {
  return {
    rag_search_knowledge: {
      description: 'Search the Matelio Cortex knowledge base for solutions to a problem. Returns matching documents with confidence scores. Use this FIRST before trying Matelio Helix AI-based solutions.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          query: {
            type: 'string',
            description: 'Search query describing the problem (e.g., "VPN connection fails after Windows update")'
          },
          top: {
            type: 'number',
            description: 'Max results (default: 5)'
          }
        },
        required: ['query']
      },
      handler: async (args: any) => {
        const response = await client.searchKnowledge(args.query, args.top || 5);
        const hasGoodMatch = client.hasHighConfidence(response.results);
        const bestMatch = client.getBestMatch(response.results);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              query: response.query,
              totalResults: response.totalResults,
              hasHighConfidenceMatch: hasGoodMatch,
              bestMatch: bestMatch ? {
                content: bestMatch.content,
                score: bestMatch.score,
                source: bestMatch.metadata.source,
                ticketKey: bestMatch.metadata.ticketKey
              } : null,
              allResults: response.results.map(r => ({
                content: r.content.substring(0, 500),
                score: r.score,
                source: r.metadata.source,
                ticketKey: r.metadata.ticketKey
              }))
            }, null, 2)
          }]
        };
      }
    },

    rag_index_solution: {
      description: 'Index a solved ticket solution into the Matelio Cortex knowledge base. Use this when a ticket is resolved to build up the knowledge base for future auto-resolution.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          ticketKey: {
            type: 'string',
            description: 'Jira ticket key (e.g., SUPPORT-123)'
          },
          summary: {
            type: 'string',
            description: 'Ticket summary/title'
          },
          problem: {
            type: 'string',
            description: 'Description of the problem'
          },
          solution: {
            type: 'string',
            description: 'The verified solution that resolved the ticket'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Labels/categories for this solution'
          }
        },
        required: ['ticketKey', 'summary', 'problem', 'solution']
      },
      handler: async (args: any) => {
        const success = await client.indexSolution({
          ticketKey: args.ticketKey,
          summary: args.summary,
          problem: args.problem,
          solution: args.solution,
          labels: args.labels || []
        });

        return {
          content: [{
            type: 'text',
            text: success
              ? `Solution for ${args.ticketKey} indexed successfully in Matelio Cortex`
              : `Failed to index solution for ${args.ticketKey}`
          }]
        };
      }
    },

    rag_check_confidence: {
      description: 'Check if a Matelio Cortex search result has high enough confidence for automatic response (without human review). Returns whether the result can be used for auto-response.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          query: {
            type: 'string',
            description: 'The problem description to check against Matelio Cortex knowledge base'
          }
        },
        required: ['query']
      },
      handler: async (args: any) => {
        const response = await client.searchKnowledge(args.query, 3);
        const bestMatch = client.getBestMatch(response.results);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              canAutoRespond: !!bestMatch,
              confidenceThreshold: (client as any).__proto__.constructor.name === 'RagClient'
                ? 'configured in .env'
                : '0.85',
              bestScore: response.results[0]?.score || 0,
              recommendation: bestMatch
                ? 'HIGH CONFIDENCE: Auto-respond to ticket with this solution'
                : 'LOW CONFIDENCE: Escalate to AI generation + HITL review',
              solution: bestMatch?.content || null
            }, null, 2)
          }]
        };
      }
    }
  };
}
