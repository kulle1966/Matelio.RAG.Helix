import { Logger } from '../utils/logger';

const logger = new Logger('SchemaParser');

/**
 * OpenAPI Schema Types
 */
export interface OpenAPISchema {
    openapi: string;
    info: OpenAPIInfo;
    servers?: OpenAPIServer[];
    paths: Record<string, OpenAPIPathItem>;
    components?: OpenAPIComponents;
}

export interface OpenAPIInfo {
    title: string;
    version: string;
    description?: string;
}

export interface OpenAPIServer {
    url: string;
    description?: string;
}

export interface OpenAPIPathItem {
    get?: OpenAPIOperation;
    post?: OpenAPIOperation;
    put?: OpenAPIOperation;
    delete?: OpenAPIOperation;
    patch?: OpenAPIOperation;
    parameters?: OpenAPIParameter[];
}

export interface OpenAPIOperation {
    operationId?: string;
    summary?: string;
    description?: string;
    tags?: string[];
    parameters?: OpenAPIParameter[];
    requestBody?: OpenAPIRequestBody;
    responses: Record<string, OpenAPIResponse>;
    deprecated?: boolean;
}

export interface OpenAPIParameter {
    name: string;
    in: 'path' | 'query' | 'header' | 'cookie';
    description?: string;
    required?: boolean;
    schema: OpenAPISchemaObject;
}

export interface OpenAPIRequestBody {
    description?: string;
    required?: boolean;
    content: Record<string, OpenAPIMediaType>;
}

export interface OpenAPIResponse {
    description: string;
    content?: Record<string, OpenAPIMediaType>;
}

export interface OpenAPIMediaType {
    schema: OpenAPISchemaObject;
}

export interface OpenAPIComponents {
    schemas?: Record<string, OpenAPISchemaObject>;
    parameters?: Record<string, OpenAPIParameter>;
    responses?: Record<string, OpenAPIResponse>;
    securitySchemes?: Record<string, any>;
}

export interface OpenAPISchemaObject {
    type?: string;
    format?: string;
    description?: string;
    nullable?: boolean;
    enum?: any[];
    items?: OpenAPISchemaObject;
    properties?: Record<string, OpenAPISchemaObject>;
    required?: string[];
    allOf?: OpenAPISchemaObject[];
    oneOf?: OpenAPISchemaObject[];
    anyOf?: OpenAPISchemaObject[];
    $ref?: string;
    additionalProperties?: boolean | OpenAPISchemaObject;
    minimum?: number;
    maximum?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    default?: any;
}

/**
 * Parsed Model for Code Generation
 */
export interface ParsedModel {
    name: string;
    description?: string;
    properties: ParsedProperty[];
    baseClass?: string;
    isEnum: boolean;
    enumValues?: string[];
}

export interface ParsedProperty {
    name: string;
    type: string;
    description?: string;
    required: boolean;
    nullable: boolean;
    isArray: boolean;
    isEnum: boolean;
    enumValues?: string[];
    validation?: PropertyValidation;
    default?: any;
}

export interface PropertyValidation {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    minimum?: number;
    maximum?: number;
    pattern?: string;
}

/**
 * Parsed Endpoint for Code Generation
 */
export interface ParsedEndpoint {
    operationId: string;
    method: string;
    path: string;
    summary?: string;
    description?: string;
    tags: string[];
    parameters: ParsedParameter[];
    requestBody?: ParsedRequestBody;
    responses: ParsedResponse[];
    deprecated: boolean;
}

export interface ParsedParameter {
    name: string;
    type: string;
    location: 'path' | 'query' | 'header';
    description?: string;
    required: boolean;
    nullable: boolean;
}

export interface ParsedRequestBody {
    type: string;
    description?: string;
    required: boolean;
}

export interface ParsedResponse {
    statusCode: string;
    type?: string;
    description: string;
    isSuccess: boolean;
}

/**
 * Complete Parsed API
 */
export interface ParsedAPI {
    name: string;
    version: string;
    description?: string;
    baseUrl: string;
    models: ParsedModel[];
    endpoints: ParsedEndpoint[];
}

/**
 * OpenAPI Schema Parser
 */
export class SchemaParser {
    private schema: OpenAPISchema;
    private resolvedRefs: Map<string, OpenAPISchemaObject> = new Map();

    constructor(schema: OpenAPISchema) {
        this.schema = schema;
    }

