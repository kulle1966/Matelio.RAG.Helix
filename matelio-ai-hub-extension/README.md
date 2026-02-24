# Matelio AI Hub - VS Code Extension

**AI-powered API client code generation and visual API mapping**

🚀 Generate production-ready C# client code from OpenAPI and OData APIs in seconds!  
🎨 Visually map API fields with drag & drop and AI-powered suggestions!  
📊 Import Excel/CSV files and map them to your APIs!

## 🌟 Features

### Code Generation
✅ **OpenAPI 3.0 Support** - Complete REST API client generation  
✅ **OData v4 Support** - SAP, Dynamics 365, SharePoint integration  
✅ **Automatic Code Generation** - DTOs, Services, and Tests  
✅ **Professional Code Quality** - Validation, Error Handling, Logging  
✅ **Unit Tests Included** - xUnit with Moq and FluentAssertions  

### Visual API Mapping
✨ **Drag & Drop Mapping** - Visual field mapping between APIs  
🤖 **AI-Powered Auto-Mapping** - Intelligent field matching with confidence scores  
📁 **File Import Support** - Excel (.xlsx, .xls), CSV, and TXT files  
🔄 **Type Detection** - Automatic data type recognition from Excel  
✏️ **Easy Editing** - Delete mappings with hover button or Shift+Click  
⚡ **Orchestrator Generation** - Auto-generate transformation code  

### Integration
🔌 **Model Context Protocol (MCP)** - GitHub Copilot integration  
🔧 **Multi-Backend Management** - Configure multiple APIs  
📋 **Settings Sync** - Share backend configurations with your team  

## 📚 Documentation

- **[User Guide](docs/USER-GUIDE.md)** - Complete usage instructions (25+ pages)
- **[Quick Reference](docs/QUICK-REFERENCE.md)** - Cheat sheet for common tasks
- **[Testing Guide](docs/TESTING-GUIDE.md)** - How to test generated clients
- **[MCP Guide](docs/MCP-GUIDE.md)** - How GitHub Copilot integration works

## 🚀 Quick Start

### Option 1: Generate Client Code from API

#### 1. Add a Backend API
```
Ctrl+Shift+P → "Matelio: Add Backend API"
→ Name: petstore
→ Type: rest
→ URL: https://petstore3.swagger.io/api/v3
→ OpenAPI URL: https://petstore3.swagger.io/api/v3/openapi.json
```

#### 2. Generate Client Code
```
Ctrl+Shift+P → "Matelio: Generate Client Code"
→ Backend: Petstore
→ Namespace: MyApp.PetstoreClient
→ Output: Generated
→ Tests: Yes
```

#### 3. Use in Your Code
```csharp
// Startup configuration
services.AddHttpClient<PetstoreClient>(client => 
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3"));

// In your service/controller
private readonly PetstoreClient _client;
var pet = await _client.GetPetByIdAsync(123);
```

**That's it! You saved 2-3 days of manual coding.** ⚡

### Option 2: Visual API Mapping

#### 1. Open Mapping Editor
```
Ctrl+Shift+P → "Matelio: Open API Mapping Editor"
```

#### 2. Map API to API
- **Source**: Select backend → Select schema → Fields load
- **Target**: Select backend → Select schema → Fields load
- **Map**: Drag & Drop fields OR click source then target
- **Auto-Map**: Click 🔄 button for AI suggestions (≥90% confidence)

#### 3. Map Excel/CSV to API
- **Source**: Click 📁 Import File → Select .xlsx/.csv/.txt file
  - Excel: First row = headers, automatic type detection
  - CSV/TXT: First row = headers (separated by `;`)
- **Target**: Select backend → Select schema
- **Map**: Use Auto-Map or manual drag & drop

#### 4. Generate Orchestrator Code
```
Click "⚡ Generate Code" button
→ Creates transformation logic with error handling
```

**Supported File Formats:**
- ✅ Excel (.xlsx, .xls) - with automatic type detection
- ✅ CSV (.csv) - semicolon separated (`;`)
- ✅ Text (.txt) - semicolon separated (`;`)

**Example Excel:**
```
| name1  | lifnr | loekz | betrag |
|--------|-------|-------|--------|
| Test   | 12345 | X     | 99.50  |
```
Imports as: `name1` (string), `lifnr` (number), `loekz` (string), `betrag` (number)

## 📦 Installation

```powershell
# Install extension
code --install-extension matelio-ai-hub-0.1.0.vsix

# Reload VS Code
Ctrl+Shift+P → "Developer: Reload Window"
```

## 🎨 API Mapping Editor Features

### Intelligent Mapping
- **Exact Match Detection**: 100% confidence for identical field names + types
- **Similarity Scoring**: Levenshtein distance for fuzzy matching
- **Type Compatibility**: Checks if data types can be mapped
- **1:n Prevention**: Each field can only be mapped once
- **Already-Mapped Filter**: Auto-Map skips already mapped fields

### User Interface
- **Drag & Drop**: Visual field mapping
- **Click-to-Connect**: Click source, then target
- **Hover Effects**: Show mapping details on hover
- **Delete Button (✕)**: Appears on hover over mapped fields
- **Shift+Click**: Delete mapping by clicking connection line
- **Scroll-Responsive**: Lines stay connected during scroll
- **Status Bar**: Shows mapping count in real-time

### File Import
- **Excel Support**: First row as headers, type detection from data
- **CSV Support**: Semicolon-separated values (`;`)
- **Type Detection**: Automatically detects number, string, boolean
- **Sheet Info**: Shows which Excel sheet was imported

## 🔧 Configuration

