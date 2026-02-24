/**
 * Types for API Orchestration and Mapping Configuration
 */

/**
 * Represents a complete orchestration configuration
 */
export interface OrchestrationConfig {
    /** Unique identifier for this orchestration */
    id: string;
    /** Human-readable name */
    name: string;
    /** Optional description */
    description?: string;
    /** Source API configuration */
    source: ApiEndpointConfig;
    /** Target API configuration */
    target: ApiEndpointConfig;
    /** Field mappings between source and target */
    mappings: FieldMapping[];
    /** Generation timestamp */
    createdAt: string;
    /** Last modification timestamp */
    updatedAt: string;
}

/**
 * API endpoint configuration
 */
export interface ApiEndpointConfig {
    /** Backend ID from registry */
    backendId: string;
    /** Backend name for display */
    backendName: string;
    /** HTTP method */
    method: string;
    /** Endpoint path (e.g., /pet/{id}) */
    path: string;
    /** Operation ID from OpenAPI/OData */
    operationId: string;
    /** Response model type name */
    responseType: string;
    /** Request model type name (for POST/PUT) */
    requestType?: string;
}

/**
 * Field mapping between source and target
 */
export interface FieldMapping {
    /** Unique ID for this mapping */
    id: string;
    /** Source field path (e.g., "pet.name" or "pet.tags[0].name") */
    source: string;
    /** Target field path */
    target: string;
    /** Optional transformation to apply */
    transformation?: FieldTransformation;
    /** Confidence score from AI suggestion (0-1) */
    confidence?: number;
    /** Whether this mapping was auto-suggested */
    suggested?: boolean;
    /** Whether user has reviewed/accepted this mapping */
    reviewed?: boolean;
}

/**
 * Transformation applied to a field mapping
 */
export interface FieldTransformation {
    /** Transformation type */
    type: TransformationType;
    /** Parameters for the transformation */
    parameters?: Record<string, any>;
    /** Human-readable description */
    description?: string;
}

/**
 * Available transformation types
 */
export type TransformationType =
    | 'none'                    // No transformation
    | 'toString'                // Convert to string
    | 'toInt'                   // Parse as integer
    | 'toDecimal'               // Parse as decimal
    | 'toDateTime'              // Parse as DateTime
    | 'formatDate'              // Format date (requires format parameter)
    | 'toUpperCase'             // Convert string to uppercase
    | 'toLowerCase'             // Convert string to lowercase
    | 'trim'                    // Trim whitespace
    | 'substring'               // Extract substring (requires start, length)
    | 'concat'                  // Concatenate with other values
    | 'split'                   // Split string (requires delimiter)
    | 'replace'                 // Replace string (requires search, replace)
    | 'multiply'                // Multiply by value
    | 'divide'                  // Divide by value
    | 'add'                     // Add value
    | 'subtract'                // Subtract value
    | 'conditional'             // If/else logic
    | 'lookup'                  // Lookup table mapping
    | 'custom';                 // Custom C# expression

/**
 * Schema field information for UI
 */
export interface SchemaField {
    /** Field name */
    name: string;
    /** Full path in object hierarchy */
    path: string;
    /** Data type */
    type: string;
    /** Whether field is nullable */
    nullable: boolean;
    /** Whether field is required */
    required: boolean;
    /** Field description from schema */
    description?: string;
    /** Child fields (for nested objects) */
    children?: SchemaField[];
    /** Whether field is an array */
    isArray: boolean;
}

/**
 * Mapping suggestion from AI
 */
export interface MappingSuggestion {
    /** Source field path */
    source: string;
    /** Target field path */
    target: string;
    /** Confidence score (0-1) */
    confidence: number;
    /** Reason for the suggestion */
    reason: string;
    /** Suggested transformation (if needed) */
    transformation?: FieldTransformation;
}

/**
 * Orchestrator generation options
 */
export interface OrchestratorGenerationOptions {
    /** Class name for the generated orchestrator */
    className: string;
    /** Namespace for the generated class */
    namespace: string;
    /** Whether to include error handling */
    includeErrorHandling: boolean;
    /** Whether to include logging */
    includeLogging: boolean;
    /** Whether to include validation */
    includeValidation: boolean;
    /** Output file path */
    outputPath: string;
}
