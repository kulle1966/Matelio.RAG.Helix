import { Logger } from '../utils/logger';
import { ParsedAPI, ParsedModel, ParsedEndpoint, ParsedProperty, ParsedParameter } from './schema-parser';
import { XMLParser } from 'fast-xml-parser';

const logger = new Logger('ODataParser');

/**
 * OData Metadata XML Structure
 */
interface ODataMetadata {
    'edmx:Edmx': {
        'edmx:DataServices': {
            Schema: ODataSchema | ODataSchema[];
        };
    };
}

interface ODataSchema {
    '@_Namespace': string;
    EntityType?: ODataEntityType | ODataEntityType[];
    ComplexType?: ODataComplexType | ODataComplexType[];
    EnumType?: ODataEnumType | ODataEnumType[];
    EntityContainer?: ODataEntityContainer;
}

interface ODataEntityType {
    '@_Name': string;
    '@_BaseType'?: string;
    Key?: { PropertyRef: { '@_Name': string } | { '@_Name': string }[] };
    Property?: ODataProperty | ODataProperty[];
    NavigationProperty?: ODataNavigationProperty | ODataNavigationProperty[];
}

interface ODataComplexType {
    '@_Name': string;
    Property?: ODataProperty | ODataProperty[];
}

interface ODataEnumType {
    '@_Name': string;
    '@_UnderlyingType'?: string;
    '@_IsFlags'?: string;
    Member?: ODataEnumMember | ODataEnumMember[];
}

interface ODataEnumMember {
    '@_Name': string;
    '@_Value'?: string;
}

interface ODataProperty {
    '@_Name': string;
    '@_Type': string;
    '@_Nullable'?: string;
    '@_MaxLength'?: string;
    '@_Precision'?: string;
    '@_Scale'?: string;
    '@_DefaultValue'?: string;
}

interface ODataNavigationProperty {
    '@_Name': string;
    '@_Type': string;
    '@_Nullable'?: string;
    '@_Partner'?: string;
}

interface ODataEntityContainer {
    '@_Name': string;
    EntitySet?: ODataEntitySet | ODataEntitySet[];
    FunctionImport?: ODataFunctionImport | ODataFunctionImport[];
    ActionImport?: ODataActionImport | ODataActionImport[];
}

interface ODataEntitySet {
    '@_Name': string;
    '@_EntityType': string;
}

interface ODataFunctionImport {
    '@_Name': string;
    '@_Function': string;
    '@_EntitySet'?: string;
}

interface ODataActionImport {
    '@_Name': string;
    '@_Action': string;
    '@_EntitySet'?: string;
}

/**
 * OData Metadata Parser
 */
export class ODataParser {
    private metadata: any;
    private namespace: string = '';
    private entityTypes: Map<string, ODataEntityType> = new Map();
    private complexTypes: Map<string, ODataComplexType> = new Map();
    private enumTypes: Map<string, ODataEnumType> = new Map();

    constructor(metadata: any) {
        this.metadata = metadata;
    }

    /**
     * Parse OData $metadata to ParsedAPI
     */
    public parse(): ParsedAPI {
        logger.info('Parsing OData $metadata...');

        // Extract schema
        const schema = this.extractSchema();
        if (!schema) {
            throw new Error('Invalid OData metadata: Schema not found');
        }

        this.namespace = schema['@_Namespace'] || 'OData';

        // Build type maps
        this.buildTypeMaps(schema);

        // Parse models and endpoints
        const models = this.parseModels(schema);
        const endpoints = this.parseEndpoints(schema);

        const api: ParsedAPI = {
            name: this.namespace,
            version: '4.0',
            description: `OData Service - ${this.namespace}`,
            baseUrl: '',
            models,
            endpoints
        };

        logger.info(`Parsed ${models.length} models and ${endpoints.length} endpoints from OData metadata`);
        return api;
    }

    /**
     * Extract schema from metadata
     */
    private extractSchema(): ODataSchema | null {
        try {
            const dataServices = this.metadata['edmx:Edmx']['edmx:DataServices'];
            if (!dataServices) {
                return null;
            }

            const schemas = dataServices.Schema;
            // Return first schema or single schema
            return Array.isArray(schemas) ? schemas[0] : schemas;
        } catch (error) {
            logger.error(`Failed to extract schema from OData metadata: ${error}`);
            return null;
        }
    }

