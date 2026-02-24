import { glob } from 'glob';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('RepositoryClient');

export interface FileInfo {
  path: string;
  relativePath: string;
  content: string;
  type: 'code' | 'documentation' | 'config';
}

export class RepositoryClient {
  private repoPath: string;

  constructor() {
    this.repoPath = config.repository.path;
    logger.info(`Repository path: ${this.repoPath}`);
  }

  /**
   * Read all documentation files
   */
  async readDocumentation(): Promise<FileInfo[]> {
    logger.info('Reading documentation files...');
    
    const pattern = join(this.repoPath, '**/*.md');
    const files = await glob(pattern, {
      ignore: config.repository.excludePatterns
    });

    logger.info(`Found ${files.length} documentation files`);

    const docs = await Promise.all(
      files.map(async (path) => ({
        path,
        relativePath: path.replace(this.repoPath, '').replace(/^[\\\/]/, ''),
        content: await readFile(path, 'utf-8'),
        type: 'documentation' as const
      }))
    );

    return docs;
  }

  /**
   * Read code files
   */
  async readCodeFiles(pattern: string = '**/*.cs'): Promise<FileInfo[]> {
    logger.info(`Reading code files: ${pattern}`);
    
    const fullPattern = join(this.repoPath, pattern);
    const files = await glob(fullPattern, {
      ignore: config.repository.excludePatterns
    });

    logger.info(`Found ${files.length} code files`);

    const code = await Promise.all(
      files.map(async (path) => ({
        path,
        relativePath: path.replace(this.repoPath, '').replace(/^[\\\/]/, ''),
        content: await readFile(path, 'utf-8'),
        type: 'code' as const
      }))
    );

    return code;
  }

  /**
   * Read specific file
   */
  async readFile(relativePath: string): Promise<string> {
    const fullPath = join(this.repoPath, relativePath);
    logger.info(`Reading file: ${relativePath}`);
    
    try {
      return await readFile(fullPath, 'utf-8');
    } catch (error: any) {
      logger.error(`Failed to read file: ${relativePath}`, error);
      throw new Error(`File not found: ${relativePath}`);
    }
  }

  /**
   * Search in files
   */
  async searchInFiles(
    query: string,
    fileTypes: string[] = ['*.cs', '*.md']
  ): Promise<Array<{ file: string; matches: string[] }>> {
    logger.info(`Searching for: "${query}" in ${fileTypes.join(', ')}`);
    
    const results: Array<{ file: string; matches: string[] }> = [];
    const queryLower = query.toLowerCase();

    for (const fileType of fileTypes) {
      const files = await glob(join(this.repoPath, '**', fileType), {
        ignore: config.repository.excludePatterns
      });

      for (const file of files) {
        const content = await readFile(file, 'utf-8');
        const lines = content.split('\n');
        const matches: string[] = [];

        lines.forEach((line, index) => {
          if (line.toLowerCase().includes(queryLower)) {
            matches.push(`Line ${index + 1}: ${line.trim()}`);
          }
        });

        if (matches.length > 0) {
          results.push({
            file: file.replace(this.repoPath, '').replace(/^[\\\/]/, ''),
            matches: matches.slice(0, 5) // Limit to 5 matches per file
          });
        }
      }
    }

    logger.info(`Found matches in ${results.length} files`);
    return results;
  }

  /**
   * Get project structure
   */
  async getProjectStructure(): Promise<{
    services: string[];
    functions: string[];
    docs: string[];
    configs: string[];
  }> {
    logger.info('Getting project structure...');
    
    const [services, functions, docs, configs] = await Promise.all([
      glob(join(this.repoPath, 'Services', '*.cs')),
      glob(join(this.repoPath, 'Functions', '*.cs')),
      glob(join(this.repoPath, '*.md')),
      glob(join(this.repoPath, '*.json'))
    ]);

    const structure = {
      services: services.map((p) =>
        p.replace(this.repoPath, '').replace(/^[\\\/]/, '')
      ),
      functions: functions.map((p) =>
        p.replace(this.repoPath, '').replace(/^[\\\/]/, '')
      ),
      docs: docs.map((p) =>
        p.replace(this.repoPath, '').replace(/^[\\\/]/, '')
      ),
      configs: configs.map((p) =>
        p.replace(this.repoPath, '').replace(/^[\\\/]/, '')
      )
    };

    logger.info(`Structure: ${structure.services.length} services, ${structure.functions.length} functions, ${structure.docs.length} docs`);
    return structure;
  }
}