    /**
     * Parse complete API
     */
    public parse(): ParsedAPI {
        logger.info('Parsing OpenAPI schema...');
        
        const models = this.parseModels();
        const endpoints = this.parseEndpoints();

        const api: ParsedAPI = {
            name: this.sanitizeName(this.schema.info.title),
            version: this.schema.info.version,
            description: this.schema.info.description,
            baseUrl: this.schema.servers?.[0]?.url || '',
            models,
            endpoints
        };

        logger.info(`Parsed ${models.length} models and ${endpoints.length} endpoints`);
        return api;
    }

    /**
     * Parse all models from components/schemas
     */
    private parseModels(): ParsedModel[] {
        const models: ParsedModel[] = [];
        
        if (!this.schema.components?.schemas) {
            return models;
        }

        for (const [name, schema] of Object.entries(this.schema.components.schemas)) {
            const model = this.parseModel(name, schema);
            if (model) {
                models.push(model);
            }
        }

        return models;
    }

    /**
     * Parse a single model
     */
    private parseModel(name: string, schema: OpenAPISchemaObject): ParsedModel | null {
        // Handle enums
        if (schema.enum) {
            return {
                name: this.sanitizeName(name),
                description: schema.description,
                properties: [],
                isEnum: true,
                enumValues: schema.enum.map(v => String(v))
            };
        }

        // Handle objects
        if (schema.type === 'object' || schema.properties) {
            const properties = this.parseProperties(schema);
            
            return {
                name: this.sanitizeName(name),
                description: schema.description,
                properties,
                isEnum: false
            };
        }

        // Handle allOf (inheritance)
        if (schema.allOf) {
            const merged = this.mergeSchemas(schema.allOf);
            return this.parseModel(name, merged);
        }

        return null;
    }

    /**
     * Parse properties from schema
     */
    private parseProperties(schema: OpenAPISchemaObject): ParsedProperty[] {
        const properties: ParsedProperty[] = [];
        
        if (!schema.properties) {
            return properties;
        }

        const required = schema.required || [];

        for (const [propName, propSchema] of Object.entries(schema.properties)) {
            const resolved = this.resolveRef(propSchema);
            const property = this.parseProperty(propName, resolved, required.includes(propName));
            properties.push(property);
        }

        return properties;
    }

    /**
     * Parse a single property
     */
    private parseProperty(name: string, schema: OpenAPISchemaObject, required: boolean): ParsedProperty {
        const isArray = schema.type === 'array';
        const itemSchema = isArray && schema.items ? this.resolveRef(schema.items) : schema;
        
        const type = this.mapType(itemSchema);
        const isEnum = Boolean(itemSchema.enum);

        return {
            name: this.sanitizeName(name, true),
            type,
            description: schema.description,
            required,
            nullable: schema.nullable || false,
            isArray,
            isEnum,
            enumValues: itemSchema.enum?.map(v => String(v)),
            validation: {
                required,
                minLength: schema.minLength,
                maxLength: schema.maxLength,
                minimum: schema.minimum,
                maximum: schema.maximum,
                pattern: schema.pattern
            },
            default: schema.default
        };
    }

    /**
     * Parse all endpoints
     */
    private parseEndpoints(): ParsedEndpoint[] {
        const endpoints: ParsedEndpoint[] = [];

        for (const [path, pathItem] of Object.entries(this.schema.paths)) {
            const methods: Array<keyof OpenAPIPathItem> = ['get', 'post', 'put', 'delete', 'patch'];
            
            for (const method of methods) {
                const operation = pathItem[method];
                if (operation && typeof operation === 'object' && 'responses' in operation) {
                    const endpoint = this.parseEndpoint(method, path, operation, pathItem.parameters);
                    endpoints.push(endpoint);
                }
            }
        }

        return endpoints;
    }

    /**
     * Parse a single endpoint
     */
    private parseEndpoint(
        method: string,
        path: string,
        operation: OpenAPIOperation,
        pathParams?: OpenAPIParameter[]
    ): ParsedEndpoint {
        const operationId = operation.operationId || this.generateOperationId(method, path);
        
        const allParams = [...(pathParams || []), ...(operation.parameters || [])];
        const parameters = allParams.map(p => this.parseParameter(p));

        const requestBody = operation.requestBody 
            ? this.parseRequestBody(operation.requestBody)
            : undefined;

        const responses = Object.entries(operation.responses).map(([code, resp]) => 
            this.parseResponse(code, resp)
        );

        return {
            operationId: this.sanitizeName(operationId, true),
            method: method.toUpperCase(),
            path,
            summary: operation.summary,
            description: operation.description,
            tags: operation.tags || [],
            parameters,
            requestBody,
            responses,
            deprecated: operation.deprecated || false
        };
    }

