# Matelio AI Hub - Benutzerhandbuch

## 🎯 Was ist Matelio AI Hub?

Matelio AI Hub ist eine VS Code Extension, die **automatisch C# Client-Code** aus OpenAPI und OData APIs generiert. Statt manuell DTOs, Services und Tests zu schreiben, gibst du einfach eine API-URL ein und bekommst production-ready Code.

## 📦 Installation

1. **Extension installieren**:
   - VSIX-Datei von deinem Admin bekommen: `matelio-ai-hub-0.1.0.vsix`
   - In VS Code: Rechtsklick auf VSIX → "Install Extension VSIX"
   - ODER: Über Terminal: `code --install-extension matelio-ai-hub-0.1.0.vsix`

2. **VS Code neu starten** (wichtig!)

3. **Verifizieren**: Command Palette öffnen (`Ctrl+Shift+P`) → "Matelio" eingeben → solltest Commands sehen

## 🚀 Schnellstart: Deine erste API in 3 Minuten

### Schritt 1: Backend API hinzufügen

1. **Command Palette öffnen**: `Ctrl+Shift+P` (Windows) oder `Cmd+Shift+P` (Mac)

2. **Command ausführen**: `Matelio: Add Backend API`

3. **Eingaben machen**:
   ```
   Backend Name: petstore
   Display Name: Petstore Demo API
   Backend Type: rest
   Base URL: https://petstore3.swagger.io/api/v3
   Discovery Method: OpenAPI/Swagger
   OpenAPI URL: https://petstore3.swagger.io/api/v3/openapi.json
   Authentication: None
   ```

4. **Warten**: Extension lädt die API und zeigt dir die gefundenen Endpoints:
   ```
   ✅ Discovered 20 endpoints from OpenAPI spec
   ```

### Schritt 2: Code generieren

1. **Command Palette**: `Ctrl+Shift+P` → `Matelio: Generate Client Code`

2. **Backend auswählen**: `Petstore Demo API`

3. **Eingaben machen**:
   ```
   Output directory: Generated
   Namespace: MyApp.PetstoreClient
   Generate tests?: Yes
   ```

4. **Warten**: Extension generiert Code:
   ```
   ✅ Generated 18 files:
     - Models/Pet.cs
     - Models/Order.cs
     - Models/Category.cs
     - Services/PetstoreClient.cs
     - Tests/PetstoreClientTests.cs
     ...
   ```

### Schritt 3: Code verwenden

Dein generierter Code ist sofort einsatzbereit:

```csharp
// In deinem Projekt:
using MyApp.PetstoreClient.Services;
using MyApp.PetstoreClient.Models;

// HttpClient via DI registrieren
services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
});

// Im Controller/Service verwenden
public class PetService
{
    private readonly PetstoreClient _client;

    public PetService(PetstoreClient client)
    {
        _client = client;
    }

    public async Task<Pet> GetPetAsync(long petId)
    {
        return await _client.GetPetByIdAsync(petId);
    }

    public async Task<Pet> CreatePetAsync(Pet newPet)
    {
        return await _client.AddPetAsync(newPet);
    }
}
```

## 📚 Detaillierte Workflows

### OpenAPI / REST API Integration

**Beispiel: SAP Document Intelligence API**

```
Command: Matelio: Add Backend API

Name: document_intelligence
Display Name: SAP Document Intelligence
Type: rest
URL: https://your-sap-instance.com/api/v1
OpenAPI URL: https://your-sap-instance.com/api/v1/swagger.json
Auth: API Key (im Header)
```

**Generierter Code:**
- ✅ DTOs mit Validation Attributes
- ✅ HttpClient Service mit allen Endpoints
- ✅ Error Handling & Logging
- ✅ Async/Await
- ✅ Cancellation Tokens
- ✅ Unit Tests mit Moq

### OData API Integration (SAP, Dynamics 365)

**Beispiel: SAP OData Service**

```
Command: Matelio: Add Backend API

Name: sap_odata
Display Name: SAP Business Partner
Type: odata
URL: https://sap-gateway.com/sap/opu/odata/sap/API_BUSINESS_PARTNER
```

Extension holt automatisch `$metadata` und generiert:

```csharp
// CRUD für jede EntitySet:
GetBusinessPartnersAsync($top, $skip, $filter, $orderby, $select, $expand)
GetBusinessPartnerByIdAsync(id)
CreateBusinessPartnerAsync(partner)
UpdateBusinessPartnerAsync(id, partner)
DeleteBusinessPartnerAsync(id)
```

