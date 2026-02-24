# 🚀 Team Setup Guide: MCP Server für Matelio RAG

## Ziel
Jedes Teammitglied bekommt Zugriff auf:
- ✅ Document Intelligence (PDF-Analyse)
- ✅ RAG-Suche (Semantische Dokument-Suche)
- ✅ Repository-Zugriff (Code & Dokumentation)
- ✅ Architecture Patterns (Best Practices)

---

## Setup für JEDES Teammitglied

### 1️⃣ Repository clonen

```powershell
cd C:\DEV
git clone <your-repo-url> Matelio.RAG.Helix
cd Matelio.RAG.Helix\mcp-server
```

### 2️⃣ MCP Server installieren

```powershell
# Dependencies installieren
npm install

# TypeScript kompilieren
npm run build

# Testen
.\test-server.ps1
```

### 3️⃣ Environment konfigurieren

Erstelle/bearbeite `.env`:

```env
# Azure Functions (gemeinsames Backend)
AZURE_FUNCTIONS_URL=https://your-team-backend.azurewebsites.net/api

# Lokales Repo (bei jedem anders)
REPO_PATH=C:/DEV/Matelio.RAG.Helix

# Tenant (optional)
DEFAULT_TENANT_ID=default
```

**WICHTIG:** Jeder muss `AZURE_FUNCTIONS_URL` auf das **gemeinsame Backend** setzen!

---

## Option A: Claude Desktop (Empfohlen)

### Installation

1. **Claude Desktop herunterladen**
   - https://claude.ai/download
   - Installieren und Account erstellen

2. **MCP Server konfigurieren**

Erstelle/bearbeite: `$env:APPDATA\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": [
        "C:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"
      ],
      "env": {
        "AZURE_FUNCTIONS_URL": "https://your-team-backend.azurewebsites.net/api",
        "REPO_PATH": "C:/DEV/Matelio.RAG.Helix"
      }
    }
  }
}
```

3. **Claude Desktop neu starten**

4. **Testen:**
```
Zeig mir die Projekt-Struktur
```

### Kosten pro Person
- Claude Desktop App: Kostenlos
- Claude API: ~$10-30/Monat (je nach Nutzung)

---

## Option B: VS Code mit Cline Extension

### Installation

```powershell
# Extension installieren
code --install-extension saoudrizwan.claude-dev
```

### Konfiguration

In VS Code: `Ctrl+,` → Settings (JSON)

```json
{
  "cline.mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": [
        "C:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"
      ],
      "env": {
        "AZURE_FUNCTIONS_URL": "https://your-team-backend.azurewebsites.net/api",
        "REPO_PATH": "C:/DEV/Matelio.RAG.Helix"
      }
    }
  }
}
```

### Kosten pro Person
- VS Code: Kostenlos
- Cline: Kostenlos (nutzt eigene LLM-Keys)

---

## 🏢 Gemeinsames Backend Setup

**Wichtig:** Alle Teammitglieder nutzen DASSELBE Azure Functions Backend!

### Variante 1: Lokal (Entwicklung)

Jeder startet lokal:
```powershell
cd C:\DEV\Matelio.RAG.Helix
func start --port 7071
```

`.env`:
```env
AZURE_FUNCTIONS_URL=http://localhost:7071/api
```

**Problem:** Jeder muss Azure Functions lokal laufen lassen

### Variante 2: Shared Dev Environment (EMPFOHLEN)

Ein Dev-Server für alle:

1. **Azure Functions auf Dev-Server deployen**
```powershell
func azure functionapp publish <your-dev-functionapp>
```

2. **URL an alle verteilen**

Alle nutzen in `.env`:
```env
AZURE_FUNCTIONS_URL=https://matelio-rag-dev.azurewebsites.net/api
```

**Vorteil:** Nur ein Backend für alle!

---

## 📋 Team Onboarding Checklist

### Für JEDES neue Teammitglied:

- [ ] Repository gecloned
- [ ] Node.js installiert (v18+)
- [ ] `npm install` ausgeführt
- [ ] `npm run build` erfolgreich
- [ ] `.env` konfiguriert mit Team-Backend-URL
- [ ] Claude Desktop installiert ODER Cline Extension
- [ ] MCP Server konfiguriert (claude_desktop_config.json ODER VS Code settings.json)
- [ ] Test: "Zeig mir die Projekt-Struktur" funktioniert
- [ ] Test: "Suche nach 'fallback'" funktioniert
- [ ] (Optional) Test: PDF analysieren (wenn Azure Functions läuft)

---

## 🎯 Beispiel Workflows für Team

### Developer A: Code Review
```
@matelio-rag Zeig mir den DocumentProcessingService und erkläre die Fallback-Strategie
```

### Developer B: Dokumentation
```
@matelio-rag Lies DOCUMENT_INTELLIGENCE_SETUP.md und fasse zusammen
```

### Developer C: Feature-Entwicklung
```
@matelio-rag Wo wird Stream-Management implementiert? Zeig mir Beispiele.
```

### Developer D: Dokument-Analyse
```
@matelio-rag Analysiere C:\Docs\contract.pdf und extrahiere Firma, Datum, Betrag
```

---

## 🔒 Security

### Secrets Management

**Option 1: Lokale .env (current)**
- Jeder hat eigene `.env`
- Backend-URL geteilt
- Azure Keys nur im Backend

**Option 2: Azure Key Vault**
```env
AZURE_KEY_VAULT_URL=https://your-keyvault.vault.azure.net/
```

### Zugriffskontrolle

Backend sollte:
- ✅ Authentifizierung haben (Azure AD, API Keys)
- ✅ Rate Limiting
- ✅ Tenant Isolation

---

## 💰 Kosten-Kalkulation

### Pro Teammitglied (Claude Desktop):
- Claude API: ~$15/Monat
- **5 Entwickler = $75/Monat**

### Shared Backend (einmalig):
- Azure Functions: ~$20/Monat
- Document Intelligence: ~$50-200/Monat (je nach Nutzung)
- Azure AI Search: ~$30/Monat

**Total für 5er Team: ~$175-305/Monat**

---

## 📞 Support

### Troubleshooting

**MCP Server startet nicht:**
```powershell
cd C:\DEV\Matelio.RAG.Helix\mcp-server
.\test-server.ps1
```

**Backend nicht erreichbar:**
```powershell
curl https://your-backend.azurewebsites.net/api/health
```

**Claude Desktop zeigt keine Tools:**
- Config-Datei prüfen: `$env:APPDATA\Claude\claude_desktop_config.json`
- Claude Desktop neu starten
- Logs prüfen: Developer Tools in Claude Desktop

---

## 🚀 Quick Start (Copy-Paste für neues Teammitglied)

```powershell
# 1. Clone
cd C:\DEV
git clone <repo-url> Matelio.RAG.Helix
cd Matelio.RAG.Helix\mcp-server

# 2. Install
npm install
npm run build

# 3. Configure
@"
AZURE_FUNCTIONS_URL=https://matelio-rag-dev.azurewebsites.net/api
REPO_PATH=C:/DEV/Matelio.RAG.Helix
DEFAULT_TENANT_ID=default
"@ | Out-File -FilePath .env -Encoding utf8

# 4. Test
.\test-server.ps1

# 5. Claude Desktop Setup
notepad "$env:APPDATA\Claude\claude_desktop_config.json"
# Paste config from above, save, restart Claude Desktop

# 6. Test in Claude Desktop
# "Zeig mir die Projekt-Struktur"
```

**Fertig in 10 Minuten!** 🎉
