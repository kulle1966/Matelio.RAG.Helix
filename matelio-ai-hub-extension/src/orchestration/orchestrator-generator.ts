import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import { OrchestrationConfig, FieldMapping, OrchestratorGenerationOptions } from './types';

/**
 * Generates C# orchestrator code from mapping configuration
 */
export class OrchestratorGenerator {
    private template?: HandlebarsTemplateDelegate;

    constructor(private readonly templatePath: string) {}

    /**
     * Generate orchestrator code from configuration
     */
    public async generate(
        config: OrchestrationConfig,
        options: OrchestratorGenerationOptions
    ): Promise<string> {
        // Load template if not already loaded
        if (!this.template) {
            await this.loadTemplate();
        }

        // Prepare template data
        const templateData = this.prepareTemplateData(config, options);

        // Generate code
        const code = this.template!(templateData);

        return code;
    }

    /**
     * Load Handlebars template
     */
    private async loadTemplate(): Promise<void> {
        const templateContent = await fs.promises.readFile(this.templatePath, 'utf-8');
        
        // Register custom Handlebars helpers
        this.registerHelpers();
        
        this.template = Handlebars.compile(templateContent);
    }

    /**
     * Register custom Handlebars helpers
     */
    private registerHelpers(): void {
        // Helper to apply transformation
        Handlebars.registerHelper('applyTransformation', (source: string, property: string, transformation: any) => {
            const sourceValue = `source.${property}`;

            if (!transformation || transformation.type === 'none') {
                return sourceValue;
            }

            switch (transformation.type) {
                case 'toString':
                    return `${sourceValue}?.ToString()`;
                
                case 'toInt':
                    return `int.Parse(${sourceValue})`;
                
                case 'toDecimal':
                    return `decimal.Parse(${sourceValue})`;
                
                case 'toDateTime':
                    return `DateTime.Parse(${sourceValue})`;
                
                case 'formatDate':
                    const format = transformation.parameters?.format || 'yyyy-MM-dd';
                    return `${sourceValue}?.ToString("${format}")`;
                
                case 'toUpperCase':
                    return `${sourceValue}?.ToUpper()`;
                
                case 'toLowerCase':
                    return `${sourceValue}?.ToLower()`;
                
                case 'trim':
                    return `${sourceValue}?.Trim()`;
                
                case 'multiply':
                    const multiplier = transformation.parameters?.value || 1;
                    return `${sourceValue} * ${multiplier}`;
                
                case 'divide':
                    const divisor = transformation.parameters?.value || 1;
                    return `${sourceValue} / ${divisor}`;
                
                case 'add':
                    const addValue = transformation.parameters?.value || 0;
                    return `${sourceValue} + ${addValue}`;
                
                case 'subtract':
                    const subtractValue = transformation.parameters?.value || 0;
                    return `${sourceValue} - ${subtractValue}`;
                
                case 'custom':
                    return transformation.parameters?.expression || sourceValue;
                
                default:
                    return sourceValue;
            }
        });
    }

    /**
     * Prepare template data from configuration
     */
    private prepareTemplateData(
        config: OrchestrationConfig,
        options: OrchestratorGenerationOptions
    ): any {
        return {
            className: options.className,
            namespace: options.namespace,
            description: config.description || `Orchestrator for ${config.name}`,
            
            // Source API info
            source: {
                backendName: config.source.backendName,
                clientName: this.getClientClassName(config.source.backendName),
                methodName: this.getMethodName(config.source.operationId),
                responseType: config.source.responseType
            },
            
            // Target API info
            target: {
                backendName: config.target.backendName,
                clientName: this.getClientClassName(config.target.backendName),
                methodName: this.getMethodName(config.target.operationId),
                requestType: config.target.requestType,
                responseType: config.target.responseType
            },
            
            // Generation options
            includeErrorHandling: options.includeErrorHandling,
            includeLogging: options.includeLogging,
            includeValidation: options.includeValidation,
            
            // Method parameters (extracted from source endpoint)
            parameters: this.extractParameters(config),
            sourceParameters: this.extractSourceParameters(config),
            
            // Field mappings
            mappings: this.prepareMappings(config.mappings),
            
            // Validations (if enabled)
            validations: options.includeValidation ? this.generateValidations(config) : [],
            
            // Custom transformation methods
            transformationMethods: this.generateTransformationMethods(config.mappings)
        };
    }

    /**
     * Extract method parameters from config
     */
    private extractParameters(config: OrchestrationConfig): any[] {
        // Parse path parameters from source endpoint
        // Example: /pet/{id} → parameter: id (int)
        const pathParams = config.source.path.match(/\{([^}]+)\}/g) || [];
        
        return pathParams.map(param => {
            const paramName = param.replace(/[{}]/g, '');
            return {
                name: paramName,
                type: 'int', // Default to int, should be determined from schema
                description: `${paramName} parameter`
            };
        });
    }

    /**
     * Extract source method parameters
     */
    private extractSourceParameters(config: OrchestrationConfig): any[] {
        const pathParams = config.source.path.match(/\{([^}]+)\}/g) || [];
        return pathParams.map(param => ({
            name: param.replace(/[{}]/g, '')
        }));
    }

    /**
     * Prepare mappings for template
     */
    private prepareMappings(mappings: FieldMapping[]): any[] {
        return mappings.map(mapping => ({
            sourceProperty: this.convertPathToProperty(mapping.source),
            targetProperty: this.convertPathToProperty(mapping.target),
            transformation: mapping.transformation
        }));
    }

    /**
     * Convert field path to C# property access
     */
    private convertPathToProperty(path: string): string {
        // Convert path like "pet.name" to "Name" or "pet.tags[0].name" to complex access
        const parts = path.split('.');
        return parts[parts.length - 1]
            .replace(/^\w/, c => c.toUpperCase()); // PascalCase
    }

    /**
     * Generate validations for required fields
     */
    private generateValidations(config: OrchestrationConfig): any[] {
        const validations: any[] = [];
        
        config.mappings.forEach(mapping => {
            const targetProperty = this.convertPathToProperty(mapping.target);
            
            // Add null check for required fields
            validations.push({
                condition: `target.${targetProperty} == null`,
                message: `${targetProperty} is required`
            });
        });
        
        return validations;
    }

    /**
     * Generate custom transformation methods
     */
    private generateTransformationMethods(mappings: FieldMapping[]): any[] {
        const methods: any[] = [];
        
        // Example: Generate a method for custom transformations
        const customTransformations = mappings.filter(
            m => m.transformation?.type === 'custom'
        );
        
        customTransformations.forEach((mapping, index) => {
            methods.push({
                methodName: `Transform${index}`,
                description: mapping.transformation?.description || 'Custom transformation',
                returnType: 'object',
                parameters: 'object value',
                body: mapping.transformation?.parameters?.expression || 'return value;'
            });
        });
        
        return methods;
    }

    /**
     * Get client class name from backend name
     */
    private getClientClassName(backendName: string): string {
        // Convert "Pet Store" to "PetStoreClient"
        return backendName
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join('') + 'Client';
    }

    /**
     * Get method name from operation ID
     */
    private getMethodName(operationId: string): string {
        // Convert "getPetById" to "GetPetByIdAsync"
        return operationId.charAt(0).toUpperCase() + operationId.slice(1) + 'Async';
    }
}
