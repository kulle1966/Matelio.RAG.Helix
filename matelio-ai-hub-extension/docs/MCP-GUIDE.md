# Model Context Protocol (MCP) - Wie funktioniert's?

## 🤖 Was ist MCP?

**Model Context Protocol (MCP)** ist ein Protokoll von Anthropic, das es AI-Assistenten (wie GitHub Copilot) erlaubt, mit externen Tools und Datenquellen zu kommunizieren.

Matelio AI Hub nutzt MCP, um **GitHub Copilot** Zugriff auf deine konfigurierten Backend-APIs zu geben.

## 🏗️ Architektur

```
┌─────────────────────┐
│  VS Code Editor     │
│  ┌───────────────┐  │
│  │ GitHub Copilot│  │
│  └───────┬───────┘  │
│          │ MCP      │
│          ↓          │
│  ┌───────────────┐  │
│  │ Matelio AI Hub│  │
│  │ MCP Server    │  │
│  └───────┬───────┘  │
│          │          │
└──────────┼──────────┘
           │
           ↓
    ┌──────────────┐
    │ Backend APIs │
    │ - Petstore   │
    │ - SAP OData  │
    │ - Dynamics   │
    └──────────────┘
```

## 🔄 Wie MCP klassisch genutzt wird

### Schritt 1: Extension installiert & aktiviert

Wenn du Matelio AI Hub installierst und VS Code startest:

```
1. Extension aktiviert sich automatisch
2. MCP Server startet im Hintergrund
3. Status Bar zeigt: "✓ MCP Running"
```

Du musst **nichts manuell machen** - alles läuft automatisch!

### Schritt 2: Backends konfigurieren

Du fügst Backends über Commands hinzu:

```
Ctrl+Shift+P → "Matelio: Add Backend API"
→ Name: petstore
→ URL: https://petstore3.swagger.io/api/v3
```

**Was passiert intern:**
1. Extension speichert Backend in VS Code Settings
2. MCP Server lädt Backend-Konfiguration
3. GitHub Copilot kann jetzt darauf zugreifen

### Schritt 3: GitHub Copilot nutzt MCP

**Klassische Nutzung:**

#### 🎯 Szenario 1: Backend-Informationen abfragen

**Du in Copilot Chat:**
```
"Welche Backends sind konfiguriert?"
```

**Copilot intern:**
1. Erkennt, dass du Infos über Backends willst
2. Ruft MCP Server Tool auf: `list_backends`
3. Bekommt Liste aller konfigurierten APIs

**Copilot antwortet:**
```
Du hast 3 Backends konfiguriert:
1. Petstore (REST) - https://petstore3.swagger.io/api/v3
2. SAP OData (OData) - https://sap-gateway.com/...
3. Document Intelligence (REST) - https://doc-intel.com/...
```

#### 🎯 Szenario 2: API-Schema abfragen

**Du in Copilot Chat:**
```
"Welche Endpoints hat das Petstore Backend?"
```

**Copilot intern:**
1. Ruft MCP Tool auf: `discover_api` mit Backend "petstore"
2. Extension holt OpenAPI-Spec von der URL
3. Parst Spec und gibt Endpoint-Liste zurück

**Copilot antwortet:**
```
Das Petstore Backend hat 20 Endpoints:
- GET /pet/{petId} - Get pet by ID
- POST /pet - Add a new pet
- PUT /pet - Update existing pet
- DELETE /pet/{petId} - Delete pet
...
```

#### 🎯 Szenario 3: Code-Generierung beauftragen

**Du in Copilot Chat:**
```
"Generiere einen C# Client für das Petstore Backend"
```

**Copilot intern:**
1. Weiß durch MCP, dass Matelio AI Hub das kann
2. Schlägt vor: VS Code Command `Matelio: Generate Client Code` auszuführen
3. ODER: Nutzt MCP Tool direkt (wenn implementiert)

**Copilot antwortet:**
```
Ich führe den Code-Generator aus...
✅ Erfolgreich! Generiert:
- 15 DTOs in Generated/Models/
- 1 Service in Generated/Services/
- 1 Test in Generated/Tests/

Du kannst den Client so nutzen:
[Code-Beispiel]
```

#### 🎯 Szenario 4: Backend-Verbindung testen

**Du in Copilot Chat:**
```
"Teste die Verbindung zum SAP Backend"
```