**OData Query Options:**
```csharp
// Mit Filterung
var partners = await client.GetBusinessPartnersAsync(
    top: 100,
    filter: "Country eq 'DE'",
    orderby: "BusinessPartnerName",
    select: "BusinessPartnerID,BusinessPartnerName,Country"
);

// Mit Expand (Navigation Properties)
var partner = await client.GetBusinessPartnerByIdAsync(
    id: "1000000",
    expand: "Addresses,Contacts"
);
```

## 🎛️ Alle Commands

### 1. `Matelio: Add Backend API`
Fügt neue API-Backend-Konfiguration hinzu.

**Wann verwenden?** Wenn du eine neue API integrieren willst.

### 2. `Matelio: List Backends`
Zeigt alle konfigurierten Backends im Output-Panel.

**Wann verwenden?** Überblick über deine APIs bekommen.

### 3. `Matelio: Test Backend Connection`
Testet die Verbindung zu einem Backend.

**Wann verwenden?** API-Zugriff verifizieren, Fehler debuggen.

### 4. `Matelio: Generate Client Code`
Generiert kompletten Client-Code (DTOs + Service + Tests).

**Wann verwenden?** Neue API komplett integrieren.

### 5. `Matelio: Generate DTOs Only`
Generiert nur die DTOs/Models (ohne Service, ohne Tests).

**Wann verwenden?** Du willst nur die Datenmodelle, Service schreibst du selbst.

### 6. `Matelio: Preview Generated Code`
Zeigt Vorschau der zu generierenden Files.

**Wann verwenden?** Vor der Generierung checken, was kommt.

### 7. `Matelio: Start/Stop/Restart MCP Server`
Steuert den Model Context Protocol Server (für GitHub Copilot Integration).

**Wann verwenden?** Normalerweise automatisch, nur bei Problemen manuell.

## 🔧 Konfiguration

### VS Code Settings

Öffne Settings (`Ctrl+,`) → Suche "Matelio":

```json
{
  "matelioAiHub.backends": [
    {
      "name": "petstore",
      "displayName": "Petstore API",
      "type": "rest",
      "url": "https://petstore3.swagger.io/api/v3",
      "enabled": true,
      "auth": {
        "type": "none"
      }
    }
  ],
  "matelioAiHub.autoStart": true,
  "matelioAiHub.logLevel": "info"
}
```

### Authentication Types

**1. None** (öffentliche APIs):
```json
"auth": {
  "type": "none"
}
```

**2. API Key** (z.B. SAP):
```json
"auth": {
  "type": "apiKey",
  "apiKey": "your-secret-key",
  "headerName": "X-API-Key"
}
```

**3. Bearer Token** (OAuth):
```json
"auth": {
  "type": "bearer",
  "token": "your-jwt-token"
}
```

**4. Basic Auth**:
```json
"auth": {
  "type": "basic",
  "username": "admin",
  "password": "secret"
}
```

## 📊 Output Panel

Alle Extension-Logs gehen ins **Output Panel**:

1. View → Output (`Ctrl+Shift+U`)
2. Dropdown: "Matelio AI Hub" auswählen

**Wichtige Logs:**
```
===== Matelio AI Hub Extension Activated =====
Loaded 3 backends from configuration
=== Discovering API ===
Discovered 20 endpoints from OpenAPI spec
=== Generate Client Code ===
✅ Generated 18 files:
  - C:\Dev\MyProject\Generated\Models\Pet.cs
  - C:\Dev\MyProject\Generated\Services\PetstoreClient.cs
```

## 🐛 Troubleshooting

### Problem: "Backend does not have an OpenAPI specification"

**Lösung 1**: OpenAPI URL prüfen
- Öffne URL im Browser: `https://api.example.com/swagger.json`
- Sollte JSON zurückgeben mit `"openapi": "3.0.0"`

**Lösung 2**: Discovery Method ändern
- Probiere andere Pfade: `/swagger/v1/swagger.json`, `/api-docs`, `/openapi.json`

### Problem: "Code generation failed"

**Check Output Panel**:
- View → Output → "Matelio AI Hub"
- Suche nach ERROR-Zeilen

**Häufige Ursachen**:
- ❌ Workspace nicht geöffnet → Workspace öffnen
- ❌ Namespace ungültig → Nur Buchstaben und Punkte verwenden
- ❌ Output-Verzeichnis existiert nicht → Extension erstellt automatisch

### Problem: Extension Commands nicht sichtbar

