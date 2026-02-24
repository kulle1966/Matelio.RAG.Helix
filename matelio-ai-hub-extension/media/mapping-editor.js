// Get VS Code API
const vscode = acquireVsCodeApi();

// State management
let state = {
    sourceFields: [],
    targetFields: [],
    mappings: [],
    draggedField: null,
    suggestions: [],
    backends: [],
    sourceSchemas: [],
    targetSchemas: [],
    selectedSourceSchema: null,
    selectedTargetSchema: null
};

// DOM Elements
let sourceFieldsContainer;
let targetFieldsContainer;
let connectionCanvas;
let statusText;
let mappingCount;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    initializeElements();
    attachEventListeners();
    log('Mapping Editor initialized');
});

/**
 * Initialize DOM element references
 */
function initializeElements() {
    sourceFieldsContainer = document.getElementById('sourceFields');
    targetFieldsContainer = document.getElementById('targetFields');
    connectionCanvas = document.getElementById('connectionCanvas');
    statusText = document.getElementById('statusText');
    mappingCount = document.getElementById('mappingCount');
}

/**
 * Attach event listeners
 */
function attachEventListeners() {
    console.log('[Frontend] Attaching event listeners...');
    
    // Button clicks
    document.getElementById('refreshBtn')?.addEventListener('click', handleRefresh);
    document.getElementById('autoMapBtn')?.addEventListener('click', handleAutoMap);
    document.getElementById('generateCodeBtn')?.addEventListener('click', handleGenerateCode);
    document.getElementById('exportConfigBtn')?.addEventListener('click', handleExportConfig);
    
    // Backend selection
    const sourceSelect = document.getElementById('sourceBackendSelect');
    const targetSelect = document.getElementById('targetBackendSelect');
    const sourceSchemaSelect = document.getElementById('sourceSchemaSelect');
    const targetSchemaSelect = document.getElementById('targetSchemaSelect');
    
    console.log('[Frontend] Source select element:', sourceSelect);
    console.log('[Frontend] Target select element:', targetSelect);
    
    sourceSelect?.addEventListener('change', handleSourceBackendChange);
    targetSelect?.addEventListener('change', handleTargetBackendChange);
    sourceSchemaSelect?.addEventListener('change', handleSourceSchemaChange);
    targetSchemaSelect?.addEventListener('change', handleTargetSchemaChange);
    
    // File import
    const sourceFileBtn = document.getElementById('sourceFileBtn');
    const sourceFileInput = document.getElementById('sourceFileInput');
    const targetFileBtn = document.getElementById('targetFileBtn');
    const targetFileInput = document.getElementById('targetFileInput');
    
    sourceFileBtn?.addEventListener('click', () => {
        // Validate: Check if target is already a file
        const targetFileName = document.getElementById('targetFileName')?.textContent;
        if (targetFileName && targetFileName.trim()) {
            updateStatus('❌ At least one side must be an API backend (not both files)');
            return;
        }
        sourceFileInput?.click();
    });
    
    targetFileBtn?.addEventListener('click', () => {
        // Validate: Check if source is already a file
        const sourceFileName = document.getElementById('sourceFileName')?.textContent;
        if (sourceFileName && sourceFileName.trim()) {
            updateStatus('❌ At least one side must be an API backend (not both files)');
            return;
        }
        targetFileInput?.click();
    });
    
    sourceFileInput?.addEventListener('change', (e) => handleFileChange(e, 'source'));
    targetFileInput?.addEventListener('change', (e) => handleFileChange(e, 'target'));
    
    console.log('[Frontend] Event listeners attached');
    
    // Transformation modal
    document.getElementById('saveTransformationBtn')?.addEventListener('click', handleSaveTransformation);
    document.getElementById('cancelTransformationBtn')?.addEventListener('click', handleCancelTransformation);
    
    // Window resize and scroll
    window.addEventListener('resize', redrawConnections);
    
    // Redraw connections on scroll in field containers
    sourceFieldsContainer?.addEventListener('scroll', redrawConnections);
    targetFieldsContainer?.addEventListener('scroll', redrawConnections);
    
    // Listen for messages from extension
    window.addEventListener('message', handleExtensionMessage);
}

/**
 * Handle messages from the extension
 */
