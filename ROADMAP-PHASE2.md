# Matelio AI Hub - Phase 2 Roadmap

**Status:** 70% komplett  
**Ziel:** Multi-Backend API Discovery mit AI-nativer Tool-Generierung

---

## ✅ Was ist fertig (heute, 05.02.2026)

### Phase 1 - Komplett ✅
- VS Code Extension "Matelio AI Hub"
- MCP Server Integration (lokal)
- 7 Commands implementiert
- Extension gepackt (.vsix 360 KB) mit Logo
- Bereit für Team-Verteilung

### Phase 2 - Teilweise fertig ✅
- **API Discovery Service** (`mcp-server/src/services/api-discovery.ts`)
  - OpenAPI/Swagger 2.0, 3.0, 3.1 Support
  - Automatisches Parsen von API-Specs
  - Endpoint-Extraktion mit Parametern, Request/Response

- **Dynamic Tool Generator** (`mcp-server/src/tools/dynamic-tools.ts`)
  - Generiert MCP Tools aus API-Specs
  - Zod Schema-Generierung
  - HTTP Request Handler mit Auth

- **Backend Registry** (`mcp-server/src/services/backend-registry.ts`)
  - backends.json Persistierung
  - CRUD Operations für Backends
  - Enable/Disable Backends

- **Backend Management Tools** (`mcp-server/src/tools/backend-tools.ts`)
  - `add_backend` - API hinzufügen via OpenAPI URL
  - `list_backends` - Alle Backends anzeigen
  - `get_backend` - Backend-Details
  - `remove_backend` - Backend entfernen
  - `enable_backend` - Backend aktivieren/deaktivieren
  - `refresh_backend` - API neu scannen

- **Professionelles Logging** (`mcp-server/src/utils/logger.ts`)
  - Winston Logger mit Rotation
  - Daily Log Files (14 Tage Aufbewahrung)
  - Error Logs separat (30 Tage)
  - Console + File Output

---

## ⏳ Was noch fehlt (für morgen)

### 1. MCP Server Integration (~30 Min)
**Datei:** `mcp-server/src/index.ts`

**Tasks:**
- [ ] Backend Registry beim Start initialisieren
- [ ] backends.json laden (falls vorhanden)
- [ ] Dynamic Tools für alle Backends generieren
- [ ] Backend Management Tools registrieren
- [ ] Runtime: Neue Backends ohne Neustart hinzufügen

**Code-Snippet:**
```typescript
// Am Anfang von main():
const registry = new BackendRegistry();
await registry.load();

const discovery = new APIDiscoveryService();
const toolGenerator = new DynamicToolGenerator();

// Backend Tools registrieren
const backendTools = createBackendManagementTools(registry, discovery, toolGenerator);

// Dynamic Tools für alle enabled Backends
const dynamicTools = {};
for (const backend of registry.getEnabledBackends()) {
  const api = await discovery.discoverAPI(backend.openApiUrl);
  const tools = toolGenerator.generateTools(api, backend.id);
  Object.assign(dynamicTools, tools);
}
```

### 2. VS Code Extension Commands erweitern (~20 Min)
**Datei:** `matelio-ai-hub-extension/src/extension.ts`

**Tasks:**
- [ ] "Add Backend API" Command verbessern
  - Input: Name
  - Input: OpenAPI URL
  - Input: Auth Type (Dropdown)
  - Optional: Auth Credentials (Secret Storage)
  - API Discovery triggern
  - Erfolgs-Nachricht mit Tool-Count

- [ ] "List Backends" Command hinzufügen
  - QuickPick mit allen Backends
  - Zeigt: Name, URL, Status, Tools-Count
  - Actions: Details, Remove, Disable, Refresh

- [ ] "Test Backend" Command
  - Backend auswählen
  - Test-Request an ersten GET-Endpoint
  - Zeigt: Status, Response Time, Error

**Code-Snippet:**
```typescript
async function addBackendImproved() {
  const name = await vscode.window.showInputBox({
    prompt: 'Backend Name (z.B. "SAP API", "Customer API")',
    placeHolder: 'SAP API'
  });
  
  const openApiUrl = await vscode.window.showInputBox({
    prompt: 'OpenAPI/Swagger URL',
    placeHolder: 'https://api.example.com/swagger.json'
  });
  
  const authType = await vscode.window.showQuickPick(
    ['none', 'apiKey', 'bearer', 'basic'],
    { placeHolder: 'Authentication Type' }
  );
  
  // ... MCP Tool 'add_backend' aufrufen
}
```

### 3. Test mit echter API (~15 Min)

