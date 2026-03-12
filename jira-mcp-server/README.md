# Matelio Nexus – Jira Support Agent

MCP Server für intelligente Jira Support-Ticket Bearbeitung mit **Matelio Cortex** (RAG Knowledge Base), **Matelio Helix** (LLM) und Human-in-the-Loop (HITL).

## Architektur

```
Neues Ticket → Matelio Cortex → Hohe Konfidenz? → Auto-Antwort
                              → Niedrige Konfidenz? → Matelio Helix Triage + Vorschlag
                                                    → HITL (Teams) → Genehmigt? → Antwort
                                                                   → Abgelehnt? → Eskalation
```

## Komponenten

| Name | Rolle | Technologie |
|------|-------|-------------|
| **Matelio Cortex** | RAG Knowledge Base | Azure AI Search + RAG Server |
| **Matelio Helix** | LLM / AI | Azure AI Foundry (Llama-3.3-70B) |
| **Matelio Nexus** | MCP Agent / Orchestrierung | Dieser Server |

## Features

- **18 MCP Tools** für Jira, Cortex, Helix und HITL
- **Cortex-First**: Gelöste Tickets werden in Cortex Knowledge Base indexiert
- **Helix Triage**: Matelio Helix klassifiziert und priorisiert
- **HITL**: Teams Adaptive Cards für menschliche Überprüfung
- **Selbstlernend**: Jede genehmigte Lösung wird in Cortex übernommen

## Tools

### Jira (8 Tools)
| Tool | Beschreibung |
|------|-------------|
| `jira_search_tickets` | JQL-Suche |
| `jira_get_open_tickets` | Offene Tickets aus Projekt |
| `jira_get_ticket` | Einzelnes Ticket mit Details |
| `jira_get_comments` | Kommentare eines Tickets |
| `jira_add_comment` | Kommentar hinzufügen |
| `jira_update_ticket` | Labels/Priorität/Zusammenfassung ändern |
| `jira_transition_ticket` | Ticket-Status wechseln |
| `jira_find_similar_resolved` | Ähnliche gelöste Tickets finden |

### Cortex (3 Tools)
| Tool | Beschreibung |
|------|-------------|
| `rag_search_knowledge` | Cortex Knowledge Base durchsuchen |
| `rag_index_solution` | Gelöstes Ticket in Cortex indexieren |
| `rag_check_confidence` | Prüfen ob Auto-Antwort möglich |

### Helix (3 Tools)
| Tool | Beschreibung |
|------|-------------|
| `ai_triage_ticket` | Helix: Klassifizieren, Labels, Priorität |
| `ai_suggest_resolution` | Helix: Lösungsvorschlag generieren |
| `ai_generate_response` | Helix: Freie AI-Antwort |

### HITL (4 Tools)
| Tool | Beschreibung |
|------|-------------|
| `hitl_request_approval` | Zur Überprüfung an Teams senden |
| `hitl_check_approval` | Genehmigungsstatus prüfen |
| `hitl_simulate_approval` | Test: Genehmigung simulieren |
| `hitl_list_pending` | Ausstehende Genehmigungen |

## Setup

### 1. Konfiguration

```bash
cp .env.example .env
```

`.env` ausfüllen:

```env
# Jira
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=your-email@example.com
JIRA_API_TOKEN=your-jira-api-token
JIRA_PROJECT_KEY=SUP

# RAG Server (Matelio Cortex)
RAG_SERVER_URL=http://localhost:7071

# LLM (Matelio Helix via Azure AI Foundry)
AZURE_AI_ENDPOINT=https://your-endpoint.openai.azure.com
AZURE_AI_API_KEY=your-api-key
AZURE_AI_DEPLOYMENT=Llama-3.3-70B-Instruct
AZURE_AI_API_VERSION=2024-12-01-preview

# Teams (HITL)
TEAMS_WEBHOOK_URL=https://your-teams-webhook-url
HITL_TIMEOUT_MINUTES=60

# Cortex Confidence
RAG_CONFIDENCE_THRESHOLD=0.8
```

### 2. Build & Start

```bash
npm install
npm run build
npm start
```

### 3. VS Code / Copilot MCP

In `.vscode/mcp.json`:

```json
{
  "servers": {
    "matelio-nexus": {
      "command": "node",
      "args": ["c:/DEV/Matelio.RAG.Helix/jira-mcp-server/dist/index.js"],
      "env": {
        "JIRA_BASE_URL": "https://your-domain.atlassian.net",
        "JIRA_EMAIL": "your-email",
        "JIRA_API_TOKEN": "your-token",
        "JIRA_PROJECT_KEY": "SUP",
        "RAG_SERVER_URL": "http://localhost:7071",
        "AZURE_AI_ENDPOINT": "https://matelio-83b8b021-aif.openai.azure.com",
        "AZURE_AI_API_KEY": "your-key",
        "AZURE_AI_DEPLOYMENT": "Llama-3.3-70B-Instruct"
      }
    }
  }
}
```

### 4. Claude Desktop

In `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "matelio-nexus": {
      "command": "node",
      "args": ["c:/DEV/Matelio.RAG.Helix/jira-mcp-server/dist/index.js"],
      "env": {
        "JIRA_BASE_URL": "https://your-domain.atlassian.net",
        "JIRA_EMAIL": "your-email",
        "JIRA_API_TOKEN": "your-token"
      }
    }
  }
}
```

## Empfohlener Agent-Flow

1. **`jira_get_open_tickets`** → Neue offene Tickets finden
2. **`rag_search_knowledge`** → Matelio Cortex nach Lösung durchsuchen
3. **`rag_check_confidence`** → Cortex Konfidenz prüfen
4. Bei **hoher Konfidenz** (≥ 0.8):
   - **`jira_add_comment`** → Automatische Antwort posten
5. Bei **niedriger Konfidenz**:
   - **`ai_triage_ticket`** → Helix: Ticket klassifizieren
   - **`jira_find_similar_resolved`** → Ähnliche gelöste Tickets
   - **`ai_suggest_resolution`** → Helix: Lösungsvorschlag generieren
   - **`hitl_request_approval`** → Zur Überprüfung an Teams senden
   - **`hitl_check_approval`** → Warten auf Genehmigung
6. Bei **Genehmigung**:
   - **`jira_add_comment`** → Genehmigte Antwort posten
   - **`rag_index_solution`** → Lösung in Cortex Knowledge Base indexieren
7. Bei **Ablehnung**:
   - Ticket für manuelle Bearbeitung markieren

## Architektur-Diagramm

```
┌───────────────────────────────────────────────────────┐
│              Matelio Nexus (AI Agent / n8n)             │
│                                                         │
│  ┌──────────┐  ┌───────────┐  ┌───────────┐  ┌──────┐ │
│  │  Jira    │  │  Cortex   │  │  Helix    │  │ HITL │ │
│  │  Tools   │  │  Tools    │  │  Tools    │  │Tools │ │
│  └────┬─────┘  └─────┬─────┘  └─────┬─────┘  └──┬───┘ │
│       │               │               │            │     │
└───────┼───────────────┼───────────────┼────────────┼─────┘
        │               │               │            │
   ┌────▼────┐   ┌──────▼─────┐  ┌──────▼──────┐ ┌──▼──────┐
   │  Jira   │   │  Matelio   │  │  Matelio    │ │  Teams  │
   │  Cloud  │   │  Cortex    │  │  Helix      │ │ Channel │
   └─────────┘   └────────────┘  └─────────────┘ └─────────┘
```

## Lizenz

MIT