function handleExtensionMessage(event) {
    const message = event.data;
    
    switch (message.command) {
        case 'backendsLoaded':
            handleBackendsLoaded(message.backends);
            break;
        case 'schemasAvailable':
            handleSchemasAvailable(message.side, message.schemas);
            break;
        case 'sourceFieldsLoaded':
            handleSourceFieldsLoaded(message.fields);
            break;
        case 'targetFieldsLoaded':
            handleTargetFieldsLoaded(message.fields);
            break;
        case 'schemasLoaded':
            handleSchemasLoaded(message.sourceFields, message.targetFields);
            break;
        case 'mappingSuggestions':
            handleMappingSuggestions(message.suggestions);
            break;
    }
}

/**
 * Handle backends loaded from extension
 */
function handleBackendsLoaded(backends) {
    state.backends = backends;
    populateBackendSelects();
    updateStatus(`Loaded ${backends.length} backend(s)`);
    log('Backends loaded', { count: backends.length });
}

/**
 * Populate backend select dropdowns
 */
function populateBackendSelects() {
    const sourceSelect = document.getElementById('sourceBackendSelect');
    const targetSelect = document.getElementById('targetBackendSelect');
    
    if (!sourceSelect || !targetSelect) return;
    
    // Clear existing options (except the first "Select Backend..." option)
    sourceSelect.innerHTML = '<option value="">Select Source Backend...</option>';
    targetSelect.innerHTML = '<option value="">Select Target Backend...</option>';
    
    // Add backend options
    state.backends.forEach(backend => {
        const sourceOption = document.createElement('option');
        sourceOption.value = backend.id;
        sourceOption.textContent = `${backend.name} (${backend.type})`;
        sourceSelect.appendChild(sourceOption);
        
        const targetOption = document.createElement('option');
        targetOption.value = backend.id;
        targetOption.textContent = `${backend.name} (${backend.type})`;
        targetSelect.appendChild(targetOption);
    });
}

/**
 * Handle source fields loaded
 */
function handleSourceFieldsLoaded(fields) {
    state.sourceFields = fields;
    renderSourceFields();
    updateStatus(`Loaded ${fields.length} source field(s)`);
    log('Source fields loaded', { count: fields.length });
}

/**
 * Handle target fields loaded
 */
function handleTargetFieldsLoaded(fields) {
    state.targetFields = fields;
    renderTargetFields();
    updateStatus(`Loaded ${fields.length} target field(s)`);
    log('Target fields loaded', { count: fields.length });
}

/**
 * Handle schemas loaded from extension
 */
function handleSchemasLoaded(sourceFields, targetFields) {
    // Update only the side that has fields
    if (sourceFields && sourceFields.length > 0) {
        state.sourceFields = sourceFields;
        renderSourceFields();
    }
    
    if (targetFields && targetFields.length > 0) {
        state.targetFields = targetFields;
        renderTargetFields();
    }
    
    updateStatus('Schema fields loaded');
    log('Loaded schema fields', { sourceCount: sourceFields?.length || 0, targetCount: targetFields?.length || 0 });
}

/**
 * Render source fields
 */
function renderSourceFields() {
    sourceFieldsContainer.innerHTML = '';
    
    state.sourceFields.forEach(field => {
        const fieldElement = createFieldElement(field, 'source');
        sourceFieldsContainer.appendChild(fieldElement);
    });
}

/**
 * Render target fields
 */
function renderTargetFields() {
    targetFieldsContainer.innerHTML = '';
    
    state.targetFields.forEach(field => {
        const fieldElement = createFieldElement(field, 'target');
        targetFieldsContainer.appendChild(fieldElement);
    });
}

/**
 * Create a field element
 */
