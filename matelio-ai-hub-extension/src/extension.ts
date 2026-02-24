Die GitHub Copilot Chat Integration über languageModelTools ist eine sehr neue API (VS Code 1.90+), die:

❌ Noch nicht stabil ist (Proposed API)
❌ Spezielle Aktivierung benötigt
❌ In Ihrer VS Code Version möglicherweise nicht verfügbar istimport * as vscode from 'vscode';
import * as child_process from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { BackendRegistry } from './services/backend-registry';
import { APIDiscoveryService } from './services/api-discovery';
import { createBackendManagementTools } from './tools/backend-tools';
import { CodeGenerator } from './codegen/code-generator';
import { MappingEditorPanel } from './orchestration/mapping-editor-panel';

let mcpServerProcess: child_process.ChildProcess | null = null;
let outputChannel: vscode.OutputChannel;
let statusBarItem: vscode.StatusBarItem;
let backendRegistry: BackendRegistry;
let discoveryService: APIDiscoveryService;

export function activate(context: vscode.ExtensionContext) {
    console.log('!!!!! MATELIO AI HUB ACTIVATING !!!!!');
    vscode.window.showInformationMessage('Matelio AI Hub is activating!');

    // Initialize backend registry and discovery
    backendRegistry = new BackendRegistry();
    discoveryService = new APIDiscoveryService();
    
    // Load backends from configuration
    loadBackendsFromConfig();

    // Create output channel
    outputChannel = vscode.window.createOutputChannel('Matelio AI Hub');
    outputChannel.appendLine('===== Matelio AI Hub Extension Activated =====');
    outputChannel.appendLine(`Loaded ${backendRegistry.getAll().length} backends from configuration`);
    context.subscriptions.push(outputChannel);

    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'matelio-ai-hub.viewStatus';
    context.subscriptions.push(statusBarItem);
    updateStatusBar('stopped');

    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('matelio-ai-hub.helloWorld', () => {
            vscode.window.showInformationMessage('Hello from Matelio AI Hub!');
        }),
        vscode.commands.registerCommand('matelio-ai-hub.startServer', () => startMcpServer(context)),
        vscode.commands.registerCommand('matelio-ai-hub.stopServer', stopMcpServer),
        vscode.commands.registerCommand('matelio-ai-hub.restartServer', () => restartMcpServer(context)),
        vscode.commands.registerCommand('matelio-ai-hub.addBackend', addBackend),
        vscode.commands.registerCommand('matelio-ai-hub.listBackends', listBackends),
        vscode.commands.registerCommand('matelio-ai-hub.testConnection', testConnection),
        vscode.commands.registerCommand('matelio-ai-hub.viewStatus', viewStatus),
        vscode.commands.registerCommand('matelio-ai-hub.generateClientCode', generateClientCode),
        vscode.commands.registerCommand('matelio-ai-hub.generateDTOs', generateDTOsOnly),
        vscode.commands.registerCommand('matelio-ai-hub.previewCode', previewGeneratedCode),
        vscode.commands.registerCommand('matelio-ai-hub.createOrchestration', () => createOrchestration(context))
    );

    // Note: GitHub Copilot integration via languageModelTools requires VS Code 1.90+ and proposed APIs
    // For now, users can access backend functionality through commands
    outputChannel.appendLine('💡 Tip: Use commands (Ctrl+Shift+P) to interact with backends');
    outputChannel.appendLine('   - Matelio: List Backends');
    outputChannel.appendLine('   - Matelio: Test Backend Connection');
    outputChannel.appendLine('   - Matelio: Generate Client Code');

    // Auto-start if configured
    const config = vscode.workspace.getConfiguration('matelioAiHub');
    if (config.get<boolean>('autoStart', true)) {
        startMcpServer(context);
    }
}

