import Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '../utils/logger';
import prettier from 'prettier';

const logger = new Logger('TemplateEngine');

/**
 * Template Engine für Code-Generation
 */
export class TemplateEngine {
    private handlebars: typeof Handlebars;
    private templateDir: string;

    constructor(templateDir: string) {
        this.templateDir = templateDir;
        this.handlebars = Handlebars.create();
        this.registerHelpers();
    }

    /**
     * Register custom Handlebars helpers
     */
    private registerHelpers() {
        // String helpers
        this.handlebars.registerHelper('pascalCase', (str: string) => {
            return str.charAt(0).toUpperCase() + str.slice(1);
        });

        this.handlebars.registerHelper('camelCase', (str: string) => {
            return str.charAt(0).toLowerCase() + str.slice(1);
        });

        this.handlebars.registerHelper('upperCase', (str: string) => {
            return str.toUpperCase();
        });

        this.handlebars.registerHelper('lowerCase', (str: string) => {
            return str.toLowerCase();
        });

        // Type helpers
        this.handlebars.registerHelper('nullable', (type: string, nullable: boolean) => {
            if (nullable && this.isValueType(type)) {
                return `${type}?`;
            }
            return type;
        });

        this.handlebars.registerHelper('defaultValue', (type: string) => {
            const defaults: Record<string, string> = {
                'string': '""',
                'int': '0',
                'long': '0L',
                'float': '0f',
                'double': '0.0',
                'bool': 'false',
                'DateTime': 'DateTime.MinValue',
                'Guid': 'Guid.Empty'
            };
            return defaults[type] || 'default';
        });

        // Validation helpers
        this.handlebars.registerHelper('hasValidation', (validation: any) => {
            return validation && (
                validation.required ||
                validation.minLength ||
                validation.maxLength ||
                validation.minimum ||
                validation.maximum ||
                validation.pattern
            );
        });

        this.handlebars.registerHelper('validationAttributes', (validation: any) => {
            const attrs: string[] = [];
            
            if (validation?.required) {
                attrs.push('[Required]');
            }
            if (validation?.minLength !== undefined || validation?.maxLength !== undefined) {
                const min = validation.minLength || 0;
                const max = validation.maxLength ? `, ${validation.maxLength}` : '';
                attrs.push(`[StringLength(${min}${max})]`);
            }
            if (validation?.minimum !== undefined || validation?.maximum !== undefined) {
                const min = validation.minimum ?? 'int.MinValue';
                const max = validation.maximum ?? 'int.MaxValue';
                attrs.push(`[Range(${min}, ${max})]`);
            }
            if (validation?.pattern) {
                attrs.push(`[RegularExpression(@"${validation.pattern}")]`);
            }
            
            return attrs.join('\n    ');
        });

        // HTTP helpers
        this.handlebars.registerHelper('httpMethod', (method: string) => {
            const map: Record<string, string> = {
                'GET': 'HttpMethod.Get',
                'POST': 'HttpMethod.Post',
                'PUT': 'HttpMethod.Put',
                'DELETE': 'HttpMethod.Delete',
                'PATCH': 'HttpMethod.Patch'
            };
            return map[method] || 'HttpMethod.Get';
        });

        this.handlebars.registerHelper('routeTemplate', (path: string) => {
            // Convert {param} to {param}
            return path;
        });

        this.handlebars.registerHelper('pathParams', (parameters: any[]) => {
            return parameters?.filter(p => p.location === 'path') || [];
        });

        this.handlebars.registerHelper('queryParams', (parameters: any[]) => {
            return parameters?.filter(p => p.location === 'query') || [];
        });

        // Logic helpers
        this.handlebars.registerHelper('eq', (a: any, b: any) => a === b);
        this.handlebars.registerHelper('ne', (a: any, b: any) => a !== b);
        this.handlebars.registerHelper('gt', (a: any, b: any) => a > b);
        this.handlebars.registerHelper('lt', (a: any, b: any) => a < b);
        this.handlebars.registerHelper('and', (...args: any[]) => {
            return args.slice(0, -1).every(Boolean);
        });
        this.handlebars.registerHelper('or', (...args: any[]) => {
            return args.slice(0, -1).some(Boolean);
        });

        // Array helpers
        this.handlebars.registerHelper('join', (arr: any[], separator: string) => {
            return arr?.join(separator) || '';
        });

        this.handlebars.registerHelper('first', (arr: any[]) => {
            return arr?.[0];
        });

        this.handlebars.registerHelper('last', (arr: any[]) => {
            return arr?.[arr.length - 1];
        });

        this.handlebars.registerHelper('filter', (arr: any[], key: string, value: any) => {
            return arr?.filter(item => item[key] === value) || [];
        });

        // Date helper
        this.handlebars.registerHelper('currentYear', () => {
            return new Date().getFullYear();
        });

        // Documentation helpers
        this.handlebars.registerHelper('xmlDoc', (text: string, indent: number = 0) => {
            if (!text) {return '';}
            const spaces = ' '.repeat(indent);
            return `${spaces}/// <summary>\n${spaces}/// ${text}\n${spaces}/// </summary>`;
        });

        this.handlebars.registerHelper('xmlParam', (name: string, description: string, indent: number = 0) => {
            if (!description) {return '';}
            const spaces = ' '.repeat(indent);
            return `${spaces}/// <param name="${name}">${description}</param>`;
        });
    }

    /**
     * Check if type is value type (needs ? for nullable)
     */
    private isValueType(type: string): boolean {
        const valueTypes = ['int', 'long', 'float', 'double', 'bool', 'DateTime', 'Guid', 'decimal'];
        return valueTypes.includes(type);
    }

    /**
     * Load and compile template
     */
    public async loadTemplate(templateName: string): Promise<HandlebarsTemplateDelegate> {
        const templatePath = path.join(this.templateDir, `${templateName}.hbs`);
        
        if (!fs.existsSync(templatePath)) {
            throw new Error(`Template not found: ${templatePath}`);
        }

        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        return this.handlebars.compile(templateContent);
    }

    /**
     * Load partial template
     */
    public async loadPartial(partialName: string, partialPath: string) {
        const fullPath = path.join(this.templateDir, partialPath);
        
        if (!fs.existsSync(fullPath)) {
            throw new Error(`Partial not found: ${fullPath}`);
        }

        const content = fs.readFileSync(fullPath, 'utf-8');
        this.handlebars.registerPartial(partialName, content);
    }

    /**
     * Render template with data
     */
    public async render(templateName: string, data: any): Promise<string> {
        logger.info(`Rendering template: ${templateName}`);
        
        const template = await this.loadTemplate(templateName);
        const rendered = template(data);
        
        return rendered;
    }

    /**
     * Render and format C# code
     */
    public async renderCSharp(templateName: string, data: any): Promise<string> {
        const rendered = await this.render(templateName, data);
        
        // Format with prettier
        try {
            const formatted = await prettier.format(rendered, {
                parser: 'babel',
                semi: true,
                singleQuote: false,
                tabWidth: 4,
                useTabs: false
            });
            return formatted;
        } catch (error) {
            logger.warn(`Failed to format code: ${error}`);
            return rendered;
        }
    }

    /**
     * Render multiple templates
     */
    public async renderBatch(templates: Array<{ name: string; data: any }>): Promise<Record<string, string>> {
        const results: Record<string, string> = {};
        
        for (const { name, data } of templates) {
            results[name] = await this.render(name, data);
        }
        
        return results;
    }
}
