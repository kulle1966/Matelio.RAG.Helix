import * as vscode from 'vscode';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { OrchestrationConfig, SchemaField, FieldMapping, MappingSuggestion } from './types';
import { MappingSuggester } from './mapping-suggester';
import { BackendRegistry } from '../services/backend-registry';
import { APIDiscoveryService } from '../services/api-discovery';

/**
 * Manages the Mapping Editor webview panel
 */
export class MappingEditorPanel {
    public static currentPanel: MappingEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private readonly _mappingSuggester: MappingSuggester;
    private readonly _backendRegistry: BackendRegistry;
    private readonly _discoveryService: APIDiscoveryService;
    private _currentConfig?: OrchestrationConfig;
    private _sourceFields: SchemaField[] = [];
    private _targetFields: SchemaField[] = [];

    /**
     * Create or show the mapping editor panel
     */
    public static createOrShow(extensionUri: vscode.Uri, backendRegistry: BackendRegistry, discoveryService: APIDiscoveryService) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // If we already have a panel, show it
        if (MappingEditorPanel.currentPanel) {
            MappingEditorPanel.currentPanel._panel.reveal(column);
            return;
        }

        // Otherwise, create a new panel
        const panel = vscode.window.createWebviewPanel(
            'mappingEditor',
            'API Mapping Editor',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(extensionUri, 'media'),
                    vscode.Uri.joinPath(extensionUri, 'out')
                ]
            }
        );

        MappingEditorPanel.currentPanel = new MappingEditorPanel(panel, extensionUri, backendRegistry, discoveryService);
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, backendRegistry: BackendRegistry, discoveryService: APIDiscoveryService) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._mappingSuggester = new MappingSuggester();
        this._backendRegistry = backendRegistry;
        this._discoveryService = discoveryService;

        // Set the webview's initial html content
        this._panel.webview.html = this._getHtmlForWebview(this._panel.webview);

        // Listen for when the panel is disposed
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(
            async message => {
                await this._handleMessage(message);
            },
            null,
            this._disposables
        );

        // Send backends to webview after initialization
        setTimeout(() => {
            this._sendBackendsToWebview();
        }, 100);
    }

    /**
     * Send available backends to webview
     */
    private _sendBackendsToWebview() {
        let backends = this._backendRegistry.getAll();

        if (backends.length === 0) {
            const config = vscode.workspace.getConfiguration('matelioAiHub');
            const configuredBackends = config.get<any[]>('backends', []);
            if (configuredBackends.length > 0) {
                this._backendRegistry.loadFromConfig(configuredBackends);
                backends = this._backendRegistry.getAll();
            }
        }
        this._panel.webview.postMessage({
            command: 'backendsLoaded',
            backends: backends.map(b => ({
                id: b.name,
                name: b.displayName,
                type: b.type,
                url: b.url
            }))
        });
    }

    /**
     * Handle messages from the webview
     */
    private async _handleMessage(message: any) {
        console.log('[MappingEditor] Received message:', message);
        
        switch (message.command) {
            case 'loadAvailableSchemas':
                await this._handleLoadAvailableSchemas(message.backendId, message.side);
                break;

            case 'loadSchemaFields':
                await this._handleLoadSchemaFields(message.backendId, message.schemaName, message.side);
                break;

            case 'loadSchemas':
                await this._handleLoadSchemas(message.sourceBackendId, message.targetBackendId);
                break;
            
            case 'importSourceFile':
                await this._handleImportSourceFile(message.fileName, message.content);
                break;
            
            case 'importTargetFile':
                await this._handleImportTargetFile(message.fileName, message.content);
                break;
            
            case 'autoMap':
                await this._handleAutoMap();
                break;
            
            case 'saveMapping':
                await this._handleSaveMapping(message.mapping);
                break;
            
            case 'generateCode':
                await this._handleGenerateCode(message.config);
                break;
            
            case 'exportConfig':
                await this._handleExportConfig(message.config);
                break;
            
            case 'log':
                console.log('[Webview]', message.message);
                break;
        }
    }

    /**
     * Load available schemas for a backend
     */
    private async _handleLoadAvailableSchemas(backendId: string, side: string) {
        try {
            console.log(`[MappingEditor] Loading available schemas for ${side}:`, backendId);
            
            const backend = this._backendRegistry.get(backendId);
            if (!backend) {
                vscode.window.showErrorMessage(`Backend ${backendId} not found`);
                return;
            }

            // Discover API if schema not yet available
            if (!backend.schema) {
                const discovered = await this._discoveryService.discoverAPI(backend);
                if (discovered?.schema) {
                    backend.schema = discovered.schema;
                }
            }

            const schema = backend.schema;
            const schemas: string[] = [];

            if (schema?.components?.schemas) {
                schemas.push(...Object.keys(schema.components.schemas));
            } else if (schema?.entitySets) {
                schemas.push(...Object.keys(schema.entitySets));
            }

            console.log(`[MappingEditor] Found ${schemas.length} schemas`);

            // Send available schemas to webview
            this._panel.webview.postMessage({
                command: 'schemasAvailable',
                side,
                schemas
            });
        } catch (error: any) {
            console.error('[MappingEditor] Failed to load available schemas:', error);
            vscode.window.showErrorMessage(`Failed to load schemas: ${error.message}`);
        }
    }

    /**
     * Load fields for a specific schema
     */
    private async _handleLoadSchemaFields(backendId: string, schemaName: string, side: string) {
        try {
            console.log(`[MappingEditor] Loading fields for ${side} schema:`, schemaName);
            
            const backend = this._backendRegistry.get(backendId);
            if (!backend || !backend.schema) {
                return;
            }

            const schema = backend.schema;
            const fields: SchemaField[] = [];

            // Extract fields from specific schema
            if (schema.components?.schemas?.[schemaName]) {
                const model = schema.components.schemas[schemaName] as any;
                
                if (model.properties) {
                    for (const [propName, propDef] of Object.entries(model.properties)) {
                        const prop = propDef as any;
                        fields.push({
                            name: propName,
                            path: propName,
                            type: this._mapTypeToSimple(prop.type),
                            nullable: prop.nullable ?? true,
                            required: model.required?.includes(propName) ?? false,
                            isArray: prop.type === 'array',
                            description: prop.description || ''
                        });
                    }
                }
            } else if (schema.entitySets?.[schemaName]) {
                const entitySet = schema.entitySets[schemaName] as any;
                
                if (entitySet.properties) {
                    for (const [propName, propDef] of Object.entries(entitySet.properties)) {
                        const prop = propDef as any;
                        fields.push({
                            name: propName,
                            path: propName,
                            type: this._mapTypeToSimple(prop.type),
                            nullable: prop.nullable ?? true,
                            required: prop.required ?? false,
                            isArray: false,
                            description: prop.description || ''
                        });
                    }
                }
            }

            console.log(`[MappingEditor] Extracted ${fields.length} fields from ${schemaName}`);

            // Store fields in panel state
            if (side === 'source') {
                this._sourceFields = fields;
            } else {
                this._targetFields = fields;
            }

            // Send fields to webview based on side - only send the updated side
            if (side === 'source') {
                this._panel.webview.postMessage({
                    command: 'sourceFieldsLoaded',
                    fields: fields
                });
            } else {
                this._panel.webview.postMessage({
                    command: 'targetFieldsLoaded',
                    fields: fields
                });
            }
        } catch (error: any) {
            console.error('[MappingEditor] Failed to load schema fields:', error);
            vscode.window.showErrorMessage(`Failed to load schema fields: ${error.message}`);
        }
    }

    /**
     * Import source file (Excel/CSV)
     */
    private async _handleImportSourceFile(fileName: string, content: string) {
        try {
            console.log('[MappingEditor] Importing source file:', fileName);
            
            const fields: SchemaField[] = [];
            
            // Parse file based on extension
            if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
                // Parse CSV/TXT - first line is header
                const lines = content.split('\n');
                if (lines.length > 0) {
                    const headers = lines[0].split(';').map(h => h.trim()).filter(h => h);
                    
                    headers.forEach(header => {
                        fields.push({
                            name: header,
                            path: header,
                            type: 'string', // Default to string, could be improved with data type detection
                            nullable: true,
                            required: false,
                            isArray: false,
                            description: `Imported from ${fileName}`
                        });
                    });
                }
            } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
                // Parse Excel file
                // Content comes as base64 from FileReader in webview
                const buffer = Buffer.from(content.split(',')[1], 'base64');
                const workbook = XLSX.read(buffer, { type: 'buffer' });
                
                // Get first sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Convert to JSON to get headers (first row)
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
                
                if (jsonData.length > 0) {
                    const headers = jsonData[0] as string[];
                    
                    headers.forEach((header, index) => {
                        if (header && header.toString().trim()) {
                            // Try to detect type from second row if available
                            let detectedType = 'string';
                            if (jsonData.length > 1 && jsonData[1][index] !== undefined) {
                                const sampleValue = jsonData[1][index];
                                if (typeof sampleValue === 'number') {
                                    detectedType = 'number';
                                } else if (typeof sampleValue === 'boolean') {
                                    detectedType = 'boolean';
                                } else if (sampleValue instanceof Date) {
                                    detectedType = 'string'; // dates as strings
                                }
                            }
                            
                            fields.push({
                                name: header.toString().trim(),
                                path: header.toString().trim(),
                                type: detectedType,
                                nullable: true,
                                required: false,
                                isArray: false,
                                description: `Imported from ${fileName} (Sheet: ${firstSheetName})`
                            });
                        }
                    });
                }
            }
            
            console.log(`[MappingEditor] Imported ${fields.length} fields from file`);
            
            // Store as source fields
            this._sourceFields = fields;
            
            // Send to webview
            this._panel.webview.postMessage({
                command: 'sourceFieldsLoaded',
                fields: fields
            });
            
            vscode.window.showInformationMessage(`✓ Imported ${fields.length} fields from ${fileName}`);
        } catch (error: any) {
            console.error('[MappingEditor] Failed to import file:', error);
            vscode.window.showErrorMessage(`Failed to import file: ${error.message}`);
        }
    }

    /**
     * Import target file (Excel/CSV)
     */
    private async _handleImportTargetFile(fileName: string, content: string) {
        try {
            console.log('[MappingEditor] Importing target file:', fileName);
            
            const fields: SchemaField[] = [];
            
            // Parse file based on extension
            if (fileName.endsWith('.csv') || fileName.endsWith('.txt')) {
                // Parse CSV/TXT - first line is header
                const lines = content.split('\n');
                if (lines.length > 0) {
                    const headers = lines[0].split(';').map(h => h.trim()).filter(h => h);
                    
                    headers.forEach(header => {
                        fields.push({
                            name: header,
                            path: header,
                            type: 'string',
                            nullable: true,
                            required: false,
                            isArray: false,
                            description: `Imported from ${fileName}`
                        });
                    });
                }
            } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
                // Parse Excel file
                const buffer = Buffer.from(content.split(',')[1], 'base64');
                const workbook = XLSX.read(buffer, { type: 'buffer' });
                
                // Get first sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Convert to JSON to get headers (first row)
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
                
                if (jsonData.length > 0) {
                    const headers = jsonData[0] as string[];
                    
                    headers.forEach((header, index) => {
                        if (header && header.toString().trim()) {
                            // Try to detect type from second row if available
                            let detectedType = 'string';
                            if (jsonData.length > 1 && jsonData[1][index] !== undefined) {
                                const sampleValue = jsonData[1][index];
                                if (typeof sampleValue === 'number') {
                                    detectedType = 'number';
                                } else if (typeof sampleValue === 'boolean') {
                                    detectedType = 'boolean';
                                } else if (sampleValue instanceof Date) {
                                    detectedType = 'string';
                                }
                            }
                            
                            fields.push({
                                name: header.toString().trim(),
                                path: header.toString().trim(),
                                type: detectedType,
                                nullable: true,
                                required: false,
                                isArray: false,
                                description: `Imported from ${fileName} (Sheet: ${firstSheetName})`
                            });
                        }
                    });
                }
            }
            
            console.log(`[MappingEditor] Imported ${fields.length} fields from file`);
            
            // Store as target fields
            this._targetFields = fields;
            
            // Send to webview
            this._panel.webview.postMessage({
                command: 'targetFieldsLoaded',
                fields: fields
            });
            
            vscode.window.showInformationMessage(`✓ Imported ${fields.length} fields from ${fileName}`);
        } catch (error: any) {
            console.error('[MappingEditor] Failed to import file:', error);
            vscode.window.showErrorMessage(`Failed to import file: ${error.message}`);
        }
    }

    /**
     * Load schemas for source and target APIs
     */
    private async _handleLoadSchemas(sourceBackendId: string, targetBackendId: string) {
        try {
            console.log('[MappingEditor] Loading schemas...', { sourceBackendId, targetBackendId });
            
            let sourceFields: SchemaField[] = [];
            let targetFields: SchemaField[] = [];

            // Load source backend schema
            if (sourceBackendId) {
                console.log('[MappingEditor] Loading source backend:', sourceBackendId);
                const sourceBackend = this._backendRegistry.get(sourceBackendId);
                console.log('[MappingEditor] Source backend:', sourceBackend);
                
                if (sourceBackend) {
                    // If backend doesn't have schema, discover it first
                    if (!sourceBackend.schema) {
                        console.log('[MappingEditor] Source backend missing schema, attempting discovery...');
                        console.log('[MappingEditor] Calling discoverAPI with backend:', sourceBackend);
                        console.log('[MappingEditor] DiscoveryService:', this._discoveryService);
                        try {
                            console.log('[MappingEditor] BEFORE discoverAPI call');
                            const discovered = await this._discoveryService.discoverAPI(sourceBackend);
                            console.log('[MappingEditor] AFTER discoverAPI call - Discovery result:', discovered);
                            console.log('[MappingEditor] Discovery result has schema?', !!discovered?.schema);
                            console.log('[MappingEditor] Discovery result schema keys:', discovered?.schema ? Object.keys(discovered.schema) : 'NO SCHEMA');
                            if (discovered?.schema) {
                                sourceBackend.schema = discovered.schema;
                                console.log('[MappingEditor] Schema assigned to source backend:', sourceBackend.schema);
                            } else {
                                console.error('[MappingEditor] Discovery did not return a schema!');
                            }
                        } catch (error) {
                            console.error('[MappingEditor] Discovery CAUGHT ERROR:', error);
                        }
                    } else {
                        console.log('[MappingEditor] Source backend already has schema');
                    }
                    
                    console.log('[MappingEditor] About to extract fields, backend.schema exists?', !!sourceBackend.schema);
                    sourceFields = await this._extractFieldsFromBackend(sourceBackend);
                    console.log('[MappingEditor] Source fields extracted:', sourceFields.length);
                }
            }

            // Load target backend schema
            if (targetBackendId) {
                console.log('[MappingEditor] Loading target backend:', targetBackendId);
                const targetBackend = this._backendRegistry.get(targetBackendId);
                console.log('[MappingEditor] Target backend:', targetBackend);
                
                if (targetBackend) {
                    // If backend doesn't have schema, discover it first
                    if (!targetBackend.schema) {
                        console.log('[MappingEditor] Target backend missing schema, attempting discovery...');
                        try {
                            const discovered = await this._discoveryService.discoverAPI(targetBackend);
                            console.log('[MappingEditor] Discovery result:', discovered);
                            if (discovered?.schema) {
                                targetBackend.schema = discovered.schema;
                                console.log('[MappingEditor] Schema assigned to target backend');
                            }
                        } catch (error) {
                            console.error('[MappingEditor] Discovery failed for target:', error);
                        }
                    }
                    
                    targetFields = await this._extractFieldsFromBackend(targetBackend);
                    console.log('[MappingEditor] Target fields extracted:', targetFields.length);
                }
            }

            console.log('[MappingEditor] Sending schemas to webview...', { 
                sourceCount: sourceFields.length, 
                targetCount: targetFields.length 
            });

            // Send schemas to webview
            this._panel.webview.postMessage({
                command: 'schemasLoaded',
                sourceFields,
                targetFields
            });

            // Show user feedback if no fields found
            if (sourceFields.length === 0 && sourceBackendId) {
                vscode.window.showWarningMessage(`No fields found for source backend. Check if OpenAPI spec is accessible.`);
            }
            if (targetFields.length === 0 && targetBackendId) {
                vscode.window.showWarningMessage(`No fields found for target backend. Check if OpenAPI spec is accessible.`);
            }
        } catch (error: any) {
            console.error('[MappingEditor] Failed to load schemas:', error);
            vscode.window.showErrorMessage(`Failed to load schemas: ${error.message}`);
        }
    }

    /**
     * Extract fields from a backend's schema
     */
    private async _extractFieldsFromBackend(backend: any): Promise<SchemaField[]> {
        try {
            console.log('[MappingEditor] Extracting fields from backend:', backend.name);
            
            // If backend doesn't have schema yet, discover it
            if (!backend.schema) {
                console.log('[MappingEditor] No schema found, discovering...');
                const discovered = await this._discoveryService.discoverAPI(backend);
                backend.schema = discovered.schema;
                console.log('[MappingEditor] Schema discovered:', backend.schema);
            }

            const schema = backend.schema;
            const fields: SchemaField[] = [];

            console.log('[MappingEditor] Backend type:', backend.type);
            console.log('[MappingEditor] Schema:', schema);
            console.log('[MappingEditor] Schema keys:', schema ? Object.keys(schema) : 'SCHEMA IS NULL/UNDEFINED');

            if (!schema) {
                console.error('[MappingEditor] Schema is undefined or null!');
                return [];
            }

            // Extract fields based on schema type
            if (backend.type === 'odata' && schema.entitySets) {
                console.log('[MappingEditor] Processing OData schema...');
                // OData: Extract from first EntitySet (or let user choose)
                const firstEntitySet = Object.values(schema.entitySets)[0] as any;
                console.log('[MappingEditor] First EntitySet:', firstEntitySet);
                
                if (firstEntitySet && firstEntitySet.properties) {
                    for (const [propName, propDef] of Object.entries(firstEntitySet.properties)) {
                        const prop = propDef as any;
                        fields.push({
                            name: propName,
                            path: propName,
                            type: this._mapTypeToSimple(prop.type),
                            nullable: prop.nullable ?? true,
                            required: prop.required ?? false,
                            isArray: false,
                            description: prop.description || ''
                        });
                    }
                }
            } else if (schema.components?.schemas) {
                console.log('[MappingEditor] Processing OpenAPI schema...');
                const schemaNames = Object.keys(schema.components.schemas);
                console.log('[MappingEditor] Available schemas:', schemaNames);
                
                // OpenAPI: Extract ALL models and flatten
                for (const modelName of schemaNames) {
                    const model = schema.components.schemas[modelName] as any;
                    
                    if (model && model.properties) {
                        console.log(`[MappingEditor] Processing model: ${modelName} with ${Object.keys(model.properties).length} properties`);
                        for (const [propName, propDef] of Object.entries(model.properties)) {
                            const prop = propDef as any;
                            fields.push({
                                name: `${modelName}.${propName}`,
                                path: `${modelName}.${propName}`,
                                type: this._mapTypeToSimple(prop.type),
                                nullable: prop.nullable ?? true,
                                required: model.required?.includes(propName) ?? false,
                                isArray: prop.type === 'array',
                                description: prop.description || `${modelName} - ${propName}`
                            });
                        }
                    }
                }
                console.log(`[MappingEditor] Extracted ${fields.length} fields from ${schemaNames.length} models`);
            }

            console.log('[MappingEditor] Extracted fields:', fields);
            return fields;
        } catch (error: any) {
            console.error('[MappingEditor] Failed to extract fields from backend:', error);
            return [];
        }
    }

    /**
     * Map complex types to simple type names
     */
    private _mapTypeToSimple(type: string): string {
        const typeMap: Record<string, string> = {
            'Edm.String': 'string',
            'Edm.Int32': 'integer',
            'Edm.Int64': 'integer',
            'Edm.Decimal': 'number',
            'Edm.Double': 'number',
            'Edm.Boolean': 'boolean',
            'Edm.DateTime': 'date',
            'Edm.DateTimeOffset': 'date',
            'integer': 'integer',
            'number': 'number',
            'string': 'string',
            'boolean': 'boolean',
            'object': 'object',
            'array': 'array'
        };

        return typeMap[type] || type;
    }

    /**
     * Generate auto-mapping suggestions
     */
    private async _handleAutoMap() {
        try {
            if (this._sourceFields.length === 0 || this._targetFields.length === 0) {
                vscode.window.showWarningMessage('Please load both source and target schemas first.');
                return;
            }

            console.log(`[MappingEditor] Auto-mapping ${this._sourceFields.length} source fields to ${this._targetFields.length} target fields`);

            const suggestions = await this._mappingSuggester.suggestMappings(
                this._sourceFields,
                this._targetFields
            );

            console.log(`[MappingEditor] Generated ${suggestions.length} mapping suggestions`);

            this._panel.webview.postMessage({
                command: 'mappingSuggestions',
                suggestions
            });
        } catch (error: any) {
            console.error('[MappingEditor] Auto-mapping failed:', error);
            vscode.window.showErrorMessage(`Auto-mapping failed: ${error.message}`);
        }
    }

    /**
     * Save a single field mapping
     */
    private async _handleSaveMapping(mapping: FieldMapping) {
        // TODO: Save mapping to current config
        console.log('Saving mapping:', mapping);
    }

    /**
     * Generate C# orchestrator code
     */
    private async _handleGenerateCode(config: OrchestrationConfig) {
        try {
            // TODO: Implement orchestrator code generation
            vscode.window.showInformationMessage('Code generation not yet implemented');
        } catch (error: any) {
            vscode.window.showErrorMessage(`Code generation failed: ${error.message}`);
        }
    }

    /**
     * Export configuration as JSON file
     */
    private async _handleExportConfig(config: OrchestrationConfig) {
        try {
            const uri = await vscode.window.showSaveDialog({
                defaultUri: vscode.Uri.file('orchestration-config.json'),
                filters: {
                    'JSON': ['json']
                }
            });

            if (uri) {
                const content = JSON.stringify(config, null, 2);
                await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
                vscode.window.showInformationMessage(`Configuration saved to ${uri.fsPath}`);
            }
        } catch (error: any) {
            vscode.window.showErrorMessage(`Export failed: ${error.message}`);
        }
    }

    /**
     * Get HTML content for the webview
     */
    private _getHtmlForWebview(webview: vscode.Webview): string {
        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this._extensionUri, 'media', 'mapping-editor.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this._extensionUri, 'media', 'mapping-editor.css')
        );

        const nonce = this._getNonce();

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <link href="${styleUri}" rel="stylesheet">
    <title>API Mapping Editor</title>
