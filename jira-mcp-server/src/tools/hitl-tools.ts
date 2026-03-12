import axios from 'axios';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('HitlTools');

/**
 * In-memory store for pending HITL approvals.
 * In production, use a database or n8n wait node.
 */
const pendingApprovals = new Map<string, {
  ticketKey: string;
  suggestion: string;
  requestedAt: Date;
  status: 'pending' | 'approved' | 'rejected';
  reviewerComment?: string;
}>();

export function createHitlTools() {
  return {
    hitl_request_approval: {
      description: 'Send an AI-generated response to a human reviewer for approval via Microsoft Teams. The response will NOT be posted to Jira until a human approves it. Use this for all AI-generated content before posting.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          ticketKey: {
            type: 'string',
            description: 'Jira ticket key'
          },
          ticketSummary: {
            type: 'string',
            description: 'Ticket summary for context'
          },
          suggestedResponse: {
            type: 'string',
            description: 'The AI-generated response to be reviewed'
          },
          confidence: {
            type: 'string',
            description: 'Confidence level: "high" (from Matelio Cortex), "medium" (from similar tickets), "low" (Matelio Helix generated)'
          }
        },
        required: ['ticketKey', 'suggestedResponse']
      },
      handler: async (args: any) => {
        const approvalId = `hitl-${args.ticketKey}-${Date.now()}`;

        // Store pending approval
        pendingApprovals.set(approvalId, {
          ticketKey: args.ticketKey,
          suggestion: args.suggestedResponse,
          requestedAt: new Date(),
          status: 'pending'
        });

        // Send Teams notification with Adaptive Card
        if (config.teams.webhookUrl) {
          try {
            await sendTeamsApprovalCard(
              args.ticketKey,
              args.ticketSummary || args.ticketKey,
              args.suggestedResponse,
              args.confidence || 'medium',
              approvalId
            );
            logger.info(`HITL approval request sent to Teams for ${args.ticketKey}`);
          } catch (error: any) {
            logger.error('Failed to send Teams notification', error);
          }
        }

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              approvalId,
              ticketKey: args.ticketKey,
              status: 'pending',
              message: `HITL approval request created. Waiting for human review via Teams.`,
              timeoutMinutes: config.hitl.timeoutMinutes,
              note: 'Check status with hitl_check_approval tool. Do NOT post the response until approved.'
            }, null, 2)
          }]
        };
      }
    },

    hitl_check_approval: {
      description: 'Check the status of a pending HITL approval request. Returns whether the human reviewer has approved or rejected the AI response.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          approvalId: {
            type: 'string',
            description: 'The approval ID returned by hitl_request_approval'
          }
        },
        required: ['approvalId']
      },
      handler: async (args: any) => {
        const approval = pendingApprovals.get(args.approvalId);

        if (!approval) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({ error: 'Approval not found', approvalId: args.approvalId }, null, 2)
            }]
          };
        }

        // Check timeout
        const elapsed = Date.now() - approval.requestedAt.getTime();
        const timeoutMs = config.hitl.timeoutMinutes * 60 * 1000;
        const isTimedOut = elapsed > timeoutMs;

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              approvalId: args.approvalId,
              ticketKey: approval.ticketKey,
              status: isTimedOut ? 'timed_out' : approval.status,
              reviewerComment: approval.reviewerComment,
              elapsedMinutes: Math.floor(elapsed / 60000),
              timeoutMinutes: config.hitl.timeoutMinutes,
              nextAction: approval.status === 'approved'
                ? 'Post the response to Jira with jira_add_comment and index in Cortex with rag_index_solution'
                : approval.status === 'rejected'
                  ? 'Do NOT post. Escalate to manual handling.'
                  : isTimedOut
                    ? 'Timed out. Escalate to manual handling.'
                    : 'Still waiting for human review. Check again later.'
            }, null, 2)
          }]
        };
      }
    },

    hitl_simulate_approval: {
      description: 'Simulate a human approval or rejection (for testing). In production, this comes via Teams webhook callback.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          approvalId: {
            type: 'string',
            description: 'The approval ID'
          },
          decision: {
            type: 'string',
            description: '"approved" or "rejected"'
          },
          comment: {
            type: 'string',
            description: 'Reviewer comment'
          }
        },
        required: ['approvalId', 'decision']
      },
      handler: async (args: any) => {
        const approval = pendingApprovals.get(args.approvalId);
        if (!approval) {
          return {
            content: [{
              type: 'text',
              text: `Approval ${args.approvalId} not found`
            }]
          };
        }

        approval.status = args.decision === 'approved' ? 'approved' : 'rejected';
        approval.reviewerComment = args.comment;

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              approvalId: args.approvalId,
              ticketKey: approval.ticketKey,
              decision: approval.status,
              comment: approval.reviewerComment,
              nextAction: approval.status === 'approved'
                ? 'Post response with jira_add_comment, then index in Cortex with rag_index_solution'
                : 'Escalate to manual handling'
            }, null, 2)
          }]
        };
      }
    },

    hitl_list_pending: {
      description: 'List all pending HITL approval requests that are waiting for human review.',
      inputSchema: {
        type: 'object' as const,
        properties: {}
      },
      handler: async () => {
        const pending: any[] = [];
        pendingApprovals.forEach((value, key) => {
          pending.push({
            approvalId: key,
            ticketKey: value.ticketKey,
            status: value.status,
            requestedAt: value.requestedAt.toISOString(),
            elapsedMinutes: Math.floor((Date.now() - value.requestedAt.getTime()) / 60000)
          });
        });

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ total: pending.length, approvals: pending }, null, 2)
          }]
        };
      }
    }
  };
}