**Lösung**:
1. VS Code komplett schließen (alle Fenster)
2. VS Code neu starten
3. Command Palette → "Developer: Reload Window"

### Problem: "Property 'fetchOpenAPISpec' does not exist"

**Lösung**: Extension neu installieren
```powershell
code --uninstall-extension matelio.matelio-ai-hub
code --install-extension matelio-ai-hub-0.1.0.vsix
```

## 💡 Best Practices

### 1. **Namespace-Struktur**
```
MyCompany.ApiClients.Petstore        ✅ Gut
MyCompany.Integration.SAP.OData      ✅ Gut
test                                 ❌ Schlecht
My-Company.API                       ❌ Schlecht (Bindestrich)
```

### 2. **Output-Verzeichnis**
```
Generated/                           ✅ Separate vom Projekt-Code
Clients/                             ✅ Klar benannt
src/                                 ❌ Vermischung mit eigenem Code
```

### 3. **Backend-Namen**
```
sap_business_partner                 ✅ snake_case, deskriptiv
petstore_demo                        ✅ Klar, eindeutig
api1                                 ❌ Unklar
SAP-API                              ❌ Bindestrich (lieber Unterstrich)
```

### 4. **Tests generieren**
- ✅ **JA** für Production-APIs (SAP, Dynamics, eigene APIs)
- ⚠️ **NEIN** für schnelle Prototypen oder Demo-APIs

### 5. **Code-Review nach Generierung**
```csharp
// 1. Prüfe DTOs auf fehlende Properties
// 2. Prüfe Service auf korrekte BaseURL
// 3. Prüfe Tests auf sinnvolle Test-Daten
// 4. Füge eigene Business-Logik hinzu
```

## 🔄 Typische Workflows

### Workflow 1: Neue REST API integrieren

```
1. Matelio: Add Backend API
   → Name: "my_api"
   → Type: rest
   → OpenAPI URL eingeben

2. Matelio: Test Backend Connection
   → Verifizieren dass es funktioniert

3. Matelio: Preview Generated Code
   → Checken welche Files generiert werden

4. Matelio: Generate Client Code
   → Namespace: "MyApp.ApiClients"
   → Output: "Generated"
   → Tests: Yes

5. Im Projekt verwenden:
   → NuGet Packages installieren (siehe unten)
   → HttpClient registrieren
   → Service nutzen
```

### Workflow 2: Nur DTOs generieren

```
1. Backend bereits hinzugefügt
2. Matelio: Generate DTOs Only
3. Nur Models/-Ordner wird erstellt
4. Eigene Service-Klasse schreiben
```

### Workflow 3: OData API (SAP)

```
1. Matelio: Add Backend API
   → Type: odata
   → URL: https://sap-gateway/odata-service
   → Auth: Basic (SAP-User/Password)

2. Extension holt automatisch $metadata

3. Matelio: Generate Client Code
   → Bekommt ODataResponse<T> + alle CRUD-Methoden

4. Im Code nutzen:
   var products = await client.GetProductsAsync(
       top: 100,
       filter: "Price gt 100",
       orderby: "Name"
   );
```

## 📦 NuGet Dependencies

Nach der Code-Generierung musst du diese NuGet-Packages installieren:

### Für generierte Services:
```xml
<PackageReference Include="Microsoft.Extensions.Http" Version="8.0.0" />
<PackageReference Include="Microsoft.Extensions.Logging.Abstractions" Version="8.0.0" />
<PackageReference Include="System.Text.Json" Version="8.0.0" />
```

### Für generierte Tests:
```xml
<PackageReference Include="xunit" Version="2.6.0" />
<PackageReference Include="Moq" Version="4.20.0" />
<PackageReference Include="FluentAssertions" Version="6.12.0" />
<PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.8.0" />
```

## 🎓 Beispiel-Projekt

### Projekt-Struktur nach Generierung:

```
MyProject/
├── Generated/                          # Von Extension generiert
│   ├── Models/
│   │   ├── Pet.cs
│   │   ├── Order.cs
│   │   └── PetStatus.cs
│   ├── Services/
│   │   └── PetstoreClient.cs
│   └── Tests/
│       └── PetstoreClientTests.cs
├── MyProject.csproj
└── Program.cs
```

### Startup.cs / Program.cs:

```csharp
using MyApp.PetstoreClient.Services;

var builder = WebApplication.CreateBuilder(args);

// HttpClient für Petstore registrieren
builder.Services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
    client.Timeout = TimeSpan.FromSeconds(30);
});

var app = builder.Build();
app.Run();
```

