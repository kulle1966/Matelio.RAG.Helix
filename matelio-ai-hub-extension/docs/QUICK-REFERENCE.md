# Matelio AI Hub - Quick Reference

## ⚡ Schnellstart in 60 Sekunden

### 1️⃣ Backend hinzufügen
```
Ctrl+Shift+P → "Matelio: Add Backend API"
→ Name: petstore
→ Type: rest  
→ URL: https://petstore3.swagger.io/api/v3
→ OpenAPI URL: https://petstore3.swagger.io/api/v3/openapi.json
```

### 2️⃣ Code generieren
```
Ctrl+Shift+P → "Matelio: Generate Client Code"
→ Backend: Petstore
→ Namespace: MyApp.PetstoreClient
→ Output: Generated
→ Tests: Yes
```

### 3️⃣ Code verwenden
```csharp
// Startup
services.AddHttpClient<PetstoreClient>(c => 
    c.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3"));

// Controller
private readonly PetstoreClient _client;
var pet = await _client.GetPetByIdAsync(123);
```

---

## 📋 Alle Commands

| Command | Wann verwenden |
|---------|----------------|
| `Add Backend API` | Neue API hinzufügen |
| `List Backends` | Überblick über APIs |
| `Test Connection` | API-Zugriff prüfen |
| `Generate Client Code` | Kompletten Code generieren (DTOs+Service+Tests) |
| `Generate DTOs Only` | Nur Datenmodelle generieren |
| `Preview Code` | Vorschau vor Generierung |

---

## 🔧 Backend Types

### REST API (OpenAPI)
```json
{
  "type": "rest",
  "url": "https://api.example.com",
  "openapi": "https://api.example.com/swagger.json"
}
```
**Beispiele:** Petstore, eigene REST APIs, Azure Functions

### OData API
```json
{
  "type": "odata",
  "url": "https://gateway.com/odata-service"
}
```
**Beispiele:** SAP, Dynamics 365, SharePoint Online

---

## 🔐 Authentication

### None (öffentlich)
```json
"auth": { "type": "none" }
```

### API Key
```json
"auth": { 
  "type": "apiKey",
  "apiKey": "your-key",
  "headerName": "X-API-Key"
}
```

### Bearer Token (OAuth)
```json
"auth": { 
  "type": "bearer",
  "token": "your-jwt-token"
}
```

### Basic Auth
```json
"auth": { 
  "type": "basic",
  "username": "admin",
  "password": "secret"
}
```

---

## 📦 NuGet Packages

Nach Generierung installieren:

```xml
<!-- Für Services -->
<PackageReference Include="Microsoft.Extensions.Http" Version="8.0.0" />
<PackageReference Include="Microsoft.Extensions.Logging.Abstractions" Version="8.0.0" />

<!-- Für Tests -->
<PackageReference Include="xunit" Version="2.6.0" />
<PackageReference Include="Moq" Version="4.20.0" />
<PackageReference Include="FluentAssertions" Version="6.12.0" />
```

---

## 🎯 Typische Use Cases

### REST API → C# Client
```
1. Add Backend (REST, OpenAPI URL)
2. Generate Client Code
3. Registriere HttpClient in Startup
4. Nutze Service in deinem Code
```

### SAP OData → C# Client
```
1. Add Backend (OData, SAP Gateway URL)
2. Generate Client Code
3. Nutze CRUD + Query Options ($filter, $expand)
```

### Nur DTOs generieren
```
1. Generate DTOs Only
2. Eigene Service-Klasse schreiben
3. DTOs für Deserialisierung nutzen
```

---

## 🐛 Troubleshooting

| Problem | Lösung |
|---------|--------|
| Commands nicht sichtbar | VS Code neu starten |
| "No OpenAPI spec" | OpenAPI URL im Browser testen |
| "No workspace open" | Workspace/Ordner öffnen |
| Fehler beim Generieren | Output Panel checken (`Ctrl+Shift+U`) |

**Output Panel:** View → Output → "Matelio AI Hub"

---

## 💡 Best Practices

✅ **DO:**
- Namespace wie `MyCompany.ApiClients.ServiceName`
- Output in `Generated/` oder `Clients/`
- Tests für Production-APIs generieren
- API Keys aus Settings nehmen

❌ **DON'T:**
- Namespace mit Bindestrichen oder Sonderzeichen
- Output direkt in `src/` (Vermischung)
- API Keys im Code committen
- Backend-Namen mit Leerzeichen

---

## 📊 Was du bekommst

### Generierte Files:
```
Generated/
├── Models/           # DTOs mit Validation
│   ├── Pet.cs
│   ├── Order.cs
│   └── PetStatus.cs (Enum)
├── Services/         # HttpClient Service
│   └── PetstoreClient.cs
└── Tests/           # xUnit + Moq
    └── PetstoreClientTests.cs
```

### Code-Features:
- ✅ Async/Await
- ✅ Error Handling & Logging
- ✅ Cancellation Tokens
- ✅ JSON Serialization
- ✅ Validation Attributes
- ✅ XML Documentation

---

## 🚀 OData Query Options

```csharp
// Collection mit Filter
var customers = await client.GetCustomersAsync(
    top: 100,                        // Top 100
    skip: 0,                         // Pagination
    filter: "Country eq 'DE'",       // WHERE
    orderby: "Name desc",            // ORDER BY
    select: "Id,Name,Country",       // SELECT columns
    expand: "Addresses,Contacts"     // JOIN
);

// Single mit Expand
var customer = await client.GetCustomerByIdAsync(
    id: "12345",
    expand: "Orders($expand=OrderLines)"  // Nested expand
);
```

---

## 🔄 Workflow-Cheat-Sheet

### Neue REST API
```
Add Backend → Test Connection → Preview → Generate → Install NuGet → Use
```

### Neue OData API
```
Add Backend (Type: odata) → Generate → Use CRUD + Queries
```

### API Updated (neues Spec)
```
Generate Client Code erneut → Überschreiben: No → Diff prüfen
```

---

## 📞 Hilfe

1. **Output Panel** prüfen: `Ctrl+Shift+U` → "Matelio AI Hub"
2. **User Guide** lesen: `docs/USER-GUIDE.md`
3. **Team fragen** oder **GitHub Issues**

---

## ⌨️ Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Command Palette | `Ctrl+Shift+P` (Win) / `Cmd+Shift+P` (Mac) |
| Output Panel | `Ctrl+Shift+U` |
| Settings | `Ctrl+,` |

---

**🎉 Happy Coding!**

Zeit gespart: Manuelle Integration (2-3 Tage) → Mit Extension (5 Minuten) ⚡
