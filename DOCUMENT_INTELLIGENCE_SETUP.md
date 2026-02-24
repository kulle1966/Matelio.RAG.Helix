# Azure Document Intelligence Setup

Azure Document Intelligence (früher Form Recognizer) bietet die beste Qualität für PDF-zu-Text-Konvertierung, insbesondere für:
- PDFs mit komplexen Layouts
- Gescannte Dokumente (OCR)
- Dokumente mit Tabellen
- Mehrspaltige Dokumente
- Dokumente mit Bildern

## Einrichtung

### 1. Azure Document Intelligence Resource erstellen

```bash
# In Azure Portal oder via CLI
az cognitiveservices account create \
  --name <your-doc-intel-name> \
  --resource-group <your-resource-group> \
  --kind FormRecognizer \
  --sku S0 \
  --location westeurope
```

### 2. Endpoint und Key abrufen

Im Azure Portal:
1. Navigieren Sie zu Ihrer Document Intelligence Resource
2. Gehen Sie zu "Keys and Endpoint"
3. Kopieren Sie:
   - **Endpoint**: z.B. `https://your-name.cognitiveservices.azure.com/`
   - **Key 1** oder **Key 2**

### 3. local.settings.json konfigurieren

Ersetzen Sie in `local.settings.json`:

```json
{
  "Values": {
    "DocumentIntelligence:Endpoint": "https://your-name.cognitiveservices.azure.com/",
    "DocumentIntelligence:ApiKey": "YOUR_ACTUAL_KEY_HERE"
  }
}
```

## Verwendung

### Automatische Fallback-Strategie

Das System verwendet automatisch die beste verfügbare Methode:

1. **Document Intelligence** (wenn konfiguriert) → Beste Qualität, OCR-fähig
2. **PdfPig** (Fallback) → Schnell, gut für Standard-PDFs
3. **iText7** (Fallback) → Robust für beschädigte PDFs

### Manuell deaktivieren

Um Document Intelligence zu deaktivieren (z.B. für lokale Tests ohne Azure-Kosten):

```json
{
  "Values": {
    "DocumentIntelligence:Endpoint": "YOUR_DOCUMENT_INTELLIGENCE_ENDPOINT",
    "DocumentIntelligence:ApiKey": "YOUR_DOCUMENT_INTELLIGENCE_KEY"
  }
}
```

Das System erkennt die Platzhalter und überspringt Document Intelligence automatisch.

## Features

### Einfache Text-Extraktion

```csharp
var text = await _documentProcessingService.ExtractTextFromPdfAsync(pdfStream);
```

Verwendet automatisch Document Intelligence (falls konfiguriert) oder fällt auf PdfPig/iText7 zurück.

### Strukturierte Extraktion mit Tabellen

```csharp
var (text, tables) = await _documentIntelligenceService.ExtractStructuredContentAsync(pdfStream);

foreach (var table in tables)
{
    Console.WriteLine($"Table: {table.RowCount} rows, {table.ColumnCount} columns");
    foreach (var cell in table.Cells)
    {
        Console.WriteLine($"[{cell.RowIndex},{cell.ColumnIndex}]: {cell.Content}");
    }
}
```

## Kosten

- **Free Tier**: 500 Seiten/Monat kostenlos
- **Standard (S0)**: ~€1 pro 1000 Seiten

Mehr Infos: https://azure.microsoft.com/pricing/details/ai-document-intelligence/

## Modelle

### prebuilt-read (Standard)
- Allgemeine Text-Extraktion
- OCR für gescannte Dokumente
- Mehrsprachig
- **Verwendet automatisch im System**

### prebuilt-layout
- Wie "read", plus:
- Tabellen-Extraktion
- Strukturerkennung
- **Verfügbar über `ExtractStructuredContentAsync`**

## Logs

Das System loggt welche Methode verwendet wird:

```
[INFO] Trying Document Intelligence extraction (priority 1)
[INFO] Document Intelligence extraction completed: 35 pages, 48057 characters
```

Bei Fehler:
```
[WARN] Document Intelligence extraction failed, trying PdfPig fallback
[INFO] Trying PdfPig extraction (priority 2)
```
