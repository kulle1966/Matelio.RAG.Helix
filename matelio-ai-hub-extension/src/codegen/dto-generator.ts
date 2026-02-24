import * as path from 'path';
import { ParsedAPI, ParsedModel } from './schema-parser';
import { TemplateEngine } from './template-engine';

export interface GeneratedFile {
    path: string;
    content: string;
    category: 'model' | 'service' | 'test';
}

export class DTOGenerator {
    private templateEngine: TemplateEngine;

    constructor(templateEngine: TemplateEngine) {
        this.templateEngine = templateEngine;
    }

    /**
     * Generate all DTOs (models and enums) from parsed API
     */
    async generateAll(api: ParsedAPI, namespace: string, outputDir: string): Promise<GeneratedFile[]> {
        const files: GeneratedFile[] = [];

        for (const model of api.models) {
            const file = await this.generateModel(model, namespace, outputDir);
            files.push(file);
        }

        return files;
    }

    /**
     * Generate a single DTO or Enum
     */
    async generateModel(model: ParsedModel, namespace: string, outputDir: string): Promise<GeneratedFile> {
        const isEnum = model.enumValues && model.enumValues.length > 0;
        const template = isEnum ? 'csharp/enum.hbs' : 'csharp/dto.hbs';

        const content = await this.templateEngine.renderCSharp(template, {
            namespace,
            name: model.name,
            description: model.description,
            properties: model.properties,
            enumValues: model.enumValues,
            isRecord: false // Could be configurable
        });

        const fileName = `${model.name}.cs`;
        const filePath = path.join(outputDir, 'Models', fileName);

        return {
            path: filePath,
            content,
            category: 'model'
        };
    }
}
