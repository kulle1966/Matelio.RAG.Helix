# Change Log

All notable changes to the "Matelio AI Hub" extension will be documented in this file.

## [0.1.0] - 2026-02-16

### Added - Phase 1: Foundation + Visual Mapping 🚀

#### Code Generation Features
- **OpenAPI 3.0 Client Generation**: Automatic C# client code from OpenAPI specs
- **OData v4 Support**: SAP, Dynamics 365, SharePoint integration
- **DTO Generation**: Auto-generate models with validation attributes
- **Service Generation**: HttpClient-based services with error handling
- **Test Generation**: xUnit tests with Moq and FluentAssertions
- **Type Mapping**: Intelligent type conversion (OpenAPI → C#)

#### Visual API Mapping Editor ✨
- **Drag & Drop Mapping**: Visual field mapping between APIs
- **AI-Powered Auto-Mapping**: Intelligent suggestions based on:
  - Exact name matching (100% confidence)
  - Levenshtein similarity scoring (30%)
  - Type compatibility checking (20%)
  - Auto-accept mappings ≥90% confidence
- **File Import Support**:
  - Excel (.xlsx, .xls) with automatic type detection
  - CSV (.csv) with semicolon separator
  - Text files (.txt) with semicolon separator
- **Smart Features**:
  - 1:n prevention (each field maps only once)
  - Already-mapped filtering in auto-map
  - Scroll-responsive connection lines
  - Real-time mapping count
- **Edit/Delete**:
  - Hover delete button (✕) on mapped fields
  - Shift+Click on connection lines to delete
  - No confirmation needed (sandbox-friendly)
- **Orchestrator Generation**: Auto-generate transformation code

#### Core MCP Features
- **MCP Server Integration**: Built-in Model Context Protocol server
- **Multi-Backend Support**: Configure multiple backend APIs (Azure Functions, REST, GraphQL, OData)
- **GitHub Copilot Integration**: Seamless integration with GitHub Copilot Chat
- **Auto-Start**: MCP server starts automatically when VS Code launches

#### Commands
- `Matelio: Generate Client Code` - Generate complete C# client
- `Matelio: Generate DTOs Only` - Generate only model classes
- `Matelio: Open API Mapping Editor` - Visual field mapping interface
- `Matelio: Start MCP Server` - Start the MCP server manually
- `Matelio: Stop MCP Server` - Stop the running server
- `Matelio: Restart MCP Server` - Restart the server
- `Matelio: Add Backend API` - Add new backend configuration via UI
- `Matelio: Test Backend Connection` - Test connectivity to configured backends
- `Matelio: View Server Status` - View detailed server status

#### Tools
- **Backend Tools**:
  - `list_backends` - List all configured backends
  - `get_backend` - Get specific backend details
  - `discover_api` - Discover API structure from OpenAPI/OData

- **Document Intelligence Tools**:
  - `analyze_document` - Analyze PDFs/TXT with Document Intelligence
  - `search_documents` - Semantic RAG search
  - `get_analysis` - Retrieve analysis results

- **Repository Tools**:
  - `read_repository_file` - Read project files
  - `search_repository` - Search code and documentation
  - `get_project_structure` - Get project structure overview
  - `list_documentation` - List all documentation files

#### Resources
- `architecture://patterns/fallback-strategy` - Fallback pattern documentation
- `architecture://patterns/stream-management` - Stream management patterns
- `architecture://patterns/logging` - Logging best practices
- `architecture://setup/document-intelligence` - Setup guide

#### UI/UX
- **API Mapping Editor Webview**:
  - Split-panel layout (Source | Canvas | Target)
  - Schema selection dropdowns
  - File import button with file type indicator
  - SVG canvas for connection lines
  - Status bar with mapping count
  - Professional styling with VS Code theme integration
- **Status Bar Indicator**: Shows MCP server state
- **Output Channel**: Debugging and logs
- **Configuration UI**: Interactive backend management
- **Backend Testing**: Live connection testing

#### Configuration
- `matelioAiHub.backends` - Array of backend configurations
  - Now supports `openApiUrl` field for direct spec access
  - `displayName` for user-friendly names
  - Backend type normalization (rest-api → rest)
- `matelioAiHub.autoStart` - Auto-start MCP server on VS Code launch
- `matelioAiHub.logLevel` - Log level (debug, info, warn, error)

#### Dependencies
- `axios` - HTTP client for API discovery (replaced fetch)
- `@apidevtools/swagger-parser` - OpenAPI spec parsing
- `fastest-levenshtein` - String similarity for auto-mapping
- `xlsx` - Excel file parsing
- `zod` - Schema validation
- `handlebars` - Template engine for code generation
- `prettier` - Code formatting

### Technical
- TypeScript-based extension with strict type checking
- Webpack bundling for production deployment
- Includes compiled MCP server distribution
- Child process management for MCP server lifecycle
- Comprehensive error handling and fallback strategies
- Structured logging with configurable levels
- Webview-based UI with postMessage communication
- SVG rendering for visual connection lines
- FileReader API for file upload handling
- Base64 encoding for Excel file transfer

### Fixed
- **DNS Resolution**: Replaced fetch with axios for better DNS handling
- **Sandbox Confirm Issue**: Removed confirm() dialog (not supported in sandboxed webviews)
- **Floating-Point Precision**: Fixed 0.5+0.2+0.2=0.899... confidence score bug
- **Scroll Line Positioning**: Connection lines now stay attached during scroll
- **1:n Mapping**: Validation prevents multiple mappings per field
- **Side Independence**: Source and target schema selections don't interfere
- **Auto-Map Empty Arrays**: Fixed auto-map sending empty field arrays
- **Backend Registry Loading**: Fallback to workspace settings if registry empty

### Known Issues
- Excel import requires xlsx library (automatically installed)
- Large OpenAPI specs (>10MB) may take time to parse
- Connection lines may flicker on rapid scroll (cosmetic only)

---

## Roadmap

### [0.2.0] - Phase 2: API Discovery (Planned)
- OpenAPI/Swagger automatic discovery
- GraphQL schema introspection
- OData metadata parsing
- Dynamic tool generation
- Real-time API exploration

### [0.3.0] - Phase 3: Code Generation (Planned)
- Client code generation (C#, TypeScript, Python)
- Integration layer generation
- Automatic test generation
- Template engine
- File system integration

### [0.4.0] - Phase 4: AI-Native Features (Planned)
- Smart execution with retry logic
- Intelligent error handling
- Pattern recognition
- Knowledge base
- Team knowledge sharing

---

## Development Notes

### Build Requirements
- Node.js v18+
- TypeScript 5.9+
- VS Code 1.109+

### Build Commands
```bash
npm install          # Install dependencies
npm run compile      # Build extension
npm run watch        # Watch mode for development
npm run package      # Production build
```

### Testing
- Press F5 in VS Code to launch Extension Development Host
- Use Output panel (View → Output → "Matelio AI Hub") for logs
- Test commands via Command Palette (Ctrl+Shift+P)

---

## Credits

Developed by Matelio Team  
Built with Model Context Protocol SDK by Anthropic  
Powered by TypeScript, Webpack, and VS Code Extension API  

## License

MIT License - See LICENSE file for details