**Copilot intern:**
1. Ruft MCP Tool auf: `test_backend` mit Backend "sap_odata"
2. Extension macht HTTP-Request zur API
3. Gibt Ergebnis zurück (Success/Failure)

**Copilot antwortet:**
```
✅ Verbindung erfolgreich!
- Status: 200 OK
- Response Time: 245ms
- Endpoints erreichbar: 45

SAP OData Backend ist einsatzbereit.
```

## 🛠️ MCP Tools (die Copilot nutzen kann)

Die Extension stellt diese **MCP Tools** bereit:

### 1. `list_backends`
**Was:** Liste aller konfigurierten Backend-APIs
**Wann:** Copilot will Überblick über verfügbare APIs

### 2. `add_backend`
**Was:** Neue Backend-API hinzufügen
**Wann:** Du willst per Chat eine API konfigurieren

### 3. `remove_backend`
**Was:** Backend-API entfernen
**Wann:** API nicht mehr benötigt

### 4. `test_backend`
**Was:** API-Verbindung testen
**Wann:** Prüfen ob API erreichbar ist

### 5. `discover_api`
**Was:** API-Schema abrufen (OpenAPI/OData $metadata)
**Wann:** Copilot will wissen welche Endpoints/Models existieren

### 6. `generate_code` (geplant)
**Was:** Code-Generierung direkt über MCP triggern
**Wann:** Copilot will automatisch Client-Code erstellen

## 💬 Typische Copilot-Konversationen

### Konversation 1: Neue API erkunden

```
Du: "Ich habe eine neue API: https://api.example.com/swagger.json"

Copilot: "Soll ich die API für dich hinzufügen?"

Du: "Ja, Name: example_api"

Copilot: [Ruft MCP Tool add_backend auf]
         "✅ API hinzugefügt! Gefunden: 15 Endpoints.
          Soll ich einen Client generieren?"

Du: "Ja, Namespace MyApp.ExampleClient"

Copilot: [Triggert Code-Generierung]
         "✅ Client generiert! [Code-Beispiel]"
```

### Konversation 2: Problem debuggen

```
Du: "Mein SAP-Client funktioniert nicht"

Copilot: "Lass mich die Verbindung prüfen..."
         [Ruft test_backend auf]
         
         "❌ Verbindung fehlgeschlagen: 401 Unauthorized
          
          Problem: Authentifizierung fehlt oder ungültig.
          
          Deine aktuelle Konfiguration:
          - Auth Type: apiKey
          - Header: X-API-Key
          
          Lösungen:
          1. API Key in VS Code Settings aktualisieren
          2. Oder: Auf Bearer Token umstellen"

Du: "Wie aktualisiere ich den API Key?"

Copilot: "Öffne Settings (Ctrl+,) und suche 'matelioAiHub.backends'.
          [Zeigt Beispiel-Konfiguration]"
```

### Konversation 3: Code-Review

```
Du: "Review meinen generierten PetstoreClient"

Copilot: [Ruft discover_api auf um Schema zu prüfen]
         
         "Ich habe den Client analysiert:
         
         ✅ Gut:
         - Alle 20 Endpoints implementiert
         - Error Handling vorhanden
         - Async/Await korrekt
         
         ⚠️ Verbesserungsvorschläge:
         - BaseURL sollte aus Configuration kommen
         - Retry-Policy hinzufügen für transiente Fehler
         - Rate Limiting für API beachten
         
         Soll ich Code-Beispiele zeigen?"
```

## 🎭 Hinter den Kulissen

### Was passiert, wenn Copilot ein MCP Tool aufruft?

```
1. Copilot Chat erkennt Anfrage
   ↓
2. Entscheidet: "Ich brauche Tool X"
   ↓
3. Sendet MCP Request an Extension:
   {
     "tool": "list_backends",
     "arguments": {}
   }
   ↓
4. Extension führt Tool aus:
   - Liest Backends aus Settings
   - Formatiert Daten
   ↓
5. Gibt Result zurück:
   {
     "backends": [
       { "name": "petstore", "url": "...", ... }
     ]
   }
   ↓
6. Copilot verarbeitet Antwort
   ↓
7. Zeigt dir das Ergebnis im Chat
```

### MCP Server Lifecycle

```
VS Code startet
    ↓
Extension aktiviert (onStartupFinished)
    ↓
startMcpServer() aufgerufen
    ↓
Node.js Prozess gestartet (mcp-server-dist/index.js)
    ↓
Server hört auf stdio (stdin/stdout)
    ↓
Status Bar: "✓ MCP Running"
    ↓
Server läuft bis VS Code schließt
```