function updateStatusBar(state: 'starting' | 'running' | 'stopped' | 'error') {
    const icons = {
        starting: '$(loading~spin)',
        running: '$(check)',
        stopped: '$(circle-slash)',
        error: '$(error)'
    };
    
    const labels = {
        starting: 'MCP Starting...',
        running: 'MCP Running',
        stopped: 'MCP Stopped',
        error: 'MCP Error'
    };

    statusBarItem.text = `${icons[state]} ${labels[state]}`;
    statusBarItem.show();
}

async function startMcpServer(context: vscode.ExtensionContext) {
    if (mcpServerProcess) {
        vscode.window.showWarningMessage('MCP Server is already running');
        return;
    }

    try {
        updateStatusBar('starting');
        outputChannel.appendLine('Starting Matelio MCP Server...');

        // Get configuration
        const config = vscode.workspace.getConfiguration('matelioAiHub');
        const backends = config.get<any[]>('backends', []);
        const logLevel = config.get<string>('logLevel', 'info');

        // Path to MCP server entry point
        const mcpServerPath = path.join(context.extensionPath, 'mcp-server-dist', 'index.js');
        
        if (!fs.existsSync(mcpServerPath)) {
            throw new Error(`MCP Server not found at ${mcpServerPath}`);
        }

        // Set environment variables
        const env = {
            ...process.env,
            LOG_LEVEL: logLevel,
            REPO_PATH: vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.cwd(),
            BACKENDS_CONFIG: JSON.stringify(backends)
        };

        // Start MCP server as child process
        mcpServerProcess = child_process.spawn('node', [mcpServerPath], {
            env,
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Handle stdout
        mcpServerProcess.stdout?.on('data', (data) => {
            outputChannel.appendLine(`[MCP] ${data.toString()}`);
        });

        // Handle stderr
        mcpServerProcess.stderr?.on('data', (data) => {
            outputChannel.appendLine(`[MCP ERROR] ${data.toString()}`);
        });

        // Handle process exit
        mcpServerProcess.on('exit', (code) => {
            outputChannel.appendLine(`MCP Server exited with code ${code}`);
            mcpServerProcess = null;
            updateStatusBar(code === 0 ? 'stopped' : 'error');
        });

        // Handle errors
        mcpServerProcess.on('error', (error) => {
            outputChannel.appendLine(`MCP Server error: ${error.message}`);
            vscode.window.showErrorMessage(`Failed to start MCP Server: ${error.message}`);
            updateStatusBar('error');
        });

        // Wait a bit and check if still running
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        if (mcpServerProcess && !mcpServerProcess.killed) {
            updateStatusBar('running');
            vscode.window.showInformationMessage('Matelio MCP Server started successfully');
            outputChannel.appendLine('MCP Server is running');
        }

    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        outputChannel.appendLine(`Failed to start MCP Server: ${message}`);
        vscode.window.showErrorMessage(`Failed to start MCP Server: ${message}`);
        updateStatusBar('error');
    }
}

function stopMcpServer() {
    if (!mcpServerProcess) {
        vscode.window.showWarningMessage('MCP Server is not running');
        return;
    }

    outputChannel.appendLine('Stopping MCP Server...');
    mcpServerProcess.kill();
    mcpServerProcess = null;
    updateStatusBar('stopped');
    vscode.window.showInformationMessage('MCP Server stopped');
}

async function restartMcpServer(context: vscode.ExtensionContext) {
    outputChannel.appendLine('Restarting MCP Server...');
    stopMcpServer();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await startMcpServer(context);
}

async function addBackend() {
    const name = await vscode.window.showInputBox({
        prompt: 'Backend name (identifier, e.g., "sap_api")',
        placeHolder: 'e.g., sap_api, partner_api'
    });

    if (!name) {return;}

    const discoveryMethod = await vscode.window.showQuickPick(
        [
            { label: 'OpenAPI/Swagger URL', description: 'openapi' },
            { label: 'Manual Configuration', description: 'manual' }
        ],
        { placeHolder: 'How do you want to add this backend?' }
    );

    if (!discoveryMethod) {return;}

    let openApiUrl: string | undefined;
    let baseUrl: string | undefined;

    if (discoveryMethod.description === 'openapi') {
        openApiUrl = await vscode.window.showInputBox({
            prompt: 'OpenAPI/Swagger URL',
            placeHolder: 'https://api.example.com/swagger.json'
        });
        if (!openApiUrl) {return;}
    } else {
        const type = await vscode.window.showQuickPick(
            ['rest', 'graphql', 'odata', 'azure-functions'],
            { placeHolder: 'Select backend type' }
        );
        if (!type) {return;}

        baseUrl = await vscode.window.showInputBox({
            prompt: 'Backend Base URL',
            placeHolder: 'https://api.example.com'
        });
        if (!baseUrl) {return;}
    }

    // Auth configuration
    const authType = await vscode.window.showQuickPick(
        ['none', 'apiKey', 'bearer', 'basic'],
        { placeHolder: 'Authentication type' }
    );
    if (!authType) {return;}

    let authConfig: Record<string, string> | undefined;
    if (authType !== 'none') {
        authConfig = await promptForAuthConfig(authType);
        if (!authConfig) {return;}
    }

    // Show progress while discovering
    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `Discovering API for ${name}...`,
        cancellable: false
    }, async (progress) => {
        try {
            // Use backend management tools
            const tools = createBackendManagementTools(backendRegistry);
            const result = await tools.add_backend.handler({
                name,
                openApiUrl,
                baseUrl,
                authType: authType as any,
                authConfig
            });

            if (result.success) {
                vscode.window.showInformationMessage(
                    `Backend "${name}" added successfully! Discovered ${result.endpoints} endpoints.`
                );
                outputChannel.appendLine(`✅ Added backend: ${name}`);
                outputChannel.appendLine(`   Endpoints: ${result.endpoints}`);
                outputChannel.appendLine(`   Details: ${JSON.stringify(result.discovered, null, 2)}`);
                
                // Save to configuration
                await saveBackendsToConfig();
            } else {
                throw new Error(result.error);
            }
        } catch (error: any) {
            vscode.window.showErrorMessage(`Failed to add backend: ${error.message}`);
            outputChannel.appendLine(`❌ Failed to add backend ${name}: ${error.message}`);
        }
    });
}

