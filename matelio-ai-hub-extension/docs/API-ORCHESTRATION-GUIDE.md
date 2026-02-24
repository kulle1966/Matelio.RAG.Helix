# API Orchestration Guide

Complete guide for creating API orchestrations with the **Matelio AI Hub** graphical mapping tool.

## Table of Contents

1. [What is API Orchestration?](#what-is-api-orchestration)
2. [Use Cases](#use-cases)
3. [Getting Started](#getting-started)
4. [Using the Mapping Editor](#using-the-mapping-editor)
5. [Field Transformations](#field-transformations)
6. [Auto-Mapping with AI](#auto-mapping-with-ai)
7. [Code Generation](#code-generation)
8. [Configuration Export](#configuration-export)
9. [Best Practices](#best-practices)
10. [Troubleshooting](#troubleshooting)

---

## What is API Orchestration?

**API Orchestration** allows you to automatically map and transform data between two APIs:

```
API 1 (Source)  →  [Transformation]  →  API 2 (Target)
   GET /pet/123     Field Mapping          POST /product
```

**Benefits:**
- ✅ **Visual Mapping**: Drag-and-drop field connections
- ✅ **AI-Powered Suggestions**: Automatic field matching
- ✅ **Code Generation**: Generates complete C# orchestrator
- ✅ **Reusable Configs**: Export/import JSON configurations
- ✅ **Type Safety**: Full C# type checking

---

## Use Cases

### 1. **Cross-System Data Sync**
```
SAP Business One → Microsoft Dynamics CRM
└─ Sync customers, products, orders
```

### 2. **Document Processing Pipeline**
```
Azure Document Intelligence → Azure SQL Database
└─ Extract data from invoices → Store in database
```

### 3. **Legacy System Integration**
```
Legacy SOAP API → Modern REST API
└─ Transform and forward data
```

### 4. **Multi-Source Aggregation**
```
API 1 + API 2 → Aggregated Response
└─ Combine data from multiple sources
```

---

## Getting Started

### Step 1: Add Backend APIs

First, register both APIs you want to connect:

```
Ctrl+Shift+P → "Matelio: Add Backend API"
```

- Add **Source API** (where data comes from)
- Add **Target API** (where data goes to)

### Step 2: Open Mapping Editor

```
Ctrl+Shift+P → "Matelio: Create API Orchestration"
```

This opens the **API Mapping Editor** in a new panel.

---

## Using the Mapping Editor

### Interface Overview

```
┌────────────────────────────────────────────────────────────┐
│ API Mapping Editor              [Auto-Map] [Generate Code] │
├─────────────┬────────────────────────────────┬─────────────┤
│ Source API  │        Connections             │ Target API  │
│             │                                │             │
│ ☐ id        │─────────────────────────────────▶ ☐ productId│
│ ☐ name      │─────────────────────────────────▶ ☐ name     │
│ ☐ price     │─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─▶ ☐ cost     │
│             │   (with transformation)        │             │
└─────────────┴────────────────────────────────┴─────────────┘
```

### Creating Mappings

#### Method 1: Drag and Drop (Manual)

1. **Drag** a field from Source API
2. **Drop** on the corresponding field in Target API
3. A connection line appears

#### Method 2: Auto-Map (AI-Powered)

1. Click **"Auto-Map"** button
2. AI suggests field mappings based on:
   - Name similarity
   - Type compatibility
   - Semantic patterns
3. Review and accept suggestions

### Connection Types

**Solid Green Line** (━━━): Auto-mapped with >90% confidence
```
source.id ━━━━━━━━━▶ target.productId  ✅ (100%)
```

**Dashed Yellow Line** (┄┄┄): Suggested, needs review
```
source.price ┄┄┄┄┄┄▶ target.cost  ⚠️ (75%)
```

**Blue Line**: Manually created

---

## Field Transformations

Click on any **connection line** or **mapped field** to add a transformation.

### Available Transformations

| Type | Description | Example |
|------|-------------|---------|
| **None** | Direct mapping (1:1) | `source.name → target.name` |
| **ToString** | Convert to string | `123 → "123"` |
| **ToInt** | Parse integer | `"123" → 123` |
| **ToDecimal** | Parse decimal | `"99.99" → 99.99` |
| **ToDateTime** | Parse date | `"2024-01-15" → DateTime` |
| **FormatDate** | Format date | `DateTime → "2024-01-15"` |
| **ToUpperCase** | Uppercase string | `"hello" → "HELLO"` |
| **ToLowerCase** | Lowercase string | `"HELLO" → "hello"` |
| **Trim** | Remove whitespace | `" text " → "text"` |
| **Multiply** | Multiply number | `100 * 1.19 → 119` (add tax) |
| **Divide** | Divide number | `119 / 1.19 → 100` (remove tax) |
| **Custom** | C# expression | Any custom logic |

### Example: Adding Tax

```
Source: price (100.00)
Transformation: Multiply by 1.19
Target: priceWithTax (119.00)
```

**Generated Code:**
```csharp
target.PriceWithTax = source.Price * 1.19m;
```

### Example: Date Formatting

```
Source: orderDate (DateTime)
Transformation: FormatDate("yyyy-MM-dd")
Target: orderDateString ("2024-01-15")
```

**Generated Code:**
```csharp
target.OrderDateString = source.OrderDate?.ToString("yyyy-MM-dd");
```

---

## Auto-Mapping with AI

### How It Works

The AI Mapping Suggester uses multiple strategies:

1. **Exact Name Match** (100% confidence)
   ```
   source.id → target.id
   ```

2. **Fuzzy Name Match** (70-90% confidence)
   ```
   source.customerName → target.customer_name
   ```

3. **Semantic Similarity** (60-80% confidence)
   ```
   source.firstName + source.lastName → target.fullName
   ```

4. **Type Compatibility Check**
   ```
   ✅ string → string (compatible)
   ✅ int → string (compatible with ToString)
   ⚠️ string → int (needs Parse)
   ❌ date → int (incompatible)
   ```

### Auto-Accept Threshold

Mappings with **>90% confidence** are auto-accepted (green).
Mappings with **50-90% confidence** are suggested for review (yellow).

### Review Suggestions

1. Click on a **yellow (suggested) connection**
2. Review the mapping
3. **Accept**: Keeps the mapping
4. **Edit**: Change transformation
5. **Delete**: Remove mapping

---

## Code Generation

### Generate Orchestrator

1. Create all field mappings
2. Click **"Generate Code"** button
3. Choose output location
4. Generated C# orchestrator class

### Generated Code Structure

```csharp
namespace MyApp.Orchestrators
{
    public class PetToProductOrchestrator
    {
        private readonly PetStoreClient _sourceClient;
        private readonly ProductApiClient _targetClient;
        private readonly ILogger<PetToProductOrchestrator> _logger;

        public async Task<Product> ExecuteAsync(int petId)
        {
            // Step 1: Fetch from source API
            var pet = await _sourceClient.GetPetByIdAsync(petId);

            // Step 2: Transform data
            var product = MapSourceToTarget(pet);

            // Step 3: Send to target API
            var result = await _targetClient.CreateProductAsync(product);

            return result;
        }

        private Product MapSourceToTarget(Pet source)
        {
            return new Product
            {
                ProductId = source.Id,
                ProductName = source.Name,
                Price = source.Price * 1.19m  // Add tax
            };
        }
    }
}
```

### Generation Options

When generating code, you can customize:

- ✅ **Error Handling**: Try-catch blocks
- ✅ **Logging**: ILogger integration
- ✅ **Validation**: Null checks and validation
- ✅ **Namespace**: Custom namespace
- ✅ **Class Name**: Custom class name

---

## Configuration Export

### Export JSON Config

1. Click **"Export Config"** button
2. Save as `.json` file
3. Commit to version control

### JSON Structure

```json
{
  "id": "pet-to-product-123",
  "name": "Pet to Product Orchestration",
  "description": "Sync pets to products",
  "source": {
    "backendId": "petstore",
    "method": "GET",
    "path": "/pet/{id}",
    "responseType": "Pet"
  },
  "target": {
    "backendId": "productapi",
    "method": "POST",
    "path": "/product",
    "requestType": "Product"
  },
  "mappings": [
    {
      "source": "id",
      "target": "productId",
      "confidence": 1.0
    },
    {
      "source": "price",
      "target": "priceWithTax",
      "transformation": {
        "type": "multiply",
        "parameters": { "value": 1.19 }
      }
    }
  ]
}
```

### Re-Import Config

```
Ctrl+Shift+P → "Matelio: Import Orchestration Config"
```

Load existing configuration and modify as needed.

---

## Best Practices

### 1. **Start with Auto-Map**
Always use Auto-Map first to get AI suggestions, then refine manually.

### 2. **Review Suggested Mappings**
Yellow (suggested) mappings should be reviewed before code generation.

### 3. **Use Transformations Wisely**
Keep transformations simple. Complex logic should be in custom C# code.

### 4. **Export Configs**
Save configurations to Git for team collaboration and versioning.

### 5. **Test Generated Code**
Always test the generated orchestrator with real data before deploying.

### 6. **Add Validation**
Enable validation in generation options to catch errors early.

### 7. **Use Logging**
Enable logging to debug orchestration issues in production.

---

## Troubleshooting

### Issue: Auto-Map finds no suggestions

**Cause:** Field names are too different

**Solution:**
- Manually create first mapping
- Check if schemas loaded correctly
- Verify backend connections

### Issue: Transformation not working

**Cause:** Incompatible types

**Solution:**
- Check source and target types
- Use correct transformation (e.g., ToString for int→string)
- Test with custom expression

### Issue: Generated code doesn't compile

**Cause:** Missing dependencies or incorrect types

**Solution:**
- Ensure client libraries are referenced
- Check generated code for type mismatches
- Manually fix and report bug

### Issue: Connection lines disappear

**Cause:** UI refresh needed

**Solution:**
- Resize window to trigger redraw
- Close and reopen Mapping Editor
- Save and reload configuration

---

## Next Steps

1. **Try the Mapping Editor**: Create your first orchestration
2. **Experiment with Transformations**: Test different transformation types
3. **Generate Code**: Create a complete orchestrator
4. **Read Testing Guide**: Learn how to test orchestrators
5. **Check Examples**: See real-world orchestration patterns

**Related Guides:**
- [User Guide](USER-GUIDE.md) - General extension usage
- [Testing Guide](TESTING-GUIDE.md) - How to test generated code
- [Quick Reference](QUICK-REFERENCE.md) - Command cheat sheet

---

**Questions?** Open an issue on GitHub or check the documentation.

**Happy Orchestrating! 🚀**