/**
 * Send an Adaptive Card to Teams for HITL approval
 */
async function sendTeamsApprovalCard(
  ticketKey: string,
  ticketSummary: string,
  suggestion: string,
  confidence: string,
  approvalId: string
): Promise<void> {
  const confidenceColor = confidence === 'high' ? 'good' : confidence === 'medium' ? 'warning' : 'attention';

  const card = {
    type: 'message',
    attachments: [{
      contentType: 'application/vnd.microsoft.card.adaptive',
      content: {
        '$schema': 'http://adaptivecards.io/schemas/adaptive-card.json',
        type: 'AdaptiveCard',
        version: '1.4',
        body: [
          {
            type: 'TextBlock',
            text: `🤖 KI-Loesungsvorschlag: ${ticketKey}`,
            weight: 'bolder',
            size: 'large'
          },
          {
            type: 'TextBlock',
            text: ticketSummary,
            wrap: true,
            weight: 'bolder'
          },
          {
            type: 'FactSet',
            facts: [
              { title: 'Ticket:', value: ticketKey },
              { title: 'Confidence:', value: confidence.toUpperCase() },
              { title: 'Approval ID:', value: approvalId }
            ]
          },
          {
            type: 'TextBlock',
            text: 'Vorgeschlagene Antwort:',
            weight: 'bolder',
            spacing: 'medium'
          },
          {
            type: 'TextBlock',
            text: suggestion.substring(0, 1000),
            wrap: true,
            color: confidenceColor
          }
        ],
        actions: [
          {
            type: 'Action.Submit',
            title: '✅ Genehmigen / Approve',
            data: { action: 'approve', approvalId, ticketKey }
          },
          {
            type: 'Action.Submit',
            title: '❌ Ablehnen / Reject',
            data: { action: 'reject', approvalId, ticketKey }
          },
          {
            type: 'Action.OpenUrl',
            title: '🔗 Ticket oeffnen',
            url: `${config.jira.baseUrl}/browse/${ticketKey}`
          }
        ]
      }
    }]
  };

  await axios.post(config.teams.webhookUrl, card, {
    headers: { 'Content-Type': 'application/json' }
  });
}
