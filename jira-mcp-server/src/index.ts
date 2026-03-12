#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

import { JiraClient } from './clients/jira-client.js';
import { RagClient } from './clients/rag-client.js';
import { AzureAiClient } from './clients/azure-ai-client.js';

import { createJiraTools } from './tools/jira-tools.js';
import { createRagTools } from './tools/rag-tools.js';
import { createAiTools } from './tools/ai-tools.js';
import { createHitlTools } from './tools/hitl-tools.js';

import { config } from './config.js';
import { Logger } from './utils/logger.js';

const logger = new Logger('MCPServer');

async function main() {
  logger.info('========================================');
  logger.info('  Matelio Nexus – Jira Support Agent');
  logger.info('========================================');
  logger.info(`Jira:           ${config.jira.baseUrl}`);
  logger.info(`Matelio Cortex: ${config.rag.baseUrl}`);
  logger.info(`Matelio Helix:  ${config.azureAi.endpoint}`);
  logger.info(`Project:        ${config.jira.projectKey}`);
  logger.info(`HITL Timeout:   ${config.hitl.timeoutMinutes} min`);
  logger.info(`Cortex Confidence Threshold: ${config.rag.confidenceThreshold}`);

  // Initialize clients
  const jiraClient = new JiraClient();
  const ragClient = new RagClient();
  const azureAiClient = new AzureAiClient();

  // Create tools
  const jiraTools = createJiraTools(jiraClient);
  const ragTools = createRagTools(ragClient);
  const aiTools = createAiTools(azureAiClient);
  const hitlTools = createHitlTools();

  const allTools: Record<string, any> = {
    ...jiraTools,
    ...ragTools,
    ...aiTools,
    ...hitlTools
  };

  // Create MCP server
  const server = new Server(
    {
      name: config.server.name,
      version: config.server.version
    },
    {
      capabilities: {
        tools: {}
      }
    }
  );

  // Register tool listing
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: Object.entries(allTools).map(([name, tool]) => ({
        name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }))
    };
  });

  // Register tool execution
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = request.params.arguments || {};

    logger.info(`Tool called: ${toolName}`);
    logger.debug(`Args: ${JSON.stringify(args).substring(0, 200)}`);

    const tool = allTools[toolName];

    if (!tool) {
      throw new Error(`Tool not found: ${toolName}`);
    }

    try {
      const result = await tool.handler(args);
      logger.info(`Tool ${toolName} completed successfully`);
      return result;
    } catch (error: any) {
      logger.error(`Tool ${toolName} failed`, error);
      return {
        content: [
          {
            type: 'text',
            text: `Error in ${toolName}: ${error.message}`
          }
        ],
        isError: true
      };
    }
  });

  // Start server with stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info('');
  logger.info('Matelio Nexus running and ready');
  logger.info('');
  logger.info('=== Available Tools ===');
  logger.info('');
  logger.info('--- Jira Tools ---');
  logger.info('  jira_search_tickets        Search via JQL');
  logger.info('  jira_get_open_tickets      Get open tickets from project');
  logger.info('  jira_get_ticket            Get single ticket details');
  logger.info('  jira_get_comments          Get ticket comments');
  logger.info('  jira_add_comment           Post comment to ticket');
  logger.info('  jira_update_ticket         Update labels/priority/summary');
  logger.info('  jira_transition_ticket     Change ticket status');
  logger.info('  jira_find_similar_resolved Find similar resolved tickets');
  logger.info('');
  logger.info('--- Cortex Tools (RAG) ---');
  logger.info('  rag_search_knowledge       Search Matelio Cortex knowledge base');
  logger.info('  rag_index_solution         Index solved ticket to Cortex');
  logger.info('  rag_check_confidence       Check if auto-response possible');
  logger.info('');
  logger.info('--- Helix Tools (AI/LLM) ---');
  logger.info('  ai_triage_ticket           Classify, label, prioritize via Matelio Helix');
  logger.info('  ai_suggest_resolution      Generate resolution from similar tickets');
  logger.info('  ai_generate_response       Free-form Helix response');
  logger.info('');
  logger.info('--- HITL Tools ---');
  logger.info('  hitl_request_approval      Send to human for review');
  logger.info('  hitl_check_approval        Check approval status');
  logger.info('  hitl_simulate_approval     Test: simulate approve/reject');
  logger.info('  hitl_list_pending          List pending approvals');
  logger.info('');
  logger.info('=== Recommended Agent Flow ===');
  logger.info('1. jira_get_open_tickets → pick a ticket');
  logger.info('2. rag_search_knowledge → check Matelio Cortex');
  logger.info('3. IF high confidence → jira_add_comment (auto)');
  logger.info('4. IF low confidence → Helix: ai_triage_ticket + ai_suggest_resolution');
  logger.info('5. hitl_request_approval → wait for human review');
  logger.info('6. IF approved → jira_add_comment + Cortex: rag_index_solution');
  logger.info('7. IF rejected → escalate to manual');
}

// Error handling
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', reason as Error);
  process.exit(1);
});

// Start server
main().catch((error) => {
  logger.error('Failed to start server', error);
  process.exit(1);
});
