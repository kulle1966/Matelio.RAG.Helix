import * as path from 'path';
import { ParsedAPI } from './schema-parser';
import { TemplateEngine } from './template-engine';
import { GeneratedFile } from './dto-generator';

export class ServiceGenerator {
    private templateEngine: TemplateEngine;

    constructor(templateEngine: TemplateEngine) {
        this.templateEngine = templateEngine;
    }

    /**
     * Generate service client from parsed API
     */
    async generate(api: ParsedAPI, namespace: string, outputDir: string, className?: string): Promise<GeneratedFile> {
        const serviceName = className || `${this.sanitizeServiceName(api.name)}Client`;

        const content = await this.templateEngine.renderCSharp('csharp/service.hbs', {
            namespace,
            className: serviceName,
            apiName: api.name,
            apiVersion: api.version,
            apiDescription: api.description,
            baseUrl: api.baseUrl || '',
            endpoints: api.endpoints.map(endpoint => ({
                ...endpoint,
                // Add computed properties for template
                responses: endpoint.responses.map(r => {
                    const code = parseInt(r.statusCode, 10);
                    return {
                        ...r,
                        isSuccess: !isNaN(code) && code >= 200 && code < 300
                    };
                })
            }))
        });

        const fileName = `${serviceName}.cs`;
        const filePath = path.join(outputDir, 'Services', fileName);

        return {
            path: filePath,
            content,
            category: 'service'
        };
    }

    private sanitizeServiceName(name: string): string {
        // Remove special characters and convert to PascalCase
        return name
            .replace(/[^a-zA-Z0-9]/g, ' ')
            .split(' ')
            .filter(Boolean)
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join('');
    }
}