### Controller:

```csharp
using Microsoft.AspNetCore.Mvc;
using MyApp.PetstoreClient.Services;
using MyApp.PetstoreClient.Models;

[ApiController]
[Route("api/[controller]")]
public class PetsController : ControllerBase
{
    private readonly PetstoreClient _client;
    private readonly ILogger<PetsController> _logger;

    public PetsController(PetstoreClient client, ILogger<PetsController> logger)
    {
        _client = client;
        _logger = logger;
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Pet>> GetPet(long id)
    {
        try
        {
            var pet = await _client.GetPetByIdAsync(id);
            return Ok(pet);
        }
        catch (PetstoreClientException ex)
        {
            _logger.LogError(ex, "Failed to get pet {PetId}", id);
            return StatusCode(500, "Failed to retrieve pet");
        }
    }

    [HttpPost]
    public async Task<ActionResult<Pet>> CreatePet([FromBody] Pet pet)
    {
        var created = await _client.AddPetAsync(pet);
        return CreatedAtAction(nameof(GetPet), new { id = created.Id }, created);
    }
}
```

## 🔐 Sicherheit

### API Keys NICHT im Code speichern!

**❌ Schlecht:**
```json
"auth": {
  "type": "apiKey",
  "apiKey": "secret-key-123"  // NICHT committen!
}
```

**✅ Gut - Secrets in User Settings:**
```json
// Workspace-Settings (.vscode/settings.json) - ohne Secrets
{
  "matelioAiHub.backends": [
    {
      "name": "sap_api",
      "url": "https://sap-gateway.com",
      "auth": { "type": "apiKey" }
    }
  ]
}

// User-Settings (persönlich, nicht committed)
{
  "matelioAiHub.backends": [
    {
      "name": "sap_api",
      "auth": {
        "apiKey": "${SAP_API_KEY}"  // Aus Umgebungsvariable
      }
    }
  ]
}
```

## 📞 Support

### Bei Problemen:

1. **Output Panel checken**: View → Output → "Matelio AI Hub"
2. **GitHub Issues**: (Link zu deinem Repo)
3. **Team-Chat**: Frag deine Kollegen
4. **Logs sammeln**: Kopiere Output Panel Content

### Nützliche Logs für Debugging:

```
View → Output → "Matelio AI Hub"
→ Kopiere alle Zeilen mit "ERROR" oder "WARNING"
→ Poste im Support-Channel
```

## 🚀 Erweiterte Features

### API Mapping Editor

Der **API Mapping Editor** hilft dir, Felder zwischen zwei APIs visuell zu mappen und automatisch Orchestrator-Code zu generieren.

#### Öffnen des Mapping Editors

**Command Palette**: `Ctrl+Shift+P` → `Matelio: Open API Mapping Editor`

#### Feature 1: Backend zu Backend Mapping

**Use Case**: Du willst Daten von einer API in eine andere transformieren (z.B. SAP → Dynamics 365)

**Schritte:**

1. **Source Backend wählen**:
   - Dropdown: "Select Backend..." → z.B. "SAP Business Partner"
   - Schema auswählen: z.B. "BusinessPartner"
   - Felder werden geladen und angezeigt

2. **Target Backend wählen**:
   - Dropdown: "Select Backend..." → z.B. "Dynamics CRM"
   - Schema auswählen: z.B. "Contact"
   - Felder werden geladen und angezeigt

3. **Manuelles Mapping**:
   - Drag & Drop: Feld von Source → Feld auf Target ziehen
   - Oder: Klick auf Source-Feld, dann Klick auf Target-Feld
   - Verbindungslinie wird gezeichnet

4. **Auto-Mapping**:
   - Button: **🔄 Auto Map** klicken
   - KI schlägt Mappings vor basierend auf:
     - Exakte Namensübereinstimmung (100% Confidence)
     - Ähnliche Namen (Levenshtein-Distanz)
     - Kompatible Datentypen
   - Nur Mappings mit ≥90% Confidence werden automatisch erstellt

5. **Mappings löschen**:
   - Hover über gemapptes Feld → **✕** Button erscheint
   - Oder: Shift + Klick auf Verbindungslinie

6. **Code generieren**:
   - Button: **⚡ Generate Code**
   - Orchestrator-Code wird erstellt mit allen Mappings

#### Feature 2: Excel/CSV zu Backend Mapping

**Use Case**: Du hast eine Excel-Datei mit Daten und willst sie in eine API importieren

