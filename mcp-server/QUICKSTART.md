# 🚀 Quick Start - Matelio RAG MCP Server

## In 5 Minuten startklar!

### 1️⃣ Build (einmalig)

```powershell
cd c:\DEV\Matelio.RAG.Helix\mcp-server
npm install
npm run build
```

### 2️⃣ Claude Desktop Config

```powershell
# Config-Datei öffnen
notepad "$env:APPDATA\Claude\claude_desktop_config.json"
```

Einfügen:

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

### 3️⃣ Azure Functions starten

```powershell
cd c:\DEV\Matelio.RAG.Helix
func start --port 7071
```

### 4️⃣ Claude Desktop neu starten

- Claude Desktop schließen
- Claude Desktop öffnen
- MCP Server läuft automatisch!

## ✅ Testen

In Claude Desktop:

```
Zeig mir die Projekt-Struktur
```

```
Lies die Datei DOCUMENT_INTELLIGENCE_SETUP.md
```

```
Suche im Code nach "fallback"
```

## 🎯 Verfügbare Features

### Tools
- ✅ `analyze_document` - PDF/TXT analysieren
- ✅ `search_documents` - RAG-Suche
- ✅ `read_repository_file` - Dateien lesen
- ✅ `search_repository` - Code durchsuchen
- ✅ `get_project_structure` - Projekt-Übersicht
- ✅ `list_documentation` - Alle Docs auflisten

### Resources
- ✅ `architecture://patterns/fallback-strategy`
- ✅ `architecture://patterns/stream-management`
- ✅ `architecture://patterns/logging`
- ✅ `architecture://setup/document-intelligence`

## 📚 Mehr Infos

- **Vollständige Anleitung:** [README.md](README.md)
- **Claude Setup:** [CLAUDE_DESKTOP_SETUP.md](CLAUDE_DESKTOP_SETUP.md)
- **MCP Docs:** https://modelcontextprotocol.io/

## 🆘 Probleme?

### MCP Server läuft nicht

```powershell
# Test:
cd c:\DEV\Matelio.RAG.Helix\mcp-server
node dist/index.js
# Sollte warten (kein Error)
```

### Azure Functions nicht erreichbar

```powershell
# Test:
curl http://localhost:7071/api
```

### Logs ansehen

In Claude Desktop: **Ctrl+Shift+I** → Console Tab

## 🔄 Nach Updates

```powershell
cd c:\DEV\Matelio.RAG.Helix\mcp-server
npm run build
# Claude Desktop neu starten
```

Das war's! 🎉
