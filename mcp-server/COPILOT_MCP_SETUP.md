# 🚀 Copilot MCP Setup Guide

## ✅ Extension installiert!

**Copilot MCP** (v0.0.89) ist jetzt in VS Code installiert.

## 📋 Schritt 1: VS Code Settings öffnen

```powershell
# Öffne User Settings (JSON)
Ctrl+Shift+P → "Preferences: Open User Settings (JSON)"
```

## 📝 Schritt 2: MCP Server konfigurieren

Füge diese Konfiguration in deine `settings.json` ein:

```json
{
  // Andere Settings...
  
  "mcp.servers": {
    "matelio-rag": {
      "command": "node",
      "args": [
        "c:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"
      ],
      "env": {
        "AZURE_FUNCTIONS_URL": "http://localhost:7071/api",
        "REPO_PATH": "c:/DEV/Matelio.RAG.Helix",
        "DEFAULT_TENANT_ID": "default"
      }
    }
  }
}
```

## 🔄 Schritt 3: VS Code neu laden

```
Ctrl+Shift+P → "Developer: Reload Window"
```

## ✅ Schritt 4: Testen

### Im GitHub Copilot Chat (Ctrl+Shift+I):

```
@matelio-rag Zeig mir die Projekt-Struktur
```

```
@matelio-rag Lies die Datei DOCUMENT_INTELLIGENCE_SETUP.md
```

```
@matelio-rag Suche im Repository nach "fallback strategy"
```

## 🛠️ Verfügbare Tools

Nach der Konfiguration stehen diese Tools zur Verfügung:

### 📄 Document Tools:
- `analyze_document` - PDF/TXT mit Document Intelligence analysieren
- `search_documents` - RAG-Suche durchführen
- `get_analysis` - Analyse-Ergebnisse abrufen

### 📁 Repository Tools:
- `read_repository_file` - Dateien aus dem Projekt lesen
- `search_repository` - Im Code/Docs suchen
- `get_project_structure` - Projekt-Übersicht
- `list_documentation` - Alle Markdown-Dateien

### 📚 Architecture Resources:
- `architecture://patterns/fallback-strategy`
- `architecture://patterns/stream-management`
- `architecture://patterns/logging`
- `architecture://setup/document-intelligence`

## 🎯 Beispiel-Queries

### Projekt verstehen:
```
@matelio-rag Was macht der DocumentProcessingService?
```

### Code suchen:
```
@matelio-rag Wo wird die Fallback-Strategie implementiert?
```

### Dokumentation:
```
@matelio-rag Wie funktioniert das PDF-Chunking?
```

### Dokumente analysieren:
```
@matelio-rag Analysiere c:\docs\rechnung.pdf
```

*(Azure Functions muss laufen: `func start --port 7071`)*

## 🔍 Troubleshooting

### MCP Server startet nicht?

**Check 1: Build Status**
```powershell
cd c:\DEV\Matelio.RAG.Helix\mcp-server
npm run build
```

**Check 2: Test Server**
```powershell
.\test-server.ps1
```

**Check 3: VS Code Output**
```
Ctrl+Shift+P → "Output: Show Output" → "Model Context Protocol"
```

### Tools nicht verfügbar?

**Check Settings:**
```powershell
# Settings öffnen
code --user-data-dir $env:APPDATA\Code --goto settings.json
```

**Verify Path:**
```powershell
# Prüfe ob dist/index.js existiert
Test-Path c:\DEV\Matelio.RAG.Helix\mcp-server\dist\index.js
```

### Azure Functions Fehler?

**Start Backend:**
```powershell
cd c:\DEV\Matelio.RAG.Helix
func start --port 7071
```

**Check URL:**
```powershell
# Test Azure Functions
curl http://localhost:7071/api/health
```

## 📊 Status Check

```powershell
# Schnell-Check
cd c:\DEV\Matelio.RAG.Helix\mcp-server
.\test-server.ps1
```

## 🎉 Erfolg!

Wenn alles funktioniert, siehst du im Copilot Chat:

- ✅ `@matelio-rag` ist verfügbar
- ✅ Queries werden beantwortet
- ✅ Tools werden ausgeführt
- ✅ Repository-Zugriff funktioniert

## 💰 Kosten

**Mit Copilot MCP:**
- ✅ GitHub Copilot: $10/Monat (hast du schon)
- ❌ **Keine zusätzlichen Kosten!**
- ❌ Keine Claude API nötig
- ❌ Keine extra Lizenz

**Azure Services (bestehendes Backend):**
- ✅ Document Intelligence (Pay-per-page)
- ✅ Azure AI Search (Pay-per-index)
- ✅ Azure Functions (Pay-per-execution)

---

## 🚀 Next Steps

1. ✅ Extension installiert
2. ⏳ Settings konfigurieren (siehe oben)
3. ⏳ VS Code neu laden
4. ⏳ Im Copilot Chat testen

**Los geht's!** 🎯