function createFieldElement(field, side) {
    const div = document.createElement('div');
    div.className = 'field-item';
    div.dataset.path = field.path;
    div.dataset.side = side;
    
    // Check if field is mapped
    const isMapped = state.mappings.some(m => 
        side === 'source' ? m.source === field.path : m.target === field.path
    );
    
    if (isMapped) {
        div.classList.add('mapped');
    }
    
    // Check if field has a suggestion
    const suggestion = state.suggestions.find(s => 
        side === 'source' ? s.source === field.path : s.target === field.path
    );
    
    if (suggestion && !isMapped) {
        div.classList.add('suggested');
    }
    
    // Field name
    const nameSpan = document.createElement('div');
    nameSpan.className = 'field-name';
    nameSpan.textContent = field.name;
    
    if (field.required) {
        const badge = document.createElement('span');
        badge.className = 'field-badge';
        badge.textContent = 'required';
        nameSpan.appendChild(badge);
    }
    
    div.appendChild(nameSpan);
    
    // Field type
    const typeSpan = document.createElement('div');
    typeSpan.className = 'field-type';
    typeSpan.textContent = field.type + (field.nullable ? ' | null' : '');
    div.appendChild(typeSpan);
    
    // Confidence score for suggestions
    if (suggestion && !isMapped) {
        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'confidence-score';
        scoreSpan.textContent = Math.round(suggestion.confidence * 100) + '%';
        div.appendChild(scoreSpan);
    }
    
    // Delete button for mapped fields
    if (isMapped) {
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'field-delete-btn';
        deleteBtn.innerHTML = '✕';
        deleteBtn.title = 'Delete mapping (or Shift+Click on line)';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const mapping = state.mappings.find(m => 
                side === 'source' ? m.source === field.path : m.target === field.path
            );
            if (mapping) {
                deleteMapping(mapping.id);
            }
        });
        div.appendChild(deleteBtn);
    }
    
    // Drag and drop
    div.draggable = true;
    div.addEventListener('dragstart', handleDragStart);
    div.addEventListener('dragover', handleDragOver);
    div.addEventListener('drop', handleDrop);
    div.addEventListener('dragend', handleDragEnd);
    
    // Click to edit transformation
    if (isMapped) {
        div.addEventListener('click', () => handleFieldClick(field, side));
    }
    
    return div;
}

/**
 * Handle drag start
 */
function handleDragStart(e) {
    const field = findFieldByPath(e.target.dataset.path, e.target.dataset.side);
    state.draggedField = { field, side: e.target.dataset.side };
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'link';
}

/**
 * Handle drag over
 */
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'link';
    
    // Only allow dropping on opposite side
    const targetSide = e.currentTarget.dataset.side;
    if (state.draggedField && state.draggedField.side !== targetSide) {
        e.currentTarget.style.backgroundColor = 'var(--vscode-list-hoverBackground)';
    }
}

/**
 * Handle drop
 */
function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.style.backgroundColor = '';
    
    const targetSide = e.currentTarget.dataset.side;
    
    // Only allow mapping from source to target or vice versa
    if (state.draggedField && state.draggedField.side !== targetSide) {
        const targetField = findFieldByPath(e.currentTarget.dataset.path, targetSide);
        createMapping(state.draggedField.field, targetField, state.draggedField.side);
    }
}

/**
 * Handle drag end
 */
function handleDragEnd(e) {
    e.target.classList.remove('dragging');
    
    // Remove hover effects
    document.querySelectorAll('.field-item').forEach(el => {
        el.style.backgroundColor = '';
    });
    
    state.draggedField = null;
}

/**
 * Create a mapping between two fields
 */
function createMapping(sourceField, targetField, sourceSide) {
    const sourcePath = sourceSide === 'source' ? sourceField.path : targetField.path;
    const targetPath = sourceSide === 'source' ? targetField.path : sourceField.path;
    
    // Check for existing mappings with same source or target (prevent 1:n)
    const existingSourceMapping = state.mappings.find(m => m.source === sourcePath);
    const existingTargetMapping = state.mappings.find(m => m.target === targetPath);
    
    if (existingSourceMapping) {
        updateStatus(`❌ Source field "${sourcePath}" is already mapped to "${existingSourceMapping.target}"`);
        return;
    }
    
    if (existingTargetMapping) {
        updateStatus(`❌ Target field "${targetPath}" is already mapped from "${existingTargetMapping.source}"`);
        return;
    }
    
    const mapping = {
        id: generateId(),
        source: sourcePath,
        target: targetPath,
        transformation: null,
        confidence: 1.0,
        suggested: false,
        reviewed: true
    };
    
    // Add new mapping
    state.mappings.push(mapping);
    
    // Notify extension
    vscode.postMessage({
        command: 'saveMapping',
        mapping
    });
    
    // Update UI
    renderSourceFields();
    renderTargetFields();
    redrawConnections();
    updateMappingCount();
    updateStatus(`✓ Mapped ${mapping.source} → ${mapping.target}`);
    
    log('Created mapping', mapping);
}

/**
 * Handle auto-map button click
 */
