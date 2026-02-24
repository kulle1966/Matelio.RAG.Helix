import * as path from 'path';
import { ParsedAPI } from './schema-parser';
import { TemplateEngine } from './template-engine';
import { GeneratedFile } from './dto-generator';

export class TestGenerator {
    private templateEngine: TemplateEngine;

    constructor(templateEngine: TemplateEngine) {
        this.templateEngine = templateEngine;
    }

    /**
     * Generate test file for service client
     */
    async generate(api: ParsedAPI, namespace: string, outputDir: string, className?: string): Promise<GeneratedFile> {
        const serviceName = className || `${this.sanitizeServiceName(api.name)}Client`;
        const testClassName = `${serviceName}Tests`;

        const content = await this.templateEngine.renderCSharp('csharp/test.hbs', {
            namespace,
            className: serviceName,
            baseUrl: api.baseUrl || 'https://api.example.com',
            endpoints: api.endpoints.map(endpoint => ({
                ...endpoint,
                responses: endpoint.responses.map(r => {
                    const code = parseInt(r.statusCode, 10);
                    return {
                        ...r,
                        isSuccess: !isNaN(code) && code >= 200 && code < 300
                    };
                })
            }))
        });

        const fileName = `${testClassName}.cs`;
        const filePath = path.join(outputDir, 'Tests', fileName);

        return {
            path: filePath,
            content,
            category: 'test'
        };
    }

    private sanitizeServiceName(name: string): string {
        return name
            .replace(/[^a-zA-Z0-9]/g, ' ')
            .split(' ')
            .filter(Boolean)
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join('');
    }
}