    /**
     * Parse parameter
     */
    private parseParameter(param: OpenAPIParameter): ParsedParameter {
        const resolved = this.resolveRef(param.schema);
        
        return {
            name: this.sanitizeName(param.name, true),
            type: this.mapType(resolved),
            location: param.in as any,
            description: param.description,
            required: param.required || false,
            nullable: resolved.nullable || false
        };
    }

    /**
     * Parse request body
     */
    private parseRequestBody(body: OpenAPIRequestBody): ParsedRequestBody {
        const content = body.content['application/json'] || Object.values(body.content)[0];
        const schema = this.resolveRef(content.schema);
        
        return {
            type: this.mapType(schema),
            description: body.description,
            required: body.required || false
        };
    }

    /**
     * Parse response
     */
    private parseResponse(statusCode: string, response: OpenAPIResponse): ParsedResponse {
        const content = response.content?.['application/json'];
        const schema = content ? this.resolveRef(content.schema) : undefined;
        
        return {
            statusCode,
            type: schema ? this.mapType(schema) : undefined,
            description: response.description,
            isSuccess: statusCode.startsWith('2')
        };
    }

    /**
     * Resolve $ref
     */
    private resolveRef(schema: OpenAPISchemaObject): OpenAPISchemaObject {
        if (!schema.$ref) {
            return schema;
        }

        if (this.resolvedRefs.has(schema.$ref)) {
            return this.resolvedRefs.get(schema.$ref)!;
        }

        const refPath = schema.$ref.replace('#/', '').split('/');
        let resolved: any = this.schema;
        
        for (const part of refPath) {
            resolved = resolved[part];
        }

        this.resolvedRefs.set(schema.$ref, resolved);
        return resolved;
    }

    /**
     * Merge schemas (for allOf)
     */
    private mergeSchemas(schemas: OpenAPISchemaObject[]): OpenAPISchemaObject {
        const merged: OpenAPISchemaObject = {
            type: 'object',
            properties: {},
            required: []
        };

        for (const schema of schemas) {
            const resolved = this.resolveRef(schema);
            
            if (resolved.properties) {
                merged.properties = { ...merged.properties, ...resolved.properties };
            }
            
            if (resolved.required) {
                merged.required = [...(merged.required || []), ...resolved.required];
            }
        }

        return merged;
    }

    /**
     * Map OpenAPI type to C# type
     */
    private mapType(schema: OpenAPISchemaObject): string {
        if (schema.$ref) {
            const refName = schema.$ref.split('/').pop()!;
            return this.sanitizeName(refName);
        }

        if (schema.enum) {
            return 'string'; // Will be enum in generation
        }

        const typeMap: Record<string, string> = {
            'string': 'string',
            'integer': schema.format === 'int64' ? 'long' : 'int',
            'number': schema.format === 'float' ? 'float' : 'double',
            'boolean': 'bool',
            'array': 'List',
            'object': 'object'
        };

        if (schema.type === 'array' && schema.items) {
            const itemType = this.mapType(this.resolveRef(schema.items));
            return `List<${itemType}>`;
        }

        return typeMap[schema.type || 'object'] || 'object';
    }

    /**
     * Sanitize name for C# (PascalCase for types, camelCase for properties)
     */
    private sanitizeName(name: string, isProperty: boolean = false): string {
        // Remove special characters
        let sanitized = name.replace(/[^a-zA-Z0-9_]/g, '_');
        
        // Convert to PascalCase or camelCase
        const parts = sanitized.split('_').filter(p => p.length > 0);
        
        if (isProperty) {
            // camelCase for properties
            return parts.map((p, i) => 
                i === 0 ? p.toLowerCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()
            ).join('');
        } else {
            // PascalCase for types
            return parts.map(p => 
                p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()
            ).join('');
        }
    }

    /**
     * Generate operation ID from method and path
     */
    private generateOperationId(method: string, path: string): string {
        const parts = path.split('/').filter(p => p && !p.startsWith('{'));
        const pathPart = parts.map(p => this.sanitizeName(p)).join('');
        return `${method}${pathPart}`;
    }
}