function handleAutoMap() {
    updateStatus('Generating mapping suggestions...');
    
    vscode.postMessage({
        command: 'autoMap'
    });
}

/**
 * Handle mapping suggestions from extension
 */
function handleMappingSuggestions(suggestions) {
    console.log('[AutoMap] Received suggestions:', suggestions);
    state.suggestions = suggestions;
    
    // Auto-accept high confidence mappings (>=90%)
    const autoAccepted = suggestions.filter(s => s.confidence >= 0.9);
    console.log('[AutoMap] Auto-accepting', autoAccepted.length, 'suggestions with >=90% confidence');
    
    let acceptedCount = 0;
    let skippedCount = 0;
    
    autoAccepted.forEach(suggestion => {
        console.log('[AutoMap] Processing suggestion:', suggestion);
        const sourceField = findFieldByPath(suggestion.source, 'source');
        const targetField = findFieldByPath(suggestion.target, 'target');
        
        console.log('[AutoMap] Source field found:', sourceField);
        console.log('[AutoMap] Target field found:', targetField);
        
        if (sourceField && targetField) {
            // Check for existing mappings (prevent 1:n)
            const existingSourceMapping = state.mappings.find(m => m.source === suggestion.source);
            const existingTargetMapping = state.mappings.find(m => m.target === suggestion.target);
            
            if (existingSourceMapping || existingTargetMapping) {
                console.log('[AutoMap] Skipping - field already mapped:', suggestion);
                skippedCount++;
                return;
            }
            
            const mapping = {
                id: generateId(),
                source: suggestion.source,
                target: suggestion.target,
                transformation: suggestion.transformation,
                confidence: suggestion.confidence,
                suggested: true,
                reviewed: false
            };
            console.log('[AutoMap] Adding mapping:', mapping);
            state.mappings.push(mapping);
            acceptedCount++;
        } else {
            console.warn('[AutoMap] Could not find fields for suggestion:', suggestion);
        }
    });
    
    console.log('[AutoMap] Total mappings after auto-accept:', state.mappings.length);
    console.log('[AutoMap] Accepted:', acceptedCount, 'Skipped:', skippedCount);
    console.log('[AutoMap] Mappings:', state.mappings);
    
    // Update UI
    renderSourceFields();
    renderTargetFields();
    redrawConnections();
    updateMappingCount();
    
    const totalSuggestions = suggestions.length;
    updateStatus(`Auto-mapped ${acceptedCount} of ${totalSuggestions} fields (${skippedCount} skipped)`);
    
    log('Mapping suggestions applied', { total: totalSuggestions, accepted: acceptedCount, skipped: skippedCount });
}

/**
 * Redraw connection lines
 */
function redrawConnections() {
    // Clear existing lines
    connectionCanvas.innerHTML = '';
    
    // Draw lines for each mapping
    state.mappings.forEach(mapping => {
        const sourceElement = document.querySelector(`.field-item[data-path="${mapping.source}"][data-side="source"]`);
        const targetElement = document.querySelector(`.field-item[data-path="${mapping.target}"][data-side="target"]`);
        
        if (sourceElement && targetElement) {
            drawConnection(sourceElement, targetElement, mapping);
        }
    });
}

/**
 * Draw a connection line between two elements
 */
function drawConnection(sourceElement, targetElement, mapping) {
    const sourceRect = sourceElement.getBoundingClientRect();
    const targetRect = targetElement.getBoundingClientRect();
    const canvasRect = connectionCanvas.getBoundingClientRect();
    
    // Calculate line coordinates
    const x1 = sourceRect.right - canvasRect.left;
    const y1 = sourceRect.top + sourceRect.height / 2 - canvasRect.top;
    const x2 = targetRect.left - canvasRect.left;
    const y2 = targetRect.top + targetRect.height / 2 - canvasRect.top;
    
    // Create SVG path element
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    
    // Use cubic bezier curve for smooth connection
    const curve = `M ${x1} ${y1} C ${x1 + 50} ${y1}, ${x2 - 50} ${y2}, ${x2} ${y2}`;
    path.setAttribute('d', curve);
    path.setAttribute('class', 'connection-line');
    
    // Style based on mapping type
    if (mapping.confidence > 0.9 && mapping.suggested) {
        path.classList.add('auto-mapped');
    } else if (mapping.suggested && !mapping.reviewed) {
        path.classList.add('suggested');
    }
    
    // Store mapping ID for deletion
    path.dataset.mappingId = mapping.id;
    
    // Add click handler to edit transformation (left click)
    path.addEventListener('click', (e) => {
        // Shift+Click to delete, normal click to edit
        if (e.shiftKey) {
            deleteMapping(mapping.id);
        } else {
            handleConnectionClick(mapping);
        }
    });
    
    connectionCanvas.appendChild(path);
}