### Workspace Settings (.vscode/settings.json)
```json
{
  "matelioAiHub.backends": [
    {
      "name": "sap_test",
      "displayName": "SAP Test System",
      "type": "rest-api",
      "url": "https://stammdatenimport.dev.matelio.orbdev01.de",
      "openApiUrl": "https://stammdatenimport.dev.matelio.orbdev01.de/swagger/v1/swagger.json",
      "enabled": true
    }
  ]
}
```

## 📊 Generated Code Structure

```
Generated/
├── Models/
│   ├── Pet.cs              # DTOs with validation
│   ├── Order.cs
│   └── PetStatus.cs        # Enums
├── Services/
│   └── PetstoreClient.cs   # HTTP client service
└── Tests/
    └── PetstoreClientTests.cs  # Unit tests
```

## 🔧 Commands

**Command Palette (Ctrl+Shift+P):**

### Backend Management
- `Matelio: Add Backend API` - Register a new API
- `Matelio: Test Backend Connection` - Verify API connectivity
- `Matelio: Remove Backend` - Delete backend configuration

### Code Generation
- `Matelio: Generate Client Code` - Full client with DTOs + Services + Tests
- `Matelio: Generate DTOs Only` - Only model classes

### Visual Mapping
- `Matelio: Open API Mapping Editor` - Visual field mapping interface

### MCP Server
- `Matelio: Start MCP Server` - Start GitHub Copilot integration
- `Matelio: Stop MCP Server` - Stop MCP server
- `Matelio: Restart MCP Server` - Restart server
- `Matelio: View Server Status` - Show server info

## 📊 Status Bar

Click the status indicator in the bottom bar:

- 🟢 **MCP Running** - Server active, Copilot integrated
- 🔴 **MCP Stopped** - Server inactive
- ⚪ **MCP Starting** - Server loading
- 🟡 **MCP Error** - Problem detected (check Output panel)

## 🛠️ Available MCP Tools

### Backend Tools
- `list_backends` - Get all configured backends
- `get_backend` - Get specific backend info
- `discover_api` - Analyze API structure

### Document Tools
- `analyze_document` - PDF/TXT analysis
- `search_documents` - Semantic search
- `get_analysis` - Retrieve results

### Repository Tools
- `read_repository_file` - Read project files
- `search_repository` - Search code/docs
- `get_project_structure` - Project overview
- `list_documentation` - List docs

### Architecture Resources
- `architecture://patterns/fallback-strategy`
- `architecture://patterns/stream-management`
- `architecture://patterns/logging`
- `architecture://setup/document-intelligence`

## 🔍 Troubleshooting

### Mapping Editor Issues

**Fields not loading?**
1. Check Output Panel: View → Output → "Matelio AI Hub"
2. Verify OpenAPI URL is accessible in browser
3. Try selecting schema again

**Auto-Map not working?**
- Ensure both source AND target fields are loaded
- Check confidence threshold (≥90% required)
- Look for similar field names

**Can't delete mapping?**
- Hover over mapped field → ✕ button should appear
- Or: Hold Shift + Click on connection line
- Make sure you reload window after updates

**File import fails?**
- Excel: First row must contain headers
- CSV/TXT: Use semicolon (`;`) as separator
- Check file encoding (UTF-8 recommended)

### Code Generation Issues

**"Backend does not have OpenAPI spec"?**
1. Verify URL: Open in browser, should return JSON
2. Try common paths: `/swagger.json`, `/swagger/v1/swagger.json`, `/openapi.json`
3. Check network/firewall

**Generation fails?**
1. Check Output Panel for errors
2. Ensure workspace folder is open
3. Verify namespace (only letters and dots)
4. Check write permissions for output directory

### MCP Server Issues

**Server won't start?**
1. Check Output: View → Output → "Matelio AI Hub"
2. Verify Node.js: `node --version` (≥18 required)
3. Restart: Ctrl+Shift+P → "Matelio: Restart MCP Server"

**Connection failed?**
1. Test: Ctrl+Shift+P → "Matelio: Test Backend Connection"
2. Verify URL and network
3. Check backend is running

## 👥 Team Setup

Share configuration via `.vscode/settings.json`:

```json
{
  "matelioAiHub.backends": [
    {
      "name": "sap_production",
      "displayName": "SAP Production System",
      "type": "rest-api",
      "url": "https://sap-api.company.com",
      "openApiUrl": "https://sap-api.company.com/swagger/v1/swagger.json",
      "enabled": true
    }
  ],
  "matelioAiHub.autoStart": true,
  "matelioAiHub.logLevel": "info"
}
}
```

Everyone on the team gets the same backends!

## 🎯 Use Cases

**Document Intelligence:**
```
Copilot: "Extract company name and amount from invoice.pdf"
```

**RAG Search:**
```
Copilot: "Find documents about fallback strategies"
```

**Code Analysis:**
```
Copilot: "List all services in the project"
```

## 🚧 Roadmap

**Phase 2: API Discovery**
- Auto-detect OpenAPI/GraphQL schemas
- Dynamic tool generation
- Real-time API exploration

**Phase 3: Code Generation**
- Generate client code
- Create integration layers
- Auto-generate tests

**Phase 4: AI-Native**
- Smart execution with retry logic
- Error learning
- Pattern recognition
- Team knowledge sharing

## 💰 Cost

- Extension: **FREE** ✅
- MCP Server: **FREE** ✅  
- GitHub Copilot: **$10/month** (you already have this!)
- Backend APIs: Your existing costs

**No additional licensing needed!**

## 📄 License

MIT License

## 🔗 Links

- [GitHub](https://github.com/matelio/matelio-ai-hub)
- [Issues](https://github.com/matelio/matelio-ai-hub/issues)
- [Documentation](https://docs.matelio.com)

---

**Phase 1 Status: ✅ COMPLETE**

Built with ❤️ by Matelio Team
