# MCP Server Configuration für Copilot MCP

## Problem: @matelio-rag erscheint nicht

Die Extension **Copilot MCP** (automatalabs.copilot-mcp) nutzt möglicherweise eine andere Konfiguration als erwartet.

## Alternative Konfigurationen zum Testen

### Option 1: Mit copilot-mcp Prefix

```json
{
  "copilot-mcp.servers": {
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

### Option 2: Mit automatalabs Prefix

```json
{
  "automatalabs.copilot-mcp.servers": {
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

### Option 3: Extension Settings UI nutzen

1. `Ctrl+Shift+P` → "Preferences: Open Settings (UI)"
2. Suche nach "copilot mcp"
3. Suche nach "MCP Servers" Einstellungen
4. Dort den Server manuell hinzufügen

## Manuelle Überprüfung

```powershell
# 1. Extension installiert?
code --list-extensions | Select-String copilot

# 2. Server läuft?
cd c:\DEV\Matelio.RAG.Helix\mcp-server
node dist/index.js

# 3. Settings vorhanden?
Get-Content "$env:APPDATA\Code\User\settings.json" | Select-String mcp
```

## Nächste Schritte

1. Öffne VS Code Settings UI (`Ctrl+,`)
2. Suche nach "mcp" oder "copilot mcp"
3. Schaue welche Settings-Keys die Extension erwartet
4. Konfiguriere entsprechend