## 🔧 MCP Server Kontrolle

### Status prüfen
```
Status Bar → "✓ MCP Running" = Alles gut
Status Bar → "⊗ MCP Stopped" = Server aus
Status Bar → "⚠ MCP Error" = Problem
```

### Manuell steuern
```
Ctrl+Shift+P → "Matelio: Start MCP Server"
Ctrl+Shift+P → "Matelio: Stop MCP Server"
Ctrl+Shift+P → "Matelio: Restart MCP Server"
```

### Logs checken
```
View → Output → "Matelio AI Hub"

Typische Logs:
- "Starting Matelio MCP Server..."
- "MCP Server started on stdio"
- "Received MCP request: list_backends"
- "Sent MCP response: 3 backends"
```

## 🆚 Mit vs. Ohne MCP

### ❌ Ohne MCP (klassische Extension)

```
Du: Manuell Backends konfigurieren
    ↓
Du: Command ausführen "Generate Client Code"
    ↓
Du: Code manuell in Projekt integrieren
    ↓
Du: HttpClient registrieren
    ↓
Du: Service nutzen
```

### ✅ Mit MCP (AI-gestützt)

```
Du in Copilot Chat: "Integriere Petstore API"
    ↓
Copilot: [Automatisch Backend hinzufügen]
    ↓
Copilot: [Automatisch Code generieren]
    ↓
Copilot: [Zeigt Integration-Code]
    ↓
Du: Kopierst Code, fertig!
```

**Zeit gespart:** 15 Minuten → 2 Minuten ⚡

## 🎓 Best Practices mit MCP

### 1. Klare Anfragen an Copilot
```
✅ "Generiere einen C# Client für das Petstore Backend"
✅ "Teste die Verbindung zu SAP OData"
✅ "Zeig mir alle verfügbaren Backends"

❌ "Mach was mit der API" (zu vage)
❌ "API" (zu kurz, unklar)
```

### 2. Backends gut benennen
```
✅ petstore_demo
✅ sap_business_partner
✅ dynamics_customers

❌ api1
❌ test
❌ backend
```

Copilot arbeitet besser mit beschreibenden Namen!

### 3. MCP + manuelle Commands kombinieren
```
- Schnell erkunden: MCP über Copilot Chat
- Präzise Kontrolle: Manuelle Commands (Ctrl+Shift+P)
- Best of both: Copilot schlägt vor, du bestätigst
```

## 🔐 Sicherheit & Privatsphäre

### Was sendet MCP?
- ✅ Backend-Namen, URLs, API-Typen
- ✅ API-Schema (OpenAPI/OData Metadata)
- ✅ Generierungs-Optionen (Namespace, Output-Dir)

### Was sendet MCP NICHT?
- ❌ Keine API Keys oder Secrets
- ❌ Keine generierten Code-Inhalte (außer du fragst explizit)
- ❌ Keine internen Daten deines Unternehmens

**Alles bleibt lokal in VS Code!**

## 📊 MCP vs. direkte API-Calls

### Copilot kann (mit MCP):
```
✅ Liste aller Backends abrufen
✅ API-Schema discovern
✅ Backend-Verbindung testen
✅ Code-Generierung beauftragen (über Command)
✅ Best Practices vorschlagen
```

### Copilot kann NICHT (ohne direkten Zugriff):
```
❌ Direkt API-Requests an deine Backends machen
❌ Daten aus Datenbanken lesen
❌ Files außerhalb Workspace ändern
```

**MCP ist eine sichere Brücke zwischen Copilot und deinen Tools!**

---

## 🎉 Zusammenfassung

**MCP ermöglicht:**
- 🤖 Copilot weiß, welche APIs du hast
- 🔍 Copilot kann API-Schemas abfragen
- 🛠️ Copilot kann Code-Generierung triggern
- 💬 Natürliche Konversation statt Commands

**Typischer Flow:**
1. Du: "Integriere Petstore API"
2. Copilot: [Nutzt MCP Tools automatisch]
3. Copilot: "✅ Fertig, hier ist dein Client-Code"

**Zeit gespart: 95%** durch AI-Automation! ⚡

---

**Mehr Infos:**
- User Guide: `docs/USER-GUIDE.md`
- Quick Reference: `docs/QUICK-REFERENCE.md`
- MCP Spec: https://modelcontextprotocol.io/
