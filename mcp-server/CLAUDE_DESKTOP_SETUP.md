# Claude Desktop Setup für Matelio RAG MCP Server

## Windows Setup

### 1. Config-Datei öffnen

```powershell
# Erstelle Verzeichnis falls nicht vorhanden
mkdir "$env:APPDATA\Claude" -Force

# Öffne Config-Datei im Editor
notepad "$env:APPDATA\Claude\claude_desktop_config.json"
```

### 2. Config einfügen

Füge folgenden Inhalt ein (oder erweitere bestehende Config):

```json
{
  "mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": ["c:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"],
      "env": {
        "AZURE_FUNCTIONS_URL": "http://localhost:7071/api",
        "REPO_PATH": "c:/DEV/Matelio.RAG.Helix",
        "DEFAULT_TENANT_ID": "default"
      }
    }
  }
}
```

**Wichtig:** Passe den Pfad an wenn dein Repo woanders liegt!

### 3. Claude Desktop neu starten

- Schließe Claude Desktop komplett
- Starte Claude Desktop neu
- Der MCP Server wird automatisch gestartet

### 4. Azure Functions starten

In separatem Terminal:

```powershell
cd c:\DEV\Matelio.RAG.Helix
func start --port 7071
```

## Testen

### 1. Prüfen ob MCP Server läuft

In Claude Desktop:

```
Kannst du mir die verfügbaren Tools anzeigen?
```

Claude sollte antworten mit Tools wie:
- `analyze_document`
- `search_documents`
- `read_repository_file`
- etc.

### 2. Repository-Datei lesen

```
Lies bitte die Datei DOCUMENT_INTELLIGENCE_SETUP.md aus dem Repository
```

### 3. Projekt-Struktur anzeigen

```
Zeig mir die Projekt-Struktur des Matelio RAG Systems
```

### 4. Code suchen

```
Suche im Repository nach "fallback strategy"
```

## Troubleshooting

### "MCP Server not responding"

1. Prüfe ob Node.js installiert ist:
   ```powershell
   node --version  # sollte v18 oder höher sein
   ```

2. Prüfe ob Build erfolgreich war:
   ```powershell
   cd c:\DEV\Matelio.RAG.Helix\mcp-server
   dir dist\index.js  # sollte existieren
   ```

3. Teste MCP Server manuell:
   ```powershell
   cd c:\DEV\Matelio.RAG.Helix\mcp-server
   node dist/index.js
   ```
   Sollte keine Fehler zeigen (wartet auf stdin)

### "Azure Functions not responding"

1. Prüfe ob Functions laufen:
   ```powershell
   curl http://localhost:7071/api
   ```

2. Starte Functions neu:
   ```powershell
   cd c:\DEV\Matelio.RAG.Helix
   func start --port 7071
   ```

### "File not found" Fehler

Config-Pfad in `claude_desktop_config.json` prüfen:

```json
{
  "mcpServers": {
    "matelio-rag": {
      "env": {
        "REPO_PATH": "c:/DEV/Matelio.RAG.Helix"  // <-- Richtig?
      }
    }
  }
}
```

## Logs ansehen

### Windows

Claude Desktop Logs:
```powershell
# Developer Console öffnen:
# In Claude Desktop: Ctrl+Shift+I (Developer Tools)
# Dann Console Tab

# Oder Logs-Datei:
type "$env:APPDATA\Claude\logs\mcp-server.log"
```

### MCP Server Logs

Logs erscheinen in Claude Desktop Developer Console (stderr):

```
[INFO] [MCPServer] Starting Matelio RAG MCP Server...
[INFO] [RepositoryClient] Repository path: c:/DEV/Matelio.RAG.Helix
[INFO] [MCPServer] ✅ MCP Server running and ready
```

## Beispiel-Workflows

### Workflow 1: Setup-Guide abrufen

```
@mcp Wie richte ich Azure Document Intelligence ein?
```

Claude nutzt automatisch `architecture://setup/document-intelligence` Resource.

### Workflow 2: Fallback-Pattern verstehen

```
@mcp Erkläre mir die Fallback-Strategie die im Projekt verwendet wird
```

Claude nutzt `architecture://patterns/fallback-strategy` + Code-Suche.

### Workflow 3: Code-Analyse

```
@mcp Analysiere die Implementierung von DocumentProcessingService
```

Claude nutzt `read_repository_file` + `search_repository`.

### Workflow 4: Dokumente suchen

```
@mcp Suche im RAG-System nach Dokumenten über "Rechnungen"
```

Claude nutzt `search_documents` Tool.

## Updates

Nach Code-Änderungen am MCP Server:

```powershell
cd c:\DEV\Matelio.RAG.Helix\mcp-server
npm run build
# Claude Desktop neu starten
```

## Deinstallation

Config-Datei editieren und `matelio-rag` Server entfernen:

```powershell
notepad "$env:APPDATA\Claude\claude_desktop_config.json"
```

MCP Server Dateien löschen:

```powershell
rm -r c:\DEV\Matelio.RAG.Helix\mcp-server
```