    /**
     * Build type maps for quick lookup
     */
    private buildTypeMaps(schema: ODataSchema): void {
        // EntityTypes
        if (schema.EntityType) {
            const entityTypes = Array.isArray(schema.EntityType) ? schema.EntityType : [schema.EntityType];
            entityTypes.forEach(et => {
                this.entityTypes.set(et['@_Name'], et);
            });
        }

        // ComplexTypes
        if (schema.ComplexType) {
            const complexTypes = Array.isArray(schema.ComplexType) ? schema.ComplexType : [schema.ComplexType];
            complexTypes.forEach(ct => {
                this.complexTypes.set(ct['@_Name'], ct);
            });
        }

        // EnumTypes
        if (schema.EnumType) {
            const enumTypes = Array.isArray(schema.EnumType) ? schema.EnumType : [schema.EnumType];
            enumTypes.forEach(et => {
                this.enumTypes.set(et['@_Name'], et);
            });
        }
    }

    /**
     * Parse all models (EntityTypes, ComplexTypes, EnumTypes)
     */
    private parseModels(schema: ODataSchema): ParsedModel[] {
        const models: ParsedModel[] = [];

        // Parse EntityTypes
        this.entityTypes.forEach((entityType, name) => {
            const model = this.parseEntityType(name, entityType);
            if (model) {
                models.push(model);
            }
        });

        // Parse ComplexTypes
        this.complexTypes.forEach((complexType, name) => {
            const model = this.parseComplexType(name, complexType);
            if (model) {
                models.push(model);
            }
        });

        // Parse EnumTypes
        this.enumTypes.forEach((enumType, name) => {
            const model = this.parseEnumType(name, enumType);
            if (model) {
                models.push(model);
            }
        });

        return models;
    }

    /**
     * Parse EntityType to ParsedModel
     */
    private parseEntityType(name: string, entityType: ODataEntityType): ParsedModel {
        const properties = this.parseProperties(entityType.Property);
        const navigationProps = this.parseNavigationProperties(entityType.NavigationProperty);

        return {
            name: this.sanitizeName(name),
            description: `Entity: ${name}`,
            properties: [...properties, ...navigationProps],
            baseClass: entityType['@_BaseType'] ? this.getTypeName(entityType['@_BaseType']) : undefined,
            isEnum: false
        };
    }

    /**
     * Parse ComplexType to ParsedModel
     */
    private parseComplexType(name: string, complexType: ODataComplexType): ParsedModel {
        const properties = this.parseProperties(complexType.Property);

        return {
            name: this.sanitizeName(name),
            description: `Complex Type: ${name}`,
            properties,
            isEnum: false
        };
    }

    /**
     * Parse EnumType to ParsedModel
     */
    private parseEnumType(name: string, enumType: ODataEnumType): ParsedModel {
        const members = Array.isArray(enumType.Member) ? enumType.Member : enumType.Member ? [enumType.Member] : [];

        return {
            name: this.sanitizeName(name),
            description: `Enum: ${name}`,
            properties: [],
            isEnum: true,
            enumValues: members.map(m => m['@_Name'])
        };
    }

    /**
     * Parse properties
     */
    private parseProperties(properties?: ODataProperty | ODataProperty[]): ParsedProperty[] {
        if (!properties) {
            return [];
        }

        const props = Array.isArray(properties) ? properties : [properties];
        return props.map(prop => this.parseProperty(prop));
    }

    /**
     * Parse single property
     */
    private parseProperty(property: ODataProperty): ParsedProperty {
        const odataType = property['@_Type'];
        const nullable = property['@_Nullable'] !== 'false';
        const { type, isArray } = this.mapODataType(odataType);

        return {
            name: property['@_Name'],
            type,
            description: undefined,
            required: !nullable,
            nullable,
            isArray,
            isEnum: this.enumTypes.has(this.getTypeName(odataType)),
            validation: {
                required: !nullable,
                maxLength: property['@_MaxLength'] ? parseInt(property['@_MaxLength'], 10) : undefined
            },
            default: property['@_DefaultValue']
        };
    }

    /**
     * Parse navigation properties
     */
    private parseNavigationProperties(navProps?: ODataNavigationProperty | ODataNavigationProperty[]): ParsedProperty[] {
        if (!navProps) {
            return [];
        }

        const props = Array.isArray(navProps) ? navProps : [navProps];
        return props.map(prop => {
            const nullable = prop['@_Nullable'] !== 'false';
            const { type, isArray } = this.mapODataType(prop['@_Type']);

            return {
                name: prop['@_Name'],
                type,
                description: `Navigation property to ${type}`,
                required: false,
                nullable: true,
                isArray,
                isEnum: false
            };
        });
    }