**Test-API:** JSONPlaceholder (öffentlich, kostenlos)
- URL: https://jsonplaceholder.typicode.com
- OpenAPI: https://jsonplaceholder.typicode.com/swagger.json (manuell erstellen oder nutzen)

**Test-Schritte:**
1. Extension starten (F5)
2. "Matelio: Add Backend API" ausführen
   - Name: "JSONPlaceholder"
   - URL: (siehe oben)
   - Auth: none
3. Copilot Chat öffnen
4. Fragen:
   - "List all available backends"
   - "Get posts from JSONPlaceholder"
   - "Get user 1 from JSONPlaceholder"
5. Logs prüfen: `mcp-server/logs/`

**Alternative Test-APIs:**
- PokéAPI: https://pokeapi.co/api/v2/pokemon
- Dog CEO: https://dog.ceo/dog-api/
- REST Countries: https://restcountries.com/v3.1/all

### 4. Version Bump & Release (~10 Min)

**Tasks:**
- [ ] Version auf **0.2.0** erhöhen
  - `matelio-ai-hub-extension/package.json`
  - `mcp-server/package.json`

- [ ] CHANGELOG.md updaten
  ```markdown
  ## [0.2.0] - 2026-02-06
  
  ### Added
  - 🚀 API Discovery: Automatisches Erkennen von OpenAPI/Swagger APIs
  - 🔧 Dynamic Tool Generator: MCP Tools aus APIs generieren
  - 📦 Backend Registry: Persistente Speicherung von Backends
  - 🔑 Auth Support: API Key, Bearer, Basic Auth
  - 📝 Professional Logging: Winston mit Rotation
  - 6 neue MCP Tools für Backend-Management
  
  ### Improved
  - VS Code Commands für Backend-Verwaltung
  - Bessere Error Handling
  ```

- [ ] MCP Server kompilieren
  ```powershell
  cd c:\DEV\Matelio.RAG.Helix\mcp-server
  npm run build
  ```

- [ ] Compiled Dateien in Extension kopieren
  ```powershell
  xcopy /E /I /Y mcp-server\dist matelio-ai-hub-extension\mcp-server-dist
  ```

- [ ] Extension kompilieren
  ```powershell
  cd c:\DEV\Matelio.RAG.Helix\matelio-ai-hub-extension
  npm run compile
  ```

- [ ] Extension packen
  ```powershell
  npx @vscode/vsce package --allow-missing-repository
  ```

- [ ] Testen: `matelio-ai-hub-0.2.0.vsix` installieren

---

## 🎯 Phase 3 - Zukünftige Features

### Azure Container App Integration (Optional)
**Wann:** Wenn Batch-Jobs / große Datenmengen nötig

**Use Case:**
- SAP → Custom API Daten-Sync (große Mengen)
- Scheduled Tasks
- Server-to-Server Workflows

**Implementierung:**
1. Dockerfile für MCP Server
2. Azure Container App erstellen
3. Hybrid-Mode: Lokal + Cloud
4. MCP Server entscheidet: Lokal oder Cloud?

```typescript
if (dataSize > 1000 || scheduled) {
  await triggerAzureContainerApp(jobConfig);
} else {
  await processLocally(data);
}
```

### Weitere Ideen
- [ ] GraphQL Support
- [ ] OData Support (für SAP)
- [ ] OAuth2 Flow (interaktiv)
- [ ] API Response Caching
- [ ] Rate Limiting
- [ ] Webhooks
- [ ] API Monitoring Dashboard

---

## 📝 Notizen

### Architektur-Entscheidungen
- ✅ **Lokal** für Phase 1+2 (schnell, einfach, keine Kosten)
- 🚀 **Azure Container App** für Phase 3 (Batch-Jobs)
- ❌ **KEINE Azure Functions** (.NET Version-Chaos vermeiden)

### Team-Rollout
1. Phase 1: Team testet v0.1.0 (basic MCP)
2. Phase 2: Team testet v0.2.0 (API Discovery)
3. Feedback sammeln
4. Phase 3: Cloud-Integration (wenn nötig)

### Dependencies
- Node.js erforderlich auf Entwickler-PCs
- VS Code 1.85.0+
- Optional: Azure Subscription (Phase 3)

---

## ✅ Checkliste für morgen

- [ ] MCP Server Integration (index.ts)
- [ ] VS Code Commands erweitern
- [ ] Test mit JSONPlaceholder API
- [ ] Version 0.2.0 Release
- [ ] Team-Installation testen
- [ ] Dokumentation updaten

**Geschätzter Zeitaufwand:** 1-1.5 Stunden

---

**Erstellt am:** 05.02.2026  
**Letzte Aktualisierung:** 05.02.2026  
**Status:** Ready to continue