</head>
<body>
    <div class="container">
        <!-- Header with actions -->
        <div class="header">
            <h1>API Mapping Editor</h1>
            <div class="actions">
                <button id="refreshBtn" title="Reset all fields and mappings">🔄 Refresh</button>
                <button id="autoMapBtn" class="primary">🤖 Auto-Map</button>
                <button id="generateCodeBtn" class="primary">⚡ Generate Code</button>
                <button id="exportConfigBtn">💾 Export Config</button>
            </div>
        </div>

        <!-- Main content area -->
        <div class="content">
            <!-- Source API Column -->
            <div class="schema-column" id="sourceColumn">
                <div class="column-header">
                    <h2>Source API</h2>
                    <select id="sourceBackendSelect">
                        <option value="">Select Backend...</option>
                    </select>
                    <select id="sourceSchemaSelect" style="margin-top: 8px; display: none;">
                        <option value="">Select Schema...</option>
                    </select>
                    <div style="margin-top: 8px; display: flex; gap: 8px; align-items: center;">
                        <input type="file" id="sourceFileInput" accept=".xlsx,.xls,.csv,.txt" style="display: none;" />
                        <button id="sourceFileBtn" style="font-size: 12px; padding: 4px 8px;">📁 Import File</button>
                        <span id="sourceFileName" style="font-size: 11px; color: var(--vscode-descriptionForeground);"></span>
                    </div>
                </div>
                <div class="field-list" id="sourceFields">
                    <!-- Fields will be populated here -->
                </div>
            </div>

            <!-- Canvas for connections -->
            <div class="canvas-column">
                <svg id="connectionCanvas" class="connection-canvas">
                    <!-- SVG lines will be drawn here -->
                </svg>
            </div>

            <!-- Target API Column -->
            <div class="schema-column" id="targetColumn">
                <div class="column-header">
                    <h2>Target API</h2>
                    <select id="targetBackendSelect">
                        <option value="">Select Backend...</option>
                    </select>
                    <select id="targetSchemaSelect" style="margin-top: 8px; display: none;">
                        <option value="">Select Schema...</option>
                    </select>
                    <div style="margin-top: 8px; display: flex; gap: 8px; align-items: center;">
                        <input type="file" id="targetFileInput" accept=".xlsx,.xls,.csv,.txt" style="display: none;" />
                        <button id="targetFileBtn" style="font-size: 12px; padding: 4px 8px;">📁 Import File</button>
                        <span id="targetFileName" style="font-size: 11px; color: var(--vscode-descriptionForeground);"></span>
                    </div>
                </div>
                <div class="field-list" id="targetFields">
                    <!-- Fields will be populated here -->
                </div>
            </div>
        </div>

        <!-- Status bar -->
        <div class="status-bar">
            <span id="statusText">Ready</span>
            <span id="mappingCount">0 mappings</span>
        </div>
    </div>

    <!-- Transformation Editor Modal (hidden by default) -->
    <div id="transformationModal" class="modal" style="display: none;">
        <div class="modal-content">
            <h3>Edit Transformation</h3>
            <div class="form-group">
                <label>Transformation Type:</label>
                <select id="transformationType">
                    <option value="none">None</option>
                    <option value="toString">To String</option>
                    <option value="toInt">To Integer</option>
                    <option value="toDecimal">To Decimal</option>
                    <option value="formatDate">Format Date</option>
                    <option value="toUpperCase">To Uppercase</option>
                    <option value="toLowerCase">To Lowercase</option>
                    <option value="custom">Custom Expression</option>
                </select>
            </div>
            <div class="form-group" id="transformationParams">
                <!-- Dynamic parameters based on transformation type -->
            </div>
            <div class="modal-actions">
                <button id="saveTransformationBtn" class="primary">Save</button>
                <button id="cancelTransformationBtn">Cancel</button>
            </div>
        </div>
    </div>

    <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
    }

    /**
     * Generate a nonce for Content Security Policy
     */
    private _getNonce(): string {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }

    public dispose() {
        MappingEditorPanel.currentPanel = undefined;

        this._panel.dispose();

        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
