import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { SchemaParser, ParsedAPI } from './schema-parser';
import { ODataParser } from './odata-parser';
import { TemplateEngine } from './template-engine';
import { DTOGenerator, GeneratedFile } from './dto-generator';
import { ServiceGenerator } from './service-generator';
import { TestGenerator } from './test-generator';

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);
const exists = promisify(fs.exists);

export interface CodeGeneratorOptions {
    namespace: string;
    outputDir: string;
    serviceName?: string;
    generateTests?: boolean;
    overwriteExisting?: boolean;
}

export interface GenerationResult {
    files: GeneratedFile[];
    errors: string[];
    warnings: string[];
}

/**
 * Main Code Generator Orchestrator
 */
export class CodeGenerator {
    private schemaParser: SchemaParser;
    private templateEngine: TemplateEngine;
    private dtoGenerator: DTOGenerator;
    private serviceGenerator: ServiceGenerator;
    private testGenerator: TestGenerator;

    constructor() {
        this.schemaParser = new SchemaParser({} as any); // Will be initialized in generate methods
        const templateDir = path.join(__dirname, 'templates');
        this.templateEngine = new TemplateEngine(templateDir);
        this.dtoGenerator = new DTOGenerator(this.templateEngine);
        this.serviceGenerator = new ServiceGenerator(this.templateEngine);
        this.testGenerator = new TestGenerator(this.templateEngine);
    }

    /**
     * Generate complete client code from OpenAPI spec
     */
    async generateFromOpenAPI(
        openApiSpec: any,
        options: CodeGeneratorOptions
    ): Promise<GenerationResult> {
        const result: GenerationResult = {
            files: [],
            errors: [],
            warnings: []
        };

        try {
            // Parse OpenAPI spec
            this.schemaParser = new SchemaParser(openApiSpec);
            const parsedAPI = this.schemaParser.parse();

            // Generate DTOs
            const dtoFiles = await this.dtoGenerator.generateAll(
                parsedAPI,
                options.namespace,
                options.outputDir
            );
            result.files.push(...dtoFiles);

            // Generate Service Client
            const serviceFile = await this.serviceGenerator.generate(
                parsedAPI,
                options.namespace,
                options.outputDir,
                options.serviceName
            );
            result.files.push(serviceFile);

            // Generate Tests (if enabled)
            if (options.generateTests) {
                const testFile = await this.testGenerator.generate(
                    parsedAPI,
                    options.namespace,
                    options.outputDir,
                    options.serviceName
                );
                result.files.push(testFile);
            }

            // Write files to disk
            await this.writeFiles(result.files, options.overwriteExisting || false);

        } catch (error) {
            result.errors.push(`Code generation failed: ${error instanceof Error ? error.message : String(error)}`);
        }

        return result;
    }

    /**
     * Generate complete client code from OData $metadata
     */
    async generateFromOData(
        odataMetadata: any,
        options: CodeGeneratorOptions
    ): Promise<GenerationResult> {
        const result: GenerationResult = {
            files: [],
            errors: [],
            warnings: []
        };

        try {
            // Parse OData metadata
            const odataParser = new ODataParser(odataMetadata);
            const parsedAPI = odataParser.parse();

            // Generate DTOs
            const dtoFiles = await this.dtoGenerator.generateAll(
                parsedAPI,
                options.namespace,
                options.outputDir
            );
            result.files.push(...dtoFiles);

            // Add ODataResponse wrapper model
            result.files.push(this.generateODataResponseModel(options.namespace, options.outputDir));

            // Generate Service Client
            const serviceFile = await this.serviceGenerator.generate(
                parsedAPI,
                options.namespace,
                options.outputDir,
                options.serviceName
            );
            result.files.push(serviceFile);

            // Generate Tests (if enabled)
            if (options.generateTests) {
                const testFile = await this.testGenerator.generate(
                    parsedAPI,
                    options.namespace,
                    options.outputDir,
                    options.serviceName
                );
                result.files.push(testFile);
            }

            // Write files to disk
            await this.writeFiles(result.files, options.overwriteExisting || false);

        } catch (error) {
            result.errors.push(`OData code generation failed: ${error instanceof Error ? error.message : String(error)}`);
        }

        return result;
    }