/**
 * Handle field click
 */
function handleFieldClick(field, side) {
    const mapping = state.mappings.find(m => 
        side === 'source' ? m.source === field.path : m.target === field.path
    );
    
    if (mapping) {
        showTransformationEditor(mapping);
    }
}

/**
 * Handle connection line click
 */
function handleConnectionClick(mapping) {
    showTransformationEditor(mapping);
}

/**
 * Delete a mapping
 */
function deleteMapping(mappingId) {
    console.log('[Delete] Attempting to delete mapping:', mappingId);
    console.log('[Delete] Current mappings:', state.mappings);
    
    const mapping = state.mappings.find(m => m.id === mappingId);
    console.log('[Delete] Found mapping:', mapping);
    
    if (!mapping) {
        console.error('[Delete] Mapping not found!');
        return;
    }
    
    // No confirmation needed - just delete directly
    // (or we could add a custom modal if needed)
    
    // Remove from state
    state.mappings = state.mappings.filter(m => m.id !== mappingId);
    console.log('[Delete] Mappings after deletion:', state.mappings);
    
    // Notify extension
    vscode.postMessage({
        command: 'deleteMapping',
        mappingId
    });
    
    // Update UI
    renderSourceFields();
    renderTargetFields();
    redrawConnections();
    updateMappingCount();
    updateStatus(`✓ Deleted mapping: ${mapping.source} → ${mapping.target}`);
    
    log('Deleted mapping', { id: mappingId });
}

/**
 * Show transformation editor modal
 */
function showTransformationEditor(mapping) {
    const modal = document.getElementById('transformationModal');
    const transformationType = document.getElementById('transformationType');
    
    // Set current transformation type
    transformationType.value = mapping.transformation?.type || 'none';
    
    // Store current mapping in modal
    modal.dataset.mappingId = mapping.id;
    
    modal.style.display = 'flex';
    
    log('Opened transformation editor', mapping);
}

/**
 * Handle refresh button - reset everything to initial state
 */
function handleRefresh() {
    console.log('[Refresh] Resetting mapping editor to initial state');
    
    // Clear state (but keep backends!)
    state.sourceFields = [];
    state.targetFields = [];
    state.mappings = [];
    state.suggestions = [];
    state.selectedSourceSchema = null;
    state.selectedTargetSchema = null;
    // state.backends stays intact
    // state.sourceSchemas stays intact
    // state.targetSchemas stays intact
    
    // Clear UI
    sourceFieldsContainer.innerHTML = '';
    targetFieldsContainer.innerHTML = '';
    
    // Clear connection canvas
    const svg = connectionCanvas;
    while (svg.firstChild) {
        svg.removeChild(svg.firstChild);
    }
    
    // Reset backend selects to empty (but keep the options)
    const sourceBackendSelect = document.getElementById('sourceBackendSelect');
    const targetBackendSelect = document.getElementById('targetBackendSelect');
    if (sourceBackendSelect) {
        sourceBackendSelect.value = '';
    }
    if (targetBackendSelect) {
        targetBackendSelect.value = '';
    }
    
    // Hide and reset schema selects
    const sourceSchemaSelect = document.getElementById('sourceSchemaSelect');
    const targetSchemaSelect = document.getElementById('targetSchemaSelect');
    if (sourceSchemaSelect) {
        sourceSchemaSelect.style.display = 'none';
        sourceSchemaSelect.innerHTML = '<option value="">Select Schema...</option>';
    }
    if (targetSchemaSelect) {
        targetSchemaSelect.style.display = 'none';
        targetSchemaSelect.innerHTML = '<option value="">Select Schema...</option>';
    }
    
    // Clear file names
    const sourceFileName = document.getElementById('sourceFileName');
    const targetFileName = document.getElementById('targetFileName');
    if (sourceFileName) {
        sourceFileName.textContent = '';
    }
    if (targetFileName) {
        targetFileName.textContent = '';
    }
    
    // Clear file inputs
    const sourceFileInput = document.getElementById('sourceFileInput');
    const targetFileInput = document.getElementById('targetFileInput');
    if (sourceFileInput) {
        sourceFileInput.value = '';
    }
    if (targetFileInput) {
        targetFileInput.value = '';
    }
    
    // Update status and mapping count
    updateMappingCount();
    updateStatus('✓ Editor reset - Ready for new mapping');
    
    log('Editor refreshed - backends preserved');
}

