# Matelio RAG MCP Server

Model Context Protocol (MCP) Server für das Matelio RAG Document Intelligence System.

## 🎯 Was ist das?

Dieser MCP Server macht die Document Intelligence und RAG-Features von Matelio.RAG.Helix universell nutzbar in:
- ✅ Claude Desktop
- ✅ VSCode Extensions
- ✅ Cursor IDE
- ✅ Anderen MCP-kompatiblen Tools

## 🚀 Features

### Tools (Funktionen)

#### Document Intelligence
- **`analyze_document`** - PDF/TXT/MD Dokumente analysieren mit Azure Document Intelligence
- **`search_documents`** - Semantische Suche im RAG-System
- **`get_analysis`** - Analyse-Ergebnisse abrufen

#### Repository Access
- **`read_repository_file`** - Projekt-Dateien lesen (z.B. DOCUMENT_INTELLIGENCE_SETUP.md)
- **`search_repository`** - Im Codebase suchen
- **`get_project_structure`** - Projekt-Übersicht
- **`list_documentation`** - Alle Dokumentations-Dateien auflisten

### Resources (Wissens-Datenbank)

- **`architecture://patterns/fallback-strategy`** - 3-Tier Fallback Pattern
- **`architecture://patterns/stream-management`** - Stream Reusability Pattern
- **`architecture://patterns/logging`** - Logging Standards
- **`architecture://setup/document-intelligence`** - Setup Guide

## 📦 Installation

### 1. Dependencies installieren

```bash
cd mcp-server
npm install
```

### 2. Konfiguration

```bash
# .env Datei erstellen
cp .env.example .env

# .env editieren:
AZURE_FUNCTIONS_URL=http://localhost:7071/api
REPO_PATH=c:/DEV/Matelio.RAG.Helix
```

### 3. Build

```bash
npm run build
```

## 🔧 Setup für Claude Desktop

### Windows

Datei erstellen: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": ["c:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"],
      "env": {
        "AZURE_FUNCTIONS_URL": "http://localhost:7071/api",
        "REPO_PATH": "c:/DEV/Matelio.RAG.Helix"
      }
    }
  }
}
```

### macOS/Linux

Datei erstellen: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": ["/path/to/Matelio.RAG.Helix/mcp-server/dist/index.js"],
      "env": {
        "AZURE_FUNCTIONS_URL": "http://localhost:7071/api",
        "REPO_PATH": "/path/to/Matelio.RAG.Helix"
      }
    }
  }
}
```

### Claude Desktop neu starten

Nach dem Setup Claude Desktop neu starten - der MCP Server wird automatisch gestartet.

## 📖 Nutzung in Claude Desktop

### Beispiel 1: Setup-Guide abrufen

```
Wie richte ich Azure Document Intelligence ein?
```

Claude nutzt automatisch: `architecture://setup/document-intelligence`

### Beispiel 2: Code suchen

```
@mcp Zeig mir wie die Fallback-Strategie implementiert ist
```

Claude nutzt: `search_repository` + `architecture://patterns/fallback-strategy`

### Beispiel 3: Dokumente suchen

```
@mcp Suche nach Rechnungen von Firma XY im System
```

Claude nutzt: `search_documents`

### Beispiel 4: Projekt-Struktur

```
@mcp Gib mir eine Übersicht über das Projekt
```

Claude nutzt: `get_project_structure`

## 🏗️ Architektur

```
┌─────────────────────────────────────┐
│   Claude Desktop / MCP Client       │
└──────────────┬──────────────────────┘
               │ stdio (JSON-RPC)
┌──────────────▼──────────────────────┐
│   MCP Server (Node.js)              │
│   - Document Tools                  │
│   - Repository Tools                │
│   - Architecture Resources          │
└──────────────┬──────────────────────┘
               │ HTTP
┌──────────────▼──────────────────────┐
│   Azure Functions (Port 7071)       │
│   - Document Intelligence           │
│   - RAG Search                      │
│   - Semantic Search                 │
└─────────────────────────────────────┘
```

## 🔍 Debugging

### MCP Inspector

```bash
# MCP Server mit Inspector starten
npx @modelcontextprotocol/inspector node dist/index.js
```

Öffnet Browser-UI zum Testen der Tools und Resources.

### Logs

Logs werden auf `stderr` ausgegeben (sichtbar in Claude Desktop Developer Console):

```
[INFO] [MCPServer] Starting Matelio RAG MCP Server...
[INFO] [RepositoryClient] Repository path: c:/DEV/Matelio.RAG.Helix
[INFO] [MCPServer] ✅ MCP Server running and ready
```

## 🛠️ Development

### Watch Mode

```bash
npm run dev
```

### Testing

```bash
# Test mit MCP Inspector
npx @modelcontextprotocol/inspector node dist/index.js

# Im Inspector:
# 1. "List Tools" klicken
# 2. Tool auswählen (z.B. "get_project_structure")
# 3. "Call Tool" klicken
```

## 📚 Verfügbare Tools

### analyze_document
```typescript
{
  filePath: string,              // Pfad zur Datei
  expectedSchema?: object,       // JSON Schema für Extraktion
  tenantId?: string             // Optional: Tenant ID
}
```

### search_documents
```typescript
{
  query: string,                // Suchbegriff
  top?: number,                 // Anzahl Ergebnisse (default: 10)
  tenantId?: string            // Optional: Tenant ID
}
```

### read_repository_file
```typescript
{
  path: string                  // Relativer Pfad (z.B. "DOCUMENT_INTELLIGENCE_SETUP.md")
}
```

### search_repository
```typescript
{
  query: string,                // Suchbegriff
  fileTypes?: string[]          // z.B. ["*.cs", "*.md"]
}
```

## 🔐 Security

- ✅ Läuft lokal auf Developer-Maschine
- ✅ Kein Netzwerk-Exposure
- ✅ Zugriff nur auf konfiguriertes Repository
- ✅ Secrets bleiben in `.env` (nicht committed)

## 🚨 Troubleshooting

### "Cannot find module"

```bash
npm install
npm run build
```

### "Azure Functions not responding"

```bash
# Prüfen ob Functions laufen:
curl http://localhost:7071/api/health

# Falls nicht, in separatem Terminal starten:
cd c:/DEV/Matelio.RAG.Helix
func start --port 7071
```

### "File not found" bei read_repository_file

Prüfen ob `REPO_PATH` in `.env` korrekt ist:

```bash
echo $REPO_PATH  # macOS/Linux
echo %REPO_PATH% # Windows
```

## 📝 Roadmap

### Phase 1 (✅ Aktuell)
- [x] Document Intelligence Tools
- [x] Repository Access
- [x] Architecture Resources
- [x] Claude Desktop Integration

### Phase 2 (Geplant)
- [ ] Azure DevOps Integration (Work Items, PRs)
- [ ] Code Generation Tools
- [ ] Architecture Validation
- [ ] Git Integration (Commit Messages, PR Analysis)

### Phase 3 (Future)
- [ ] VSCode Extension
- [ ] Batch Processing
- [ ] Schema Template Management
- [ ] Analytics Dashboard

## 🤝 Contributing

1. Feature in separatem Branch entwickeln
2. `npm run build` ohne Errors
3. Mit MCP Inspector testen
4. PR erstellen

## 📄 License

MIT

## 🔗 Links

- [Model Context Protocol Docs](https://modelcontextprotocol.io/)
- [MCP SDK GitHub](https://github.com/modelcontextprotocol/sdk)
- [Azure Document Intelligence](https://learn.microsoft.com/azure/ai-services/document-intelligence/)