async function promptForAuthConfig(authType: string): Promise<Record<string, string> | undefined> {
    const config: Record<string, string> = {};

    switch (authType) {
        case 'apiKey':
            const apiKey = await vscode.window.showInputBox({
                prompt: 'API Key',
                password: true
            });
            if (!apiKey) {return undefined;}
            config.apiKey = apiKey;
            break;
        
        case 'bearer':
            const token = await vscode.window.showInputBox({
                prompt: 'Bearer Token',
                password: true
            });
            if (!token) {return undefined;}
            config.token = token;
            break;
        
        case 'basic':
            const username = await vscode.window.showInputBox({
                prompt: 'Username'
            });
            if (!username) {return undefined;}
            
            const password = await vscode.window.showInputBox({
                prompt: 'Password',
                password: true
            });
            if (!password) {return undefined;}
            
            config.username = username;
            config.password = password;
            break;
    }

    return config;
}

async function saveBackendsToConfig() {
    const config = vscode.workspace.getConfiguration('matelioAiHub');
    const backends = backendRegistry.exportConfig();
    await config.update('backends', backends, vscode.ConfigurationTarget.Global);
}

async function listBackends() {
    const backends = backendRegistry.getAll();
    
    if (backends.length === 0) {
        vscode.window.showInformationMessage('No backends configured yet. Use "Matelio: Add Backend API" to add one.');
        return;
    }

    const items = backends.map(backend => ({
        label: `$(database) ${backend.displayName || backend.name}`,
        description: backend.url,
        detail: `Type: ${backend.type} | Auth: ${backend.auth?.type || 'none'}`,
        backend
    }));

    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select a backend to view details',
        matchOnDescription: true
    });

    if (selected) {
        const backend = selected.backend;
        outputChannel.show();
        outputChannel.appendLine(`\n=== Backend: ${backend.displayName || backend.name} ===`);
        outputChannel.appendLine(`Base URL: ${backend.url}`);
        outputChannel.appendLine(`Type: ${backend.type}`);
        outputChannel.appendLine(`Auth: ${backend.auth?.type || 'none'}`);
        outputChannel.appendLine(`Enabled: ${backend.enabled ? 'Yes' : 'No'}`);
        
        if (backend.tools && backend.tools.length > 0) {
            outputChannel.appendLine(`\nTools (${backend.tools.length}):`);
            backend.tools.forEach(tool => {
                outputChannel.appendLine(`  - ${tool}`);
            });
        }

        if (backend.discovered) {
            outputChannel.appendLine(`\nDiscovered: ${backend.discoveredAt?.toLocaleString()}`);
        }
        
        vscode.window.showInformationMessage(`Backend details shown in output`);
    }
}

