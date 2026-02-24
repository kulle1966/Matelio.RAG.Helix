#!/usr/bin/env node

/**
 * CLI Tool für direkten Zugriff auf MCP Server Funktionen
 * Nutzung: node cli.js <command> [args]
 */

import { RepositoryClient } from './dist/clients/repository.js';
import { AzureFunctionsClient } from './dist/clients/azure-functions.js';
import { config } from './dist/config.js';
import fs from 'fs';
import path from 'path';

const repoClient = new RepositoryClient(config.repository.path);
const azureClient = new AzureFunctionsClient(config.azureFunctions.baseUrl);

const commands = {
  'project-structure': async () => {
    const structure = await repoClient.getProjectStructure();
    console.log(JSON.stringify(structure, null, 2));
  },
  
  'list-docs': async () => {
    const docs = await repoClient.readDocumentation();
    console.log(JSON.stringify(docs, null, 2));
  },
  
  'read-file': async (filePath) => {
    if (!filePath) {
      console.error('Usage: node cli.js read-file <relative-path>');
      process.exit(1);
    }
    const content = await repoClient.readFile(filePath);
    console.log(content);
  },
  
  'search': async (query) => {
    if (!query) {
      console.error('Usage: node cli.js search <query>');
      process.exit(1);
    }
    const results = await repoClient.searchInFiles(query, ['*.cs', '*.md']);
    console.log(JSON.stringify(results, null, 2));
  },
  
  'list-services': async () => {
    const services = await repoClient.readCodeFiles('Services/*.cs');
    console.log(JSON.stringify(services.map(f => ({
      path: f.path,
      name: path.basename(f.path)
    })), null, 2));
  },
  
  'list-functions': async () => {
    const functions = await repoClient.readCodeFiles('Functions/*.cs');
    console.log(JSON.stringify(functions.map(f => ({
      path: f.path,
      name: path.basename(f.path)
    })), null, 2));
  },
  
  'help': () => {
    console.log(`
MCP Server CLI Tool

Commands:
  project-structure          Zeigt die Projekt-Struktur
  list-docs                  Listet alle Markdown-Dateien
  list-services              Listet alle Services
  list-functions             Listet alle Functions
  read-file <path>           Liest eine Datei (relative zum Repo)
  search <query>             Sucht im Code und Dokumentation
  help                       Zeigt diese Hilfe

Beispiele:
  node cli.js project-structure
  node cli.js read-file DOCUMENT_INTELLIGENCE_SETUP.md
  node cli.js search "fallback strategy"
  node cli.js list-services
`);
  }
};

const main = async () => {
  const [,, command, ...args] = process.argv;
  
  if (!command || command === 'help') {
    commands.help();
    return;
  }
  
  const cmd = commands[command];
  if (!cmd) {
    console.error(`Unknown command: ${command}`);
    commands.help();
    process.exit(1);
  }
  
  try {
    await cmd(...args);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

main();
