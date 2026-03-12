import axios from 'axios';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('AzureAiClient');

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  text: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
}

export class AzureAiClient {
  constructor() {
    logger.info(`Matelio Helix client initialized: ${config.azureAi.endpoint}`);
  }

  /**
   * Send a chat completion request to Matelio Helix (Azure AI Foundry)
   */
  async chat(messages: ChatMessage[], options?: {
    temperature?: number;
    maxTokens?: number;
  }): Promise<ChatResponse> {
    logger.info(`Helix chat request (${messages.length} messages)`);

    const response = await axios.post(
      config.azureAi.chatUrl,
      {
        messages,
        temperature: options?.temperature ?? 0.3,
        max_tokens: options?.maxTokens ?? 1500
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'api-key': config.azureAi.apiKey
        },
        timeout: 120000
      }
    );

    const choice = response.data.choices?.[0];
    if (!choice) throw new Error('No response from Matelio Helix');

    return {
      text: choice.message.content,
      usage: {
        promptTokens: response.data.usage?.prompt_tokens || 0,
        completionTokens: response.data.usage?.completion_tokens || 0,
        totalTokens: response.data.usage?.total_tokens || 0
      }
    };
  }

  /**
   * Triage a ticket: classify, prioritize, rewrite
   */
  async triageTicket(ticket: {
    key: string;
    summary: string;
    description: string;
    reporter: string;
    created: string;
  }): Promise<{
    labels: string[];
    priority: number;
    summary: string;
    description: string;
  }> {
    logger.info(`Triaging ticket: ${ticket.key}`);

    const response = await this.chat([
      {
        role: 'system',
        content: `Du bist ein JIRA Triage-Assistent. Deine Aufgaben:
1) Issue klassifizieren und labeln
2) Issue priorisieren (1=highest bis 5=lowest)
3) Summary und Description professionell umschreiben

## Labels (eines oder mehrere)
Technical, Account, Access, Billing, Product, Training, Feedback, Complaints, Security, Privacy

## Regeln
- Emotionale/anekdotische Phrasen entfernen
- An Fakten halten
- Hervorheben was versucht wurde und fehlschlug

Antworte NUR mit validem JSON: { "labels": [...], "priority": N, "summary": "...", "description": "..." }`
      },
      {
        role: 'user',
        content: `Issue Key: ${ticket.key}\nReported by: ${ticket.reporter}\nCreated: ${ticket.created}\nSummary: ${ticket.summary}\nDescription: ${ticket.description}`
      }
    ], { temperature: 0.2, maxTokens: 1500 });

    // Parse JSON from response
    let parsed: any;
    try {
      const jsonMatch = response.text.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : response.text);
    } catch {
      logger.warn('Could not parse triage response as JSON, using defaults');
      parsed = { labels: ['Technical'], priority: 3, summary: ticket.summary, description: ticket.description };
    }

    return {
      labels: Array.isArray(parsed.labels) ? parsed.labels : ['Technical'],
      priority: typeof parsed.priority === 'number' ? parsed.priority : 3,
      summary: parsed.summary || ticket.summary,
      description: parsed.description || ticket.description
    };
  }

  /**
   * Generate a resolution suggestion based on similar resolved tickets
   */
  async suggestResolution(currentTicket: {
    key: string;
    summary: string;
    description: string;
    reporter: string;
  }, resolvedTickets: Array<{
    key: string;
    summary: string;
    resolution: string;
  }>): Promise<string> {
    logger.info(`Generating resolution for ${currentTicket.key} based on ${resolvedTickets.length} similar tickets`);

    const resolvedContext = resolvedTickets.map((t, i) =>
      `### ${i + 1}. ${t.key}: ${t.summary}\nLoesung: ${t.resolution}`
    ).join('\n\n');

    const response = await this.chat([
      {
        role: 'system',
        content: 'Basierend auf aehnlichen geloesten Tickets, erstelle einen Loesungsvorschlag fuer das aktuelle Ticket. Adressiere die Antwort an den Melder. Halte es einfach und nicht-technisch. Unterschreibe nicht.'
      },
      {
        role: 'user',
        content: `## Aktuelles Ticket\n${currentTicket.key}: ${currentTicket.summary}\n${currentTicket.description}\n\nGemeldet von: ${currentTicket.reporter}\n\n## Aehnliche geloeste Tickets\n${resolvedContext}`
      }
    ], { temperature: 0.5, maxTokens: 1500 });

    return response.text;
  }
}