async function testConnection() {
    const backends = backendRegistry.getAll();

    if (backends.length === 0) {
        vscode.window.showWarningMessage('No backends configured');
        return;
    }

    const backendNames = backends.map(b => b.name);
    const selected = await vscode.window.showQuickPick(backendNames, {
        placeHolder: 'Select backend to test'
    });

    if (!selected) {return;}

    const backend = backends.find(b => b.name === selected);
    if (!backend) {return;}

    outputChannel.appendLine(`Testing connection to ${backend.name}...`);
    vscode.window.showInformationMessage(`Testing connection to ${backend.name}...`);

    // Simple HTTP test
    try {
        const axios = require('axios');
        const response = await axios.get(backend.url, { timeout: 5000 });
        outputChannel.appendLine(`✓ Connection successful: ${response.status}`);
        vscode.window.showInformationMessage(`✓ Connection to ${backend.name} successful`);
    } catch (error: any) {
        outputChannel.appendLine(`✗ Connection failed: ${error.message}`);
        vscode.window.showErrorMessage(`✗ Connection to ${backend.name} failed: ${error.message}`);
    }
}

function viewStatus() {
    const config = vscode.workspace.getConfiguration('matelioAiHub');
    const backends = config.get<any[]>('backends', []);
    
    const status = `
Matelio AI Hub Status
━━━━━━━━━━━━━━━━━━━━━━━━

Server: ${mcpServerProcess ? '🟢 Running' : '⚫ Stopped'}
Backends: ${backends.length} configured

Configured Backends:
${backends.map(b => `  • ${b.name} (${b.type}) ${b.enabled ? '✓' : '✗'}`).join('\n') || '  None'}

Commands:
  • Ctrl+Shift+P → "Matelio: Start MCP Server"
  • Ctrl+Shift+P → "Matelio: Add Backend API"
`;

    outputChannel.show();
    outputChannel.appendLine(status);
}

/**
 * Load backends from VS Code configuration
 */
function loadBackendsFromConfig() {
    const config = vscode.workspace.getConfiguration('matelioAiHub');
    const backends = config.get<any[]>('backends', []);
    
    if (backends.length > 0) {
        backendRegistry.loadFromConfig(backends);
        outputChannel?.appendLine(`Loaded ${backends.length} backends from settings`);
    } else {
        // Load default backends
        const defaultBackends = [
            {
                name: 'document_intelligence',
                displayName: 'Document Intelligence',
                type: 'azure-functions' as const,
                url: 'http://localhost:7071/api',
                enabled: true,
                tools: ['analyze_document', 'search_documents', 'get_analysis']
            }
        ];
        backendRegistry.loadFromConfig(defaultBackends);
        outputChannel?.appendLine('Loaded default backends (Document Intelligence)');
    }
}

// ===== CODE GENERATION COMMANDS =====