/**
 * Handle save transformation
 */
function handleSaveTransformation() {
    const modal = document.getElementById('transformationModal');
    const mappingId = modal.dataset.mappingId;
    const transformationType = document.getElementById('transformationType').value;
    
    const mapping = state.mappings.find(m => m.id === mappingId);
    if (mapping) {
        mapping.transformation = {
            type: transformationType,
            parameters: {},
            description: transformationType
        };
        
        // Notify extension
        vscode.postMessage({
            command: 'saveMapping',
            mapping
        });
        
        updateStatus(`Updated transformation for ${mapping.source} → ${mapping.target}`);
    }
    
    modal.style.display = 'none';
}

/**
 * Handle cancel transformation
 */
function handleCancelTransformation() {
    const modal = document.getElementById('transformationModal');
    modal.style.display = 'none';
}

/**
 * Handle generate code button
 */
function handleGenerateCode() {
    const config = {
        id: generateId(),
        name: 'My Orchestration',
        description: 'Generated orchestration',
        source: {},
        target: {},
        mappings: state.mappings,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    vscode.postMessage({
        command: 'generateCode',
        config
    });
    
    updateStatus('Generating orchestrator code...');
}

/**
 * Handle export config button
 */
function handleExportConfig() {
    const config = {
        id: generateId(),
        name: 'My Orchestration',
        description: 'Generated orchestration',
        source: {},
        target: {},
        mappings: state.mappings,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    vscode.postMessage({
        command: 'exportConfig',
        config
    });
}

/**
 * Handle source backend change
 */
function handleSourceBackendChange(e) {
    const backendId = e.target.value;
    console.log('[Frontend] Source backend changed:', backendId);
    log('Source backend changed', backendId);
    
    if (backendId) {
        updateStatus(`Loading schemas for ${backendId}...`);
        vscode.postMessage({
            command: 'loadAvailableSchemas',
            backendId: backendId,
            side: 'source'
        });
    } else {
        // Clear schema select
        const schemaSelect = document.getElementById('sourceSchemaSelect');
        if (schemaSelect) {
            schemaSelect.style.display = 'none';
            schemaSelect.innerHTML = '<option value="">Select Schema...</option>';
        }
        sourceFieldsContainer.innerHTML = '';
    }
}

/**
 * Handle target backend change
 */
function handleTargetBackendChange(e) {
    const backendId = e.target.value;
    log('Target backend changed', backendId);
    
    if (backendId) {
        updateStatus(`Loading schemas for ${backendId}...`);
        vscode.postMessage({
            command: 'loadAvailableSchemas',
            backendId: backendId,
            side: 'target'
        });
    } else {
        // Clear schema select
        const schemaSelect = document.getElementById('targetSchemaSelect');
        if (schemaSelect) {
            schemaSelect.style.display = 'none';
            schemaSelect.innerHTML = '<option value="">Select Schema...</option>';
        }
        targetFieldsContainer.innerHTML = '';
    }
}

/**
 * Handle file upload (unified for source and target)
 */
function handleFileChange(e, side) {
    const file = e.target.files?.[0];
    if (!file) {
        return;
    }
    
    const fileName = file.name;
    const fileNameSpan = document.getElementById(`${side}FileName`);
    
    // Check file extension
    const ext = fileName.toLowerCase().split('.').pop();
    if (!['csv', 'txt', 'xlsx', 'xls'].includes(ext)) {
        updateStatus('❌ Unsupported file format. Use .csv, .txt, .xlsx, or .xls');
        return;
    }
    
    updateStatus(`Reading ${fileName}...`);
    
    // Read file content
    const reader = new FileReader();
    reader.onload = (event) => {
        const content = event.target.result;
        
        // Send to extension
        vscode.postMessage({
            command: side === 'source' ? 'importSourceFile' : 'importTargetFile',
            fileName: fileName,
            content: content
        });
        
        // Update UI
        if (fileNameSpan) {
            fileNameSpan.textContent = fileName;
        }
        
        // Clear backend selection since we're using file now
        const backendSelect = document.getElementById(`${side}BackendSelect`);
        if (backendSelect) {
            backendSelect.value = '';
        }
        const schemaSelect = document.getElementById(`${side}SchemaSelect`);
        if (schemaSelect) {
            schemaSelect.style.display = 'none';
        }
    };
    
    reader.onerror = () => {
        updateStatus('❌ Failed to read file');
    };
    
    // For Excel files, read as Data URL (base64), for CSV/TXT read as text
    if (ext === 'xlsx' || ext === 'xls') {
        reader.readAsDataURL(file);
    } else {
        reader.readAsText(file);
    }
}

/**
 * Handle source file upload (DEPRECATED - use handleFileChange)
 */
function handleSourceFileChange(e) {
    handleFileChange(e, 'source');
}

/**
 * Handle schemas available for a backend
 */
function handleSchemasAvailable(side, schemas) {
    const schemaSelect = document.getElementById(`${side}SchemaSelect`);
    if (!schemaSelect) {
        return;
    }

    // Populate schema dropdown
    schemaSelect.innerHTML = '<option value="">Select Schema...</option>';
    schemas.forEach(schema => {
        const option = document.createElement('option');
        option.value = schema;
        option.textContent = schema;
        schemaSelect.appendChild(option);
    });

    // Show the dropdown
    schemaSelect.style.display = 'block';
    updateStatus(`${schemas.length} schema(s) available`);
}

/**
 * Handle source schema change
 */
function handleSourceSchemaChange(e) {
    const schemaName = e.target.value;
    state.selectedSourceSchema = schemaName;
    
    if (schemaName) {
        const backendId = document.getElementById('sourceBackendSelect')?.value;
        updateStatus(`Loading fields for ${schemaName}...`);
        vscode.postMessage({
            command: 'loadSchemaFields',
            backendId: backendId,
            schemaName: schemaName,
            side: 'source'
        });
    } else {
        sourceFieldsContainer.innerHTML = '';
    }
}

/**
 * Handle target schema change
 */
function handleTargetSchemaChange(e) {
    const schemaName = e.target.value;
    state.selectedTargetSchema = schemaName;
    
    if (schemaName) {
        const backendId = document.getElementById('targetBackendSelect')?.value;
        updateStatus(`Loading fields for ${schemaName}...`);
        vscode.postMessage({
            command: 'loadSchemaFields',
            backendId: backendId,
            schemaName: schemaName,
            side: 'target'
        });
    } else {
        targetFieldsContainer.innerHTML = '';
    }
}

/**
 * Find field by path
 */
function findFieldByPath(path, side) {
    const fields = side === 'source' ? state.sourceFields : state.targetFields;
    return fields.find(f => f.path === path);
}

/**
 * Update status text
 */
function updateStatus(text) {
    if (statusText) {
        statusText.textContent = text;
    }
}

/**
 * Update mapping count
 */
function updateMappingCount() {
    if (mappingCount) {
        mappingCount.textContent = `${state.mappings.length} mapping${state.mappings.length !== 1 ? 's' : ''}`;
    }
}

/**
 * Generate unique ID
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * Log message to extension
 */
function log(message, data) {
    vscode.postMessage({
        command: 'log',
        message: `${message}${data ? ': ' + JSON.stringify(data) : ''}`
    });
}

// Load initial test data
setTimeout(() => {
    // Simulate loading schemas for testing
    handleSchemasLoaded(
        [
            { name: 'id', path: 'id', type: 'integer', nullable: false, required: true, isArray: false, description: 'Pet ID' },
            { name: 'name', path: 'name', type: 'string', nullable: false, required: true, isArray: false, description: 'Pet name' },
            { name: 'status', path: 'status', type: 'string', nullable: false, required: false, isArray: false, description: 'Pet status' }
        ],
        [
            { name: 'productId', path: 'productId', type: 'integer', nullable: false, required: true, isArray: false, description: 'Product ID' },
            { name: 'productName', path: 'productName', type: 'string', nullable: false, required: true, isArray: false, description: 'Product name' },
            { name: 'category', path: 'category', type: 'string', nullable: true, required: false, isArray: false, description: 'Product category' }
        ]
    );
}, 500);
