import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Jira Configuration
  jira: {
    baseUrl: process.env.JIRA_BASE_URL || 'https://your-domain.atlassian.net',
    email: process.env.JIRA_EMAIL || '',
    apiToken: process.env.JIRA_API_TOKEN || '',
    projectKey: process.env.JIRA_PROJECT_KEY || 'SUPPORT',
    // Computed auth header (Basic Auth: email:token base64)
    get authHeader(): string {
      return 'Basic ' + Buffer.from(`${this.email}:${this.apiToken}`).toString('base64');
    }
  },

  // Matelio Cortex (RAG Knowledge Base)
  rag: {
    baseUrl: process.env.RAG_SERVER_URL || 'http://localhost:7071/api',
    tenantId: process.env.RAG_TENANT_ID || 'default',
    confidenceThreshold: parseFloat(process.env.RAG_CONFIDENCE_THRESHOLD || '0.85')
  },

  // Matelio Helix (LLM via Azure AI Foundry)
  azureAi: {
    endpoint: process.env.AZURE_AI_ENDPOINT || 'https://matelio-83b8b021-aif.openai.azure.com',
    deployment: process.env.AZURE_AI_DEPLOYMENT || 'Llama-3.3-70B-Instruct',
    apiKey: process.env.AZURE_AI_API_KEY || '',
    apiVersion: process.env.AZURE_AI_API_VERSION || '2024-12-01-preview',
    get chatUrl(): string {
      return `${this.endpoint}/openai/deployments/${this.deployment}/chat/completions?api-version=${this.apiVersion}`;
    }
  },

  // Microsoft Teams (HITL)
  teams: {
    webhookUrl: process.env.TEAMS_WEBHOOK_URL || '',
    channelId: process.env.TEAMS_CHANNEL_ID || '',
    teamId: process.env.TEAMS_TEAM_ID || ''
  },

  // HITL Configuration
  hitl: {
    timeoutMinutes: parseInt(process.env.HITL_TIMEOUT_MINUTES || '30', 10)
  },

  // Matelio Nexus (MCP Server)
  server: {
    name: 'matelio-nexus-jira-support',
    version: '1.0.0'
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info'
  }
};