async function generateClientCode() {
    outputChannel.show();
    outputChannel.appendLine('=== Generate Client Code ===');

    try {
        // Select backend
        const backend = await selectBackend();
        if (!backend) {
            return;
        }

        // Discover API
        const discovered = await discoveryService.discoverAPI(backend);
        if (!discovered.schema) {
            vscode.window.showErrorMessage('Backend does not have a discoverable API schema');
            return;
        }

        // Check API type
        if (discovered.type !== 'openapi' && discovered.type !== 'odata') {
            vscode.window.showErrorMessage(`Code generation not yet supported for ${discovered.type} APIs`);
            return;
        }

        // Get output directory
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }

        const outputDir = await vscode.window.showInputBox({
            prompt: 'Output directory (relative to workspace)',
            value: 'Generated',
            placeHolder: 'Generated'
        });
        if (!outputDir) {
            return;
        }

        const namespace = await vscode.window.showInputBox({
            prompt: 'Namespace for generated code',
            value: 'MyApp.ApiClients',
            placeHolder: 'MyApp.ApiClients'
        });
        if (!namespace) {
            return;
        }

        const generateTests = await vscode.window.showQuickPick(['Yes', 'No'], {
            placeHolder: 'Generate unit tests?'
        });

        // Generate code
        const codeGenerator = new CodeGenerator();
        const absoluteOutputDir = path.join(workspaceFolder.uri.fsPath, outputDir);

        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Generating client code...',
            cancellable: false
        }, async (progress) => {
            progress.report({ message: `Parsing ${discovered.type.toUpperCase()} schema...` });
            
            const result = discovered.type === 'odata'
                ? await codeGenerator.generateFromOData(discovered.schema, {
                    namespace,
                    outputDir: absoluteOutputDir,
                    generateTests: generateTests === 'Yes',
                    overwriteExisting: false
                })
                : await codeGenerator.generateFromOpenAPI(discovered.schema, {
                    namespace,
                    outputDir: absoluteOutputDir,
                    generateTests: generateTests === 'Yes',
                    overwriteExisting: false
                });

            if (result.errors.length > 0) {
                vscode.window.showErrorMessage(`Code generation failed: ${result.errors.join(', ')}`);
                result.errors.forEach(err => outputChannel.appendLine(`ERROR: ${err}`));
                return;
            }

            if (result.warnings.length > 0) {
                result.warnings.forEach(warn => outputChannel.appendLine(`WARNING: ${warn}`));
            }

            outputChannel.appendLine(`✅ Generated ${result.files.length} files:`);
            result.files.forEach(file => outputChannel.appendLine(`  - ${file.path}`));

            vscode.window.showInformationMessage(
                `Successfully generated ${result.files.length} files in ${outputDir}`
            );
        });

    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        vscode.window.showErrorMessage(`Code generation failed: ${message}`);
        outputChannel.appendLine(`ERROR: ${message}`);
    }
}

async function generateDTOsOnly() {
    outputChannel.show();
    outputChannel.appendLine('=== Generate DTOs Only ===');

    try {
        const backend = await selectBackend();
        if (!backend) {
            return;
        }

        const discovered = await discoveryService.discoverAPI(backend);
        if (!discovered.schema || discovered.type !== 'openapi') {
            vscode.window.showErrorMessage('Backend does not have an OpenAPI specification');
            return;
        }
        const openApiSpec = discovered.schema;

        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }

        const outputDir = await vscode.window.showInputBox({
            prompt: 'Output directory',
            value: 'Generated',
            placeHolder: 'Generated'
        });
        if (!outputDir) {
            return;
        }

        const namespace = await vscode.window.showInputBox({
            prompt: 'Namespace',
            value: 'MyApp.Models',
            placeHolder: 'MyApp.Models'
        });
        if (!namespace) {
            return;
        }

        const codeGenerator = new CodeGenerator();
        const absoluteOutputDir = path.join(workspaceFolder.uri.fsPath, outputDir);

        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Generating DTOs...',
            cancellable: false
        }, async (progress) => {
            const result = await codeGenerator.generateDTOsOnly(openApiSpec, {
                namespace,
                outputDir: absoluteOutputDir,
                overwriteExisting: false
            });

            if (result.errors.length > 0) {
                vscode.window.showErrorMessage(`DTO generation failed: ${result.errors.join(', ')}`);
                return;
            }

            outputChannel.appendLine(`✅ Generated ${result.files.length} DTOs`);
            result.files.forEach(file => outputChannel.appendLine(`  - ${file.path}`));

            vscode.window.showInformationMessage(
                `Successfully generated ${result.files.length} DTOs`
            );
        });

    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        vscode.window.showErrorMessage(`DTO generation failed: ${message}`);
        outputChannel.appendLine(`ERROR: ${message}`);
    }
}

