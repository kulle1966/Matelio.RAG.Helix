# 🎉 KOSTENLOSES Team-Setup mit Cline + Ollama

## 💰 Kosten: $0 / Monat

Statt Claude Desktop nutzen wir:
- ✅ **Cline Extension** (VS Code, kostenlos)
- ✅ **Ollama** (Lokale LLMs, kostenlos)
- ✅ **MCP Server** (unser eigener, kostenlos)

---

## Setup für JEDES Teammitglied (15 Minuten)

### 1️⃣ Ollama installieren (Lokale LLMs)

**Download:** https://ollama.ai/download

```powershell
# Nach Installation, Model herunterladen (einmalig, ~4GB)
ollama pull qwen2.5-coder:7b
# Oder größeres Model für bessere Qualität:
ollama pull qwen2.5-coder:14b
```

**Kosten:** $0 (läuft lokal auf deinem PC)

### 2️⃣ Cline Extension konfigurieren

Die Extension ist bereits installiert! Jetzt konfigurieren:

**VS Code Settings öffnen:** `Ctrl+Shift+P` → "Preferences: Open User Settings (JSON)"

```json
{
  "cline.apiProvider": "ollama",
  "cline.ollamaModelId": "qwen2.5-coder:7b",
  "cline.ollamaBaseUrl": "http://localhost:11434",
  "cline.mcpServers": {
    "matelio-rag": {
      "command": "node",
      "args": [
        "c:/DEV/Matelio.RAG.Helix/mcp-server/dist/index.js"
      ],
      "env": {
        "AZURE_FUNCTIONS_URL": "http://localhost:7071/api",
        "REPO_PATH": "c:/DEV/Matelio.RAG.Helix"
      }
    }
  }
}
```

### 3️⃣ VS Code neu laden

`Ctrl+Shift+P` → "Developer: Reload Window"

### 4️⃣ Testen

Öffne Cline Panel (links in der Sidebar) und teste:

```
@matelio-rag Zeig mir die Projekt-Struktur
```

---

## Alternative: Andere kostenlose LLM-Provider

### Option A: OpenRouter (Freemium)

**Kostenlos:** Bis zu 10 Requests/Minute mit kostenlosen Models

```json
{
  "cline.apiProvider": "openrouter",
  "cline.openRouterApiKey": "sk-or-v1-...",
  "cline.openRouterModelId": "google/gemini-2.0-flash-thinking-exp:free"
}
```

### Option B: Hugging Face (Kostenlos mit Rate Limits)

```json
{
  "cline.apiProvider": "openai-compatible",
  "cline.openAiCompatibleApiKey": "hf_...",
  "cline.openAiCompatibleBaseUrl": "https://api-inference.huggingface.co/v1",
  "cline.openAiCompatibleModelId": "Qwen/Qwen2.5-Coder-32B-Instruct"
}
```

### Option C: GitHub Models (Kostenlos für GitHub Users)

```json
{
  "cline.apiProvider": "openai-compatible",
  "cline.openAiCompatibleApiKey": "<github-token>",
  "cline.openAiCompatibleBaseUrl": "https://models.github.com/v1",
  "cline.openAiCompatibleModelId": "gpt-4o-mini"
}
```

---

## 🏆 Empfohlenes Setup (Beste Balance)

### Für Entwickler-PCs (mit GPU):
```json
{
  "cline.apiProvider": "ollama",
  "cline.ollamaModelId": "qwen2.5-coder:14b"
}
```
**Vorteile:**
- ✅ Komplett kostenlos
- ✅ Unbegrenzte Nutzung
- ✅ Keine Internet-Abhängigkeit
- ✅ Schnell (mit GPU)

### Für normale PCs (ohne GPU):
```json
{
  "cline.apiProvider": "ollama",
  "cline.ollamaModelId": "qwen2.5-coder:7b"
}
```
**Vorteile:**
- ✅ Komplett kostenlos
- ✅ Läuft auf CPU
- ⚠️ Etwas langsamer

### Für Laptops (unterwegs):
```json
{
  "cline.apiProvider": "openrouter",
  "cline.openRouterModelId": "google/gemini-2.0-flash-thinking-exp:free"
}
```
**Vorteile:**
- ✅ Kostenlos (10 req/min)
- ✅ Keine lokale Installation
- ✅ Schnell