    /**
     * Parse endpoints from EntityContainer
     */
    private parseEndpoints(schema: ODataSchema): ParsedEndpoint[] {
        const endpoints: ParsedEndpoint[] = [];

        if (!schema.EntityContainer) {
            return endpoints;
        }

        const container = schema.EntityContainer;

        // Parse EntitySets (CRUD operations)
        if (container.EntitySet) {
            const entitySets = Array.isArray(container.EntitySet) ? container.EntitySet : [container.EntitySet];
            entitySets.forEach(entitySet => {
                endpoints.push(...this.generateCrudEndpoints(entitySet));
            });
        }

        // Parse FunctionImports
        if (container.FunctionImport) {
            const functionImports = Array.isArray(container.FunctionImport) ? container.FunctionImport : [container.FunctionImport];
            functionImports.forEach(func => {
                endpoints.push(this.parseFunctionImport(func));
            });
        }

        // Parse ActionImports
        if (container.ActionImport) {
            const actionImports = Array.isArray(container.ActionImport) ? container.ActionImport : [container.ActionImport];
            actionImports.forEach(action => {
                endpoints.push(this.parseActionImport(action));
            });
        }

        return endpoints;
    }

    /**
     * Generate CRUD endpoints for EntitySet
     */
    private generateCrudEndpoints(entitySet: ODataEntitySet): ParsedEndpoint[] {
        const entitySetName = entitySet['@_Name'];
        const entityTypeName = this.getTypeName(entitySet['@_EntityType']);
        const entityType = this.entityTypes.get(entityTypeName);

        if (!entityType) {
            return [];
        }

        // Get key property
        const keyProp = this.getKeyProperty(entityType);

        return [
            // GET Collection
            {
                operationId: `get${entitySetName}`,
                method: 'GET',
                path: `/${entitySetName}`,
                summary: `Get all ${entitySetName}`,
                description: `Retrieve collection of ${entityTypeName}`,
                tags: [entitySetName],
                parameters: [
                    { name: '$top', type: 'int', location: 'query', required: false, nullable: true, description: 'Limit number of results' },
                    { name: '$skip', type: 'int', location: 'query', required: false, nullable: true, description: 'Skip number of results' },
                    { name: '$filter', type: 'string', location: 'query', required: false, nullable: true, description: 'Filter expression' },
                    { name: '$orderby', type: 'string', location: 'query', required: false, nullable: true, description: 'Order by expression' },
                    { name: '$select', type: 'string', location: 'query', required: false, nullable: true, description: 'Select properties' },
                    { name: '$expand', type: 'string', location: 'query', required: false, nullable: true, description: 'Expand navigation properties' }
                ],
                responses: [
                    { statusCode: '200', type: `ODataResponse<${entityTypeName}>`, description: 'Success', isSuccess: true }
                ],
                deprecated: false
            },
            // GET Single
            {
                operationId: `get${entityTypeName}ById`,
                method: 'GET',
                path: `/${entitySetName}({${keyProp.name}})`,
                summary: `Get ${entityTypeName} by ID`,
                description: `Retrieve single ${entityTypeName}`,
                tags: [entitySetName],
                parameters: [
                    { name: keyProp.name, type: keyProp.type, location: 'path', required: true, nullable: false, description: 'Entity key' },
                    { name: '$select', type: 'string', location: 'query', required: false, nullable: true, description: 'Select properties' },
                    { name: '$expand', type: 'string', location: 'query', required: false, nullable: true, description: 'Expand navigation properties' }
                ],
                responses: [
                    { statusCode: '200', type: entityTypeName, description: 'Success', isSuccess: true },
                    { statusCode: '404', description: 'Not found', isSuccess: false }
                ],
                deprecated: false
            },
            // POST (Create)
            {
                operationId: `create${entityTypeName}`,
                method: 'POST',
                path: `/${entitySetName}`,
                summary: `Create ${entityTypeName}`,
                description: `Create new ${entityTypeName}`,
                tags: [entitySetName],
                parameters: [],
                requestBody: {
                    type: entityTypeName,
                    description: `${entityTypeName} to create`,
                    required: true
                },
                responses: [
                    { statusCode: '201', type: entityTypeName, description: 'Created', isSuccess: true },
                    { statusCode: '400', description: 'Bad request', isSuccess: false }
                ],
                deprecated: false
            },
            // PATCH (Update)
            {
                operationId: `update${entityTypeName}`,
                method: 'PATCH',
                path: `/${entitySetName}({${keyProp.name}})`,
                summary: `Update ${entityTypeName}`,
                description: `Update existing ${entityTypeName}`,
                tags: [entitySetName],
                parameters: [
                    { name: keyProp.name, type: keyProp.type, location: 'path', required: true, nullable: false, description: 'Entity key' }
                ],
                requestBody: {
                    type: entityTypeName,
                    description: `${entityTypeName} updates`,
                    required: true
                },
                responses: [
                    { statusCode: '204', description: 'No content', isSuccess: true },
                    { statusCode: '404', description: 'Not found', isSuccess: false }
                ],
                deprecated: false
            },
            // DELETE
            {
                operationId: `delete${entityTypeName}`,
                method: 'DELETE',
                path: `/${entitySetName}({${keyProp.name}})`,
                summary: `Delete ${entityTypeName}`,
                description: `Delete ${entityTypeName}`,
                tags: [entitySetName],
                parameters: [
                    { name: keyProp.name, type: keyProp.type, location: 'path', required: true, nullable: false, description: 'Entity key' }
                ],
                responses: [
                    { statusCode: '204', description: 'No content', isSuccess: true },
                    { statusCode: '404', description: 'Not found', isSuccess: false }
                ],
                deprecated: false
            }
        ];
    }