async function previewGeneratedCode() {
    outputChannel.show();
    outputChannel.appendLine('=== Preview Generated Code ===');

    try {
        const backend = await selectBackend();
        if (!backend) {
            return;
        }

        const discovered = await discoveryService.discoverAPI(backend);
        if (!discovered.schema || discovered.type !== 'openapi') {
            vscode.window.showErrorMessage('Backend does not have an OpenAPI specification');
            return;
        }
        const openApiSpec = discovered.schema;

        const codeGenerator = new CodeGenerator();

        const result = await codeGenerator.previewGeneration(openApiSpec, {
            namespace: 'Preview',
            outputDir: '/preview',
            generateTests: true
        });

        if (result.errors.length > 0) {
            vscode.window.showErrorMessage(`Preview failed: ${result.errors.join(', ')}`);
            return;
        }

        outputChannel.appendLine(`\n📋 Preview: ${result.files.length} files would be generated:`);
        
        const modelFiles = result.files.filter(f => f.category === 'model');
        const serviceFiles = result.files.filter(f => f.category === 'service');
        const testFiles = result.files.filter(f => f.category === 'test');

        outputChannel.appendLine(`\n📦 Models (${modelFiles.length}):`);
        modelFiles.forEach(f => outputChannel.appendLine(`  - ${path.basename(f.path)}`));

        outputChannel.appendLine(`\n🔧 Services (${serviceFiles.length}):`);
        serviceFiles.forEach(f => outputChannel.appendLine(`  - ${path.basename(f.path)}`));

        outputChannel.appendLine(`\n🧪 Tests (${testFiles.length}):`);
        testFiles.forEach(f => outputChannel.appendLine(`  - ${path.basename(f.path)}`));

        if (result.warnings.length > 0) {
            outputChannel.appendLine(`\n⚠️  Warnings:`);
            result.warnings.forEach(w => outputChannel.appendLine(`  - ${w}`));
        }

        vscode.window.showInformationMessage(
            `Preview: ${result.files.length} files (${modelFiles.length} models, ${serviceFiles.length} services, ${testFiles.length} tests)`
        );

    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        vscode.window.showErrorMessage(`Preview failed: ${message}`);
        outputChannel.appendLine(`ERROR: ${message}`);
    }
}

async function selectBackend() {
    const backends = backendRegistry.getAll();
    
    if (backends.length === 0) {
        vscode.window.showWarningMessage('No backends configured. Please add a backend first.');
        return null;
    }

    const selected = await vscode.window.showQuickPick(
        backends.map(b => ({
            label: b.displayName || b.name,
            description: b.url,
            backend: b
        })),
        {
            placeHolder: 'Select backend API'
        }
    );

    return selected?.backend;
}

/**
 * Create API Orchestration - Opens the mapping editor
 */
async function createOrchestration(context: vscode.ExtensionContext) {
    try {
        outputChannel.appendLine('Opening API Mapping Editor...');
        
        // Create or show the mapping editor panel
        MappingEditorPanel.createOrShow(context.extensionUri, backendRegistry, discoveryService);
        
        vscode.window.showInformationMessage('API Mapping Editor opened');
    } catch (error: any) {
        outputChannel.appendLine(`Failed to open mapping editor: ${error.message}`);
        vscode.window.showErrorMessage(`Failed to open mapping editor: ${error.message}`);
    }
}

export function deactivate() {
    if (mcpServerProcess) {
        outputChannel.appendLine('Deactivating extension, stopping MCP Server...');
        mcpServerProcess.kill();
        mcpServerProcess = null;
    }
}
