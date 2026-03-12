import { JiraClient } from '../clients/jira-client.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('JiraTools');

export function createJiraTools(client: JiraClient) {
  return {
    jira_search_tickets: {
      description: 'Search for Jira tickets using JQL query. Use this to find open tickets, similar tickets, or tickets by label/status/project.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          jql: {
            type: 'string',
            description: 'JQL query string (e.g., "project = SUPPORT AND status = \'To Do\'")'
          },
          maxResults: {
            type: 'number',
            description: 'Max results to return (default: 10)'
          }
        },
        required: ['jql']
      },
      handler: async (args: any) => {
        const result = await client.searchIssues(args.jql, args.maxResults || 10);
        const simplified = result.issues.map(i => JiraClient.simplifyIssue(i));
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ total: result.total, issues: simplified }, null, 2)
          }]
        };
      }
    },

    jira_get_open_tickets: {
      description: 'Get all open tickets (status "To Do") from the configured Jira project. Use this as the starting point to find new tickets that need processing.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          projectKey: {
            type: 'string',
            description: 'Jira project key (default: from config)'
          },
          maxResults: {
            type: 'number',
            description: 'Max results (default: 10)'
          }
        }
      },
      handler: async (args: any) => {
        const issues = await client.getOpenTickets(args.projectKey, args.maxResults || 10);
        const simplified = issues.map(i => JiraClient.simplifyIssue(i));
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ count: simplified.length, tickets: simplified }, null, 2)
          }]
        };
      }
    },

    jira_get_ticket: {
      description: 'Get full details of a single Jira ticket by its key (e.g., SUPPORT-123)',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key (e.g., SUPPORT-123)'
          }
        },
        required: ['issueKey']
      },
      handler: async (args: any) => {
        const issue = await client.getIssue(args.issueKey);
        const simplified = JiraClient.simplifyIssue(issue);
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(simplified, null, 2)
          }]
        };
      }
    },

    jira_get_comments: {
      description: 'Get all comments on a Jira ticket. Use this to find resolution hints from previously resolved tickets.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key'
          },
          maxResults: {
            type: 'number',
            description: 'Max comments to return (default: 20)'
          }
        },
        required: ['issueKey']
      },
      handler: async (args: any) => {
        const comments = await client.getComments(args.issueKey, args.maxResults || 20);
        const simplified = comments.map(c => ({
          id: c.id,
          author: c.author?.displayName,
          text: JiraClient.extractTextFromAdf(c.body),
          created: c.created
        }));
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ issueKey: args.issueKey, count: simplified.length, comments: simplified }, null, 2)
          }]
        };
      }
    },

    jira_add_comment: {
      description: 'Add a comment to a Jira ticket. Use this to post AI-generated resolution suggestions or status updates.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key'
          },
          comment: {
            type: 'string',
            description: 'Comment text to post'
          }
        },
        required: ['issueKey', 'comment']
      },
      handler: async (args: any) => {
        const result = await client.addComment(args.issueKey, args.comment);
        return {
          content: [{
            type: 'text',
            text: `Comment added to ${args.issueKey} (ID: ${result.id})`
          }]
        };
      }
    },

    jira_update_ticket: {
      description: 'Update a Jira ticket fields: labels, priority, summary, description, or assignee.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'New labels to set'
          },
          priority: {
            type: 'string',
            description: 'Priority ID (1=Highest, 2=High, 3=Medium, 4=Low, 5=Lowest)'
          },
          summary: {
            type: 'string',
            description: 'New summary'
          },
          description: {
            type: 'string',
            description: 'New description'
          }
        },
        required: ['issueKey']
      },
      handler: async (args: any) => {
        await client.updateIssue(args.issueKey, {
          labels: args.labels,
          priority: args.priority,
          summary: args.summary,
          description: args.description
        });
        return {
          content: [{
            type: 'text',
            text: `Ticket ${args.issueKey} updated successfully`
          }]
        };
      }
    },

    jira_transition_ticket: {
      description: 'Change the status of a Jira ticket (e.g., "To Do" → "In Progress" → "Done")',
      inputSchema: {
        type: 'object' as const,
        properties: {
          issueKey: {
            type: 'string',
            description: 'Jira issue key'
          },
          status: {
            type: 'string',
            description: 'Target status name (e.g., "In Progress", "Done", "Waiting for Customer")'
          }
        },
        required: ['issueKey', 'status']
      },
      handler: async (args: any) => {
        await client.transitionIssue(args.issueKey, args.status);
        return {
          content: [{
            type: 'text',
            text: `Ticket ${args.issueKey} transitioned to "${args.status}"`
          }]
        };
      }
    },

    jira_find_similar_resolved: {
      description: 'Find similar resolved/closed tickets based on labels. Use this to find past solutions for similar problems.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Labels to search for'
          },
          excludeKey: {
            type: 'string',
            description: 'Issue key to exclude from results'
          },
          maxResults: {
            type: 'number',
            description: 'Max results (default: 10)'
          }
        },
        required: ['labels']
      },
      handler: async (args: any) => {
        const issues = await client.getSimilarResolvedTickets(
          args.labels, args.excludeKey, args.maxResults || 10
        );
        const simplified = issues.map(i => JiraClient.simplifyIssue(i));
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ count: simplified.length, resolvedTickets: simplified }, null, 2)
          }]
        };
      }
    }
  };
}