    /**
     * Get key property from EntityType
     */
    private getKeyProperty(entityType: ODataEntityType): ParsedProperty {
        if (entityType.Key) {
            const keyRef = Array.isArray(entityType.Key.PropertyRef) 
                ? entityType.Key.PropertyRef[0] 
                : entityType.Key.PropertyRef;
            
            const keyName = keyRef['@_Name'];
            const props = Array.isArray(entityType.Property) ? entityType.Property : entityType.Property ? [entityType.Property] : [];
            const keyProp = props.find(p => p['@_Name'] === keyName);

            if (keyProp) {
                return this.parseProperty(keyProp);
            }
        }

        // Default key
        return {
            name: 'Id',
            type: 'string',
            required: true,
            nullable: false,
            isArray: false,
            isEnum: false
        };
    }

    /**
     * Parse FunctionImport
     */
    private parseFunctionImport(func: ODataFunctionImport): ParsedEndpoint {
        return {
            operationId: func['@_Name'],
            method: 'GET',
            path: `/${func['@_Name']}()`,
            summary: `Function: ${func['@_Name']}`,
            description: `OData Function Import`,
            tags: ['Functions'],
            parameters: [],
            responses: [
                { statusCode: '200', description: 'Success', isSuccess: true }
            ],
            deprecated: false
        };
    }

    /**
     * Parse ActionImport
     */
    private parseActionImport(action: ODataActionImport): ParsedEndpoint {
        return {
            operationId: action['@_Name'],
            method: 'POST',
            path: `/${action['@_Name']}`,
            summary: `Action: ${action['@_Name']}`,
            description: `OData Action Import`,
            tags: ['Actions'],
            parameters: [],
            responses: [
                { statusCode: '200', description: 'Success', isSuccess: true }
            ],
            deprecated: false
        };
    }

    /**
     * Map OData type to C# type
     */
    private mapODataType(odataType: string): { type: string; isArray: boolean } {
        // Handle Collection(Type)
        const collectionMatch = odataType.match(/^Collection\((.+)\)$/);
        if (collectionMatch) {
            const innerType = this.mapODataType(collectionMatch[1]);
            return { type: innerType.type, isArray: true };
        }

        // Remove namespace prefix
        const typeName = this.getTypeName(odataType);

        // Check if it's a custom type (EntityType, ComplexType, EnumType)
        if (this.entityTypes.has(typeName) || this.complexTypes.has(typeName)) {
            return { type: this.sanitizeName(typeName), isArray: false };
        }
        if (this.enumTypes.has(typeName)) {
            return { type: this.sanitizeName(typeName), isArray: false };
        }

        // Map primitive types
        const typeMap: Record<string, string> = {
            'Edm.String': 'string',
            'Edm.Int16': 'short',
            'Edm.Int32': 'int',
            'Edm.Int64': 'long',
            'Edm.Decimal': 'decimal',
            'Edm.Double': 'double',
            'Edm.Single': 'float',
            'Edm.Boolean': 'bool',
            'Edm.DateTime': 'DateTime',
            'Edm.DateTimeOffset': 'DateTimeOffset',
            'Edm.Date': 'DateTime',
            'Edm.TimeOfDay': 'TimeSpan',
            'Edm.Duration': 'TimeSpan',
            'Edm.Guid': 'Guid',
            'Edm.Binary': 'byte[]',
            'Edm.Byte': 'byte',
            'Edm.SByte': 'sbyte'
        };

        return { 
            type: typeMap[odataType] || typeMap[typeName] || 'object', 
            isArray: false 
        };
    }

    /**
     * Get type name without namespace
     */
    private getTypeName(fullTypeName: string): string {
        const parts = fullTypeName.split('.');
        return parts[parts.length - 1];
    }

    /**
     * Sanitize name for C#
     */
    private sanitizeName(name: string): string {
        // PascalCase
        return name.charAt(0).toUpperCase() + name.slice(1);
    }
}