---

## 📋 Team Onboarding Script

**Kopiere das ins Team:**

```powershell
# 1. Repository clonen
cd C:\DEV
git clone <your-repo> Matelio.RAG.Helix
cd Matelio.RAG.Helix\mcp-server

# 2. MCP Server bauen
npm install
npm run build

# 3. Ollama installieren
# Download von: https://ollama.ai/download
# Dann:
ollama pull qwen2.5-coder:7b

# 4. Cline Extension installieren
code --install-extension saoudrizwan.claude-dev

# 5. VS Code Settings konfigurieren (siehe oben)

# 6. VS Code neu laden und testen!
```

---

## 💻 Hardware Requirements

### Minimum (CPU only):
- RAM: 8GB
- Disk: 10GB frei
- Model: qwen2.5-coder:7b (~4GB)

### Empfohlen (mit GPU):
- RAM: 16GB
- GPU: 8GB VRAM (z.B. RTX 3060)
- Disk: 20GB frei
- Model: qwen2.5-coder:14b (~8GB)

### Alternative (Cloud):
- Kein lokaler PC nötig
- OpenRouter/GitHub Models nutzen
- Nur Internet-Verbindung nötig

---

## 🎯 Features die funktionieren

### Mit MCP Server:
- ✅ Repository durchsuchen
- ✅ Dateien lesen
- ✅ Code analysieren
- ✅ Architecture Patterns abrufen
- ✅ Document Intelligence aufrufen (wenn Backend läuft)
- ✅ RAG-Suche (wenn Backend läuft)

### Beispiel Queries:
```
@matelio-rag Zeig mir alle Services im Projekt
@matelio-rag Wie funktioniert die Fallback-Strategie?
@matelio-rag Lies DOCUMENT_INTELLIGENCE_SETUP.md
@matelio-rag Suche nach "stream management" im Code
```

---

## 📊 Kosten-Vergleich

| Lösung | Setup | Monatlich | Pro 5er Team |
|--------|-------|-----------|--------------|
| **Claude Desktop** | 10 min | $15/Person | **$75/Monat** |
| **Cline + Ollama** | 15 min | **$0** | **$0/Monat** ✅ |
| **Cline + OpenRouter Free** | 5 min | **$0** | **$0/Monat** ✅ |
| **GitHub Copilot** | 0 min | $10/Person | $50/Monat (habt ihr schon) |

**Unser MCP Server:** Immer $0! 🎉

---

## 🚀 Quick Start (Copy-Paste)

```powershell
# Schritt 1: Ollama
winget install Ollama.Ollama
ollama pull qwen2.5-coder:7b

# Schritt 2: Repository
cd C:\DEV
git clone <repo> Matelio.RAG.Helix
cd Matelio.RAG.Helix\mcp-server
npm install && npm run build

# Schritt 3: Extension
code --install-extension saoudrizwan.claude-dev

# Schritt 4: VS Code Settings (manuell in settings.json einfügen)
# Siehe oben

# Schritt 5: Reload Window
# Ctrl+Shift+P → "Developer: Reload Window"

# Fertig! 🎉
```

---

## ❓ FAQ

**Q: Ist Ollama wirklich kostenlos?**
A: Ja! 100% Open Source (MIT License)

**Q: Wie gut ist Qwen2.5-Coder?**
A: Sehr gut! Besser als GPT-3.5, vergleichbar mit Claude 3 Haiku

**Q: Brauche ich eine GPU?**
A: Nein, aber empfohlen. 7B Model läuft auch auf CPU

**Q: Kann ich mehrere LLMs nutzen?**
A: Ja! In Cline kannst du zwischen Models wechseln

**Q: Funktioniert das offline?**
A: Ja! Mit Ollama komplett offline nutzbar

---

## 🎉 Ergebnis

**Jedes Teammitglied bekommt:**
- ✅ AI Coding Assistant (Cline)
- ✅ MCP Server Zugriff
- ✅ Document Intelligence Integration
- ✅ RAG-Suche
- ✅ Alles komplett **KOSTENFREI**! 💰

**Los geht's!** 🚀
