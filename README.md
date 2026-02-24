# Matelio.RAG.Helix

Ein RAG (Retrieval-Augmented Generation) Chat-System mit Azure AI Search und dem Helix LLM (Llama-basiert).

## 🚀 Features

- **RAG-basierter Chat**: Intelligente Antworten basierend auf hochgeladenen Dokumenten
- **Dokument-Upload**: Unterstützung für PDF, TXT, MD und Markdown-Dateien
- **Azure AI Search**: Effiziente Vektorsuche und Dokumentenindizierung
- **Helix LLM Integration**: Nutzung des custom Llama-Modells über Semantic Kernel
- **Web-Frontend**: Einfache HTML/JS Chat-Oberfläche
- **Azure Functions**: Serverless API mit .NET 8

## 📋 Voraussetzungen

- .NET 8 SDK
- Azure Functions Core Tools
- Azure AI Search Service (Free Tier möglich)
- Azure AI Foundry Helix LLM Endpoint

## ⚙️ Konfiguration

### 1. Azure AI Search einrichten

1. Erstelle einen Azure AI Search Service (Free Tier genügt für Development)
2. Notiere den **Endpoint** und **API Key**

### 2. Helix LLM Endpoint

1. Öffne Azure AI Foundry
2. Gehe zu deinem Helix (Llama) Deployment
3. Kopiere den **Endpoint** und **API Key**

### 3. local.settings.json aktualisieren

Bearbeite `local.settings.json` und füge deine Credentials ein:

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "dotnet-isolated",
    
    "AzureSearch:Endpoint": "https://your-search-service.search.windows.net",
    "AzureSearch:ApiKey": "YOUR_AZURE_SEARCH_API_KEY",
    
    "Helix:Endpoint": "https://your-helix-endpoint.azure.com",
    "Helix:ApiKey": "YOUR_HELIX_API_KEY",
    "Helix:ModelName": "llama-3-8b"
  }
}
```

## 🏃‍♂️ Starten

### 1. Projekt builden

```bash
dotnet build Matelio.RAG.Helix.sln
```

### 2. Azure Functions starten

```bash
func start
```

Die API läuft standardmäßig auf `http://localhost:7071`

### 3. Frontend öffnen

Öffne `wwwroot/index.html` in deinem Browser oder starte einen lokalen Webserver:

```bash
# Mit Python
cd wwwroot
python -m http.server 8000

# Mit Node.js
npx http-server wwwroot -p 8000
```

Dann öffne `http://localhost:8000`

## 📡 API Endpoints

### POST /api/chat
RAG-basierter Chat mit Kontext aus der Knowledge Base

**Request:**
```json
{
  "message": "Was steht im Dokument über XYZ?"
}
```

**Response:**
```json
{
  "message": "Basierend auf den Dokumenten...",
  "contextUsed": [
    {
      "title": "document.pdf",
      "source": "document.pdf",
      "score": 0.85
    }
  ],
  "correlationId": "guid"
}
```

### POST /api/chat/simple
Direkter Chat ohne RAG-Kontext

**Request:**
```json
{
  "message": "Hallo, wie geht es dir?"
}
```

### POST /api/documents/upload
Dokument hochladen und indizieren

**Request:**
```json
{
  "fileName": "document.pdf",
  "title": "Mein Dokument",
  "fileContentBase64": "base64-encoded-content"
}
```

**Response:**
```json
{
  "success": true,
  "fileName": "document.pdf",
  "chunksIndexed": 15,
  "charactersProcessed": 12500,
  "correlationId": "guid"
}
```

### GET /api/documents/search?query=...
In der Knowledge Base suchen

**Response:**
```json
{
  "query": "Suchbegriff",
  "results": [
    {
      "title": "document.pdf",
      "source": "document.pdf",
      "content": "Relevanter Text...",
      "score": 0.85,
      "chunkIndex": 3
    }
  ]
}
```

## 🏗️ Architektur

```
┌─────────────────┐
│  HTML/JS Client │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Azure Functions │
│   HTTP Trigger  │
└────────┬────────┘
         │
         ├──────────────┬──────────────┐
         ▼              ▼              ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Document     │ │ Azure Search │ │ Helix Chat   │
│ Processing   │ │ Service      │ │ Service      │
└──────────────┘ └──────────────┘ └──────────────┘
                         │              │
                         ▼              ▼
                 ┌──────────────┐ ┌──────────────┐
                 │ Azure AI     │ │ Semantic     │
                 │ Search       │ │ Kernel +     │
                 │ Free Tier    │ │ Helix LLM    │
                 └──────────────┘ └──────────────┘
```

## 📝 Services

### AzureSearchService
- Erstellt und verwaltet den Search Index
- Chunking: 1000 Zeichen pro Chunk, 200 Zeichen Überlappung
- Indiziert Dokumente mit Metadaten
- Führt semantische Suchen durch

### HelixChatService
- Integration mit Helix LLM über Semantic Kernel
- RAG-Prompt Engineering mit Kontextinjektion
- Unterstützt Chat History
- Temperature: 0.7, Max Tokens: 1000

### DocumentProcessingService
- Extrahiert Text aus PDFs (iTextSharp)
- Unterstützt Plain Text und Markdown
- Logging und Error Handling

## 🔧 Entwicklung

### Projekt-Struktur

```
Matelio.RAG.Helix/
├── Functions/
│   ├── ChatFunctions.cs         # Chat API endpoints
│   └── DocumentFunctions.cs     # Document management
├── Services/
│   ├── AzureSearchService.cs    # Search & indexing
│   ├── HelixChatService.cs      # LLM integration
│   └── DocumentProcessingService.cs
├── wwwroot/
│   └── index.html               # Chat frontend
├── Program.cs                   # DI configuration
├── local.settings.json          # Configuration
└── Matelio.RAG.Api.csproj
```

### Dependencies

- `Microsoft.SemanticKernel` (1.68.0) - LLM orchestration
- `Azure.Search.Documents` (11.7.0) - Azure AI Search SDK
- `iTextSharp.LGPLv2.Core` (3.7.12) - PDF text extraction
- `Azure.Identity` (1.17.1) - Authentication

## 📊 Azure AI Search Free Tier Limits

- **Storage**: 50 MB
- **Documents**: 10,000 max
- **Indexes**: 3 max
- **Indexers**: 3 max
- **Data sources**: 3 max
- **No SLA**

Für Production sollte ein höherer Tier gewählt werden.

## 🐛 Troubleshooting

### "Verbindung zum Server fehlgeschlagen"
- Prüfe ob Azure Functions laufen (`func start`)
- Prüfe ob Port 7071 frei ist
- Prüfe CORS-Einstellungen

### "Azure Search API Key invalid"
- Verifiziere Endpoint und API Key in `local.settings.json`
- Prüfe ob der Search Service erstellt wurde

### "Helix endpoint not responding"
- Verifiziere Helix Endpoint und API Key
- Prüfe ob das Deployment in Azure AI Foundry läuft
- Prüfe Modellname (Standard: "llama-3-8b")

### PDF-Extraktion funktioniert nicht
- iTextSharp.LGPLv2.Core hat eingeschränkte PDF-Unterstützung
- Verwende einfache PDFs oder konvertiere zu TXT/MD
- Für komplexe PDFs: Upgrade auf robustere Library erwägen

## 📄 Lizenz

Dieses Projekt ist für interne Nutzung bei Matelio bestimmt.

## 🤝 Support

Bei Fragen oder Problemen wende dich an das Development Team.
