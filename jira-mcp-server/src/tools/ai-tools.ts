import { AzureAiClient } from '../clients/azure-ai-client.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('AiTools');

export function createAiTools(client: AzureAiClient) {
  return {
    ai_triage_ticket: {
      description: 'Use Matelio Helix to triage a Jira ticket: classify with labels, set priority, and rewrite summary/description professionally. Use this when Matelio Cortex has no direct match.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key'
          },
          summary: {
            type: 'string',
            description: 'Current ticket summary'
          },
          description: {
            type: 'string',
            description: 'Current ticket description'
          },
          reporter: {
            type: 'string',
            description: 'Name of the person who reported the ticket'
          },
          created: {
            type: 'string',
            description: 'Creation date'
          }
        },
        required: ['issueKey', 'summary', 'description']
      },
      handler: async (args: any) => {
        const result = await client.triageTicket({
          key: args.issueKey,
          summary: args.summary,
          description: args.description,
          reporter: args.reporter || 'Unknown',
          created: args.created || new Date().toISOString()
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              issueKey: args.issueKey,
              triage: result,
              note: 'Apply these changes with jira_update_ticket tool'
            }, null, 2)
          }]
        };
      }
    },

    ai_suggest_resolution: {
      description: 'Use AI to generate a resolution suggestion based on similar resolved tickets. This should be sent to HITL review before posting to the ticket.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Current ticket key'
          },
          summary: {
            type: 'string',
            description: 'Current ticket summary'
          },
          description: {
            type: 'string',
            description: 'Current ticket description'
          },
          reporter: {
            type: 'string',
            description: 'Reporter name'
          },
          resolvedTickets: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                summary: { type: 'string' },
                resolution: { type: 'string' }
              }
            },
            description: 'Array of similar resolved tickets with their resolutions'
          }
        },
        required: ['issueKey', 'summary', 'description', 'resolvedTickets']
      },
      handler: async (args: any) => {
        const suggestion = await client.suggestResolution(
          {
            key: args.issueKey,
            summary: args.summary,
            description: args.description,
            reporter: args.reporter || 'User'
          },
          args.resolvedTickets || []
        );

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              issueKey: args.issueKey,
              suggestion,
              requiresHitlApproval: true,
              note: 'This suggestion MUST be reviewed by a human (HITL) before posting. Use hitl_request_approval tool next.'
            }, null, 2)
          }]
        };
      }
    },

    ai_generate_response: {
      description: 'Generate a free-form AI response for a support ticket. Use this when no similar resolved tickets exist and the AI should attempt to solve the problem from general knowledge.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Ticket key'
          },
          summary: {
            type: 'string',
            description: 'Ticket summary'
          },
          description: {
            type: 'string',
            description: 'Full problem description'
          },
          context: {
            type: 'string',
            description: 'Additional context (e.g., Matelio Cortex results with low confidence)'
          }
        },
        required: ['issueKey', 'summary', 'description']
      },
      handler: async (args: any) => {
        const contextInfo = args.context ? `\n\nZusaetzlicher Kontext:\n${args.context}` : '';

        const response = await client.chat([
          {
            role: 'system',
            content: 'Du bist ein freundlicher IT-Support-Assistent. Erstelle einen hilfreichen Loesungsvorschlag fuer das gemeldete Problem. Halte es einfach und verstaendlich. Strukturiere die Antwort mit nummerierten Schritten. Unterschreibe nicht.'
          },
          {
            role: 'user',
            content: `Ticket: ${args.issueKey}\nProblem: ${args.summary}\n\n${args.description}${contextInfo}`
          }
        ], { temperature: 0.5, maxTokens: 1500 });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              issueKey: args.issueKey,
              response: response.text,
              tokensUsed: response.usage.totalTokens,
              requiresHitlApproval: true,
              note: 'AI-generated response. MUST be reviewed by human (HITL) before posting.'
            }, null, 2)
          }]
        };
      }
    }
  };
}