**Schritte:**

1. **Datei importieren**:
   - Source-Seite: Button **📁 Import File** klicken
   - Datei auswählen (.xlsx, .xls, .csv, .txt)
   - Erste Zeile = Feldnamen (bei CSV/TXT: Trennung durch `;`)
   - Bei Excel: Automatische Typerkennung aus zweiter Zeile

2. **Target Backend wählen**:
   - Dropdown: Backend auswählen
   - Schema auswählen
   - Felder werden geladen

3. **Mapping erstellen**:
   - Wie oben: Manuell oder Auto-Map
   - Excel-Spalten → API-Felder

4. **Code generieren**:
   - Erstellt Import-Logic für deine Datei

**Beispiel Excel-Struktur:**
```
| name1  | lifnr | loekz | stras      | ort01  |
|--------|-------|-------|------------|--------|
| Müller | 12345 | X     | Hauptstr 1 | Berlin |
```

Wird importiert als:
- `name1` (string)
- `lifnr` (number)
- `loekz` (string)
- `stras` (string)
- `ort01` (string)

**CSV-Format (Trennung durch `;`):**
```csv
name1;lifnr;loekz;stras;ort01
Müller;12345;X;Hauptstr 1;Berlin
```

#### Mapping Editor Features im Detail

**✅ Unterstützte Dateiformate:**
- Excel (.xlsx, .xls) - mit automatischer Typerkennung
- CSV (.csv) - Trennung durch `;`
- Text (.txt) - Trennung durch `;`

**✅ Intelligente Features:**
- **1:n Validierung**: Ein Feld kann nur einmal gemappt werden
- **Scroll-responsive Lines**: Verbindungslinien bleiben bei Scroll sichtbar
- **Confidence Scoring**: KI bewertet Mapping-Qualität (0-100%)
- **Type Compatibility**: Prüft ob Datentypen kompatibel sind
- **Bereits-gemappt-Filter**: Auto-Map überspringt bereits gemappte Felder

**✅ UI-Features:**
- Drag & Drop für Mappings
- Click-to-connect (Source klicken, dann Target klicken)
- Hover-Effekte zeigen Mapping-Details
- Delete-Button (✕) auf gemappten Feldern
- Shift+Click auf Line zum Löschen
- Status-Bar zeigt Mapping-Count

**⚙️ Generierter Code:**
Der Mapping Editor erstellt einen Orchestrator mit:
- Automatischen Transformationen
- Error Handling
- Logging
- Validation
- Async/Await

### GitHub Copilot Integration

Die Extension startet einen **MCP Server**, der GitHub Copilot Zugriff auf deine konfigurierten APIs gibt:

**Aktivierung (automatisch beim Start)**:
- Status Bar zeigt: "✓ MCP Running"
- Copilot kann jetzt deine Backend-APIs abfragen

**Nutzung in Copilot Chat**:
```
Du: "Liste alle Endpoints vom Petstore Backend"
Copilot: "Das Petstore Backend hat 20 Endpoints: ..."

Du: "Generiere einen Service für Petstore"
Copilot: (nutzt Extension-Commands automatisch)
```

### Multi-Backend Management

Du kannst beliebig viele Backends parallel verwalten:

```json
{
  "matelioAiHub.backends": [
    { "name": "petstore", "type": "rest", ... },
    { "name": "sap_odata", "type": "odata", ... },
    { "name": "dynamics", "type": "odata", ... },
    { "name": "sharepoint", "type": "odata", ... }
  ]
}
```

Alle sind gleichzeitig verfügbar für Code-Generierung!

---

## 📝 Zusammenfassung

**3 Schritte zum fertigen Client-Code:**

1. **Backend hinzufügen**: `Matelio: Add Backend API`
2. **Code generieren**: `Matelio: Generate Client Code`
3. **Im Projekt nutzen**: HttpClient registrieren, Service verwenden

**Unterstützte API-Typen:**
- ✅ OpenAPI 3.0 / Swagger (REST APIs)
- ✅ OData v4 (SAP, Dynamics 365, SharePoint)

**Was du bekommst:**
- ✅ Production-ready C# Code
- ✅ DTOs mit Validation
- ✅ HttpClient Services mit Error Handling
- ✅ Unit Tests mit Moq
- ✅ Async/Await, Logging, Cancellation

**Zeit gespart:** 
- Manuell: 2-3 Tage für komplette API-Integration
- Mit Extension: 5 Minuten ⚡

Viel Erfolg! 🚀