    /**
     * Generate ODataResponse wrapper class
     */
    private generateODataResponseModel(namespace: string, outputDir: string): GeneratedFile {
        const content = `// <auto-generated>
// This file was generated by Matelio AI Hub
// Date: ${new Date().getFullYear()}
// </auto-generated>

using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace ${namespace}.Models
{
    /// <summary>
    /// OData collection response wrapper
    /// </summary>
    /// <typeparam name="T">Entity type</typeparam>
    public class ODataResponse<T>
    {
        [JsonPropertyName("@odata.context")]
        public string? Context { get; init; }

        [JsonPropertyName("@odata.count")]
        public int? Count { get; init; }

        [JsonPropertyName("value")]
        public List<T> Value { get; init; } = new();

        [JsonPropertyName("@odata.nextLink")]
        public string? NextLink { get; init; }
    }
}`;

        return {
            path: path.join(outputDir, 'Models', 'ODataResponse.cs'),
            content,
            category: 'model'
        };
    }

    /**
     * Generate only DTOs (no service or tests)
     */
    async generateDTOsOnly(
        openApiSpec: any,
        options: CodeGeneratorOptions
    ): Promise<GenerationResult> {
        const result: GenerationResult = {
            files: [],
            errors: [],
            warnings: []
        };

        try {
            this.schemaParser = new SchemaParser(openApiSpec);
            const parsedAPI = this.schemaParser.parse();
            const dtoFiles = await this.dtoGenerator.generateAll(
                parsedAPI,
                options.namespace,
                options.outputDir
            );
            result.files.push(...dtoFiles);

            await this.writeFiles(result.files, options.overwriteExisting || false);
        } catch (error) {
            result.errors.push(`DTO generation failed: ${error instanceof Error ? error.message : String(error)}`);
        }

        return result;
    }

    /**
     * Preview generated code without writing to disk
     */
    async previewGeneration(
        openApiSpec: any,
        options: CodeGeneratorOptions
    ): Promise<GenerationResult> {
        const result: GenerationResult = {
            files: [],
            errors: [],
            warnings: []
        };

        try {
            this.schemaParser = new SchemaParser(openApiSpec);
            const parsedAPI = this.schemaParser.parse();

            const dtoFiles = await this.dtoGenerator.generateAll(
                parsedAPI,
                options.namespace,
                options.outputDir
            );
            result.files.push(...dtoFiles);

            const serviceFile = await this.serviceGenerator.generate(
                parsedAPI,
                options.namespace,
                options.outputDir,
                options.serviceName
            );
            result.files.push(serviceFile);

            if (options.generateTests) {
                const testFile = await this.testGenerator.generate(
                    parsedAPI,
                    options.namespace,
                    options.outputDir,
                    options.serviceName
                );
                result.files.push(testFile);
            }

            // Check for conflicts
            for (const file of result.files) {
                if (await this.fileExists(file.path)) {
                    result.warnings.push(`File already exists: ${file.path}`);
                }
            }

        } catch (error) {
            result.errors.push(`Preview failed: ${error instanceof Error ? error.message : String(error)}`);
        }

        return result;
    }

    /**
     * Write files to disk
     */
    private async writeFiles(files: GeneratedFile[], overwrite: boolean): Promise<void> {
        for (const file of files) {
            const dir = path.dirname(file.path);

            // Create directory if it doesn't exist
            if (!await this.fileExists(dir)) {
                await mkdir(dir, { recursive: true });
            }

            // Check if file exists
            if (await this.fileExists(file.path) && !overwrite) {
                throw new Error(`File already exists: ${file.path}. Use overwrite option to replace.`);
            }

            // Write file
            await writeFile(file.path, file.content, 'utf8');
        }
    }

    /**
     * Check if file exists
     */
    private async fileExists(filePath: string): Promise<boolean> {
        try {
            await fs.promises.access(filePath);
            return true;
        } catch {
            return false;
        }
    }
}
