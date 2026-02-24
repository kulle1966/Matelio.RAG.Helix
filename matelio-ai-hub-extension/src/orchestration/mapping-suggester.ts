import { distance } from 'fastest-levenshtein';
import { SchemaField, MappingSuggestion, FieldTransformation } from './types';

/**
 * Service for suggesting field mappings between API schemas
 * Uses multiple strategies: exact match, fuzzy match, semantic similarity, type compatibility
 */
export class MappingSuggester {
    /**
     * Generate mapping suggestions between source and target schemas
     * @param sourceFields Source API fields
     * @param targetFields Target API fields
     * @returns Sorted array of mapping suggestions (highest confidence first)
     */
    public async suggestMappings(
        sourceFields: SchemaField[],
        targetFields: SchemaField[]
    ): Promise<MappingSuggestion[]> {
        const suggestions: MappingSuggestion[] = [];

        // Flatten nested fields for easier matching
        const flatSourceFields = this.flattenFields(sourceFields);
        const flatTargetFields = this.flattenFields(targetFields);

        for (const sourceField of flatSourceFields) {
            for (const targetField of flatTargetFields) {
                const score = this.calculateMatchScore(sourceField, targetField);

                if (score > 0.5) { // Only suggest matches with >50% confidence
                    suggestions.push({
                        source: sourceField.path,
                        target: targetField.path,
                        confidence: score,
                        reason: this.getMatchReason(sourceField, targetField, score),
                        transformation: this.suggestTransformation(sourceField, targetField)
                    });
                }
            }
        }

        // Sort by confidence (highest first) and limit to top matches
        return suggestions
            .sort((a, b) => b.confidence - a.confidence)
            .filter((suggestion, index, arr) => {
                // Remove duplicate targets (keep only best match per target field)
                return arr.findIndex(s => s.target === suggestion.target) === index;
            });
    }

    /**
     * Calculate match score between two fields (0-1)
     */
    private calculateMatchScore(source: SchemaField, target: SchemaField): number {
        let score = 0;

        // 1. Exact name match (50 points)
        if (source.name.toLowerCase() === target.name.toLowerCase()) {
            score += 0.5;
        }

        // 2. Name similarity (30 points)
        const nameSimilarity = this.calculateStringSimilarity(
            this.normalizeFieldName(source.name),
            this.normalizeFieldName(target.name)
        );
        score += nameSimilarity * 0.3;

        // 3. Type compatibility (20 points)
        if (this.areTypesCompatible(source.type, target.type)) {
            score += 0.2;
        }

        // If exact name + type match, give 100%
        if (source.name.toLowerCase() === target.name.toLowerCase() && 
            this.areTypesCompatible(source.type, target.type)) {
            return 1.0;
        }

        return Math.min(score, 1.0); // Cap at 100%
    }

    /**
     * Calculate string similarity using Levenshtein distance
     */
    private calculateStringSimilarity(str1: string, str2: string): number {
        if (!str1 || !str2) return 0;
        
        const maxLen = Math.max(str1.length, str2.length);
        if (maxLen === 0) return 1.0;
        
        const dist = distance(str1, str2);
        return 1 - (dist / maxLen);
    }

    /**
     * Normalize field name for comparison (remove underscores, camelCase → lowercase)
     */
    private normalizeFieldName(name: string): string {
        return name
            .replace(/[_-]/g, '')
            .replace(/([a-z])([A-Z])/g, '$1$2')
            .toLowerCase();
    }

    /**
     * Check if two types are compatible (with or without conversion)
     */
    private areTypesCompatible(sourceType: string, targetType: string): boolean {
        const source = this.normalizeType(sourceType);
        const target = this.normalizeType(targetType);

        // Exact match
        if (source === target) return true;

        // Compatible conversions
        const compatiblePairs: [string, string][] = [
            ['string', 'integer'],
            ['string', 'number'],
            ['string', 'boolean'],
            ['integer', 'string'],
            ['number', 'string'],
            ['boolean', 'string'],
            ['integer', 'number'],
            ['number', 'integer'],
            ['date', 'string'],
            ['datetime', 'string'],
            ['string', 'date'],
            ['string', 'datetime']
        ];

        return compatiblePairs.some(
            ([s, t]) => (source === s && target === t) || (source === t && target === s)
        );
    }

    /**
     * Normalize type names for comparison
     */
    private normalizeType(type: string): string {
        const typeMap: Record<string, string> = {
            'int': 'integer',
            'int32': 'integer',
            'int64': 'integer',
            'long': 'integer',
            'float': 'number',
            'double': 'number',
            'decimal': 'number',
            'bool': 'boolean',
            'datetime': 'date',
            'timestamp': 'date'
        };

        return typeMap[type.toLowerCase()] || type.toLowerCase();
    }

    /**
     * Calculate semantic similarity based on common naming patterns
     */
    private calculateSemanticSimilarity(source: SchemaField, target: SchemaField): number {
        const patterns = [
            { words: ['id', 'identifier', 'key', 'code'], score: 0.9 },
            { words: ['name', 'title', 'label', 'description'], score: 0.8 },
            { words: ['date', 'time', 'timestamp', 'created', 'updated'], score: 0.8 },
            { words: ['price', 'cost', 'amount', 'value', 'total'], score: 0.7 },
            { words: ['status', 'state', 'condition'], score: 0.7 },
            { words: ['email', 'mail', 'address'], score: 0.9 },
            { words: ['phone', 'tel', 'mobile', 'fax'], score: 0.8 },
            { words: ['url', 'link', 'uri', 'href'], score: 0.9 },
            { words: ['category', 'type', 'kind', 'class'], score: 0.7 },
            { words: ['count', 'quantity', 'number', 'qty'], score: 0.7 }
        ];

        const sourceLower = source.name.toLowerCase();
        const targetLower = target.name.toLowerCase();

        for (const pattern of patterns) {
            const sourceMatches = pattern.words.some(w => sourceLower.includes(w));
            const targetMatches = pattern.words.some(w => targetLower.includes(w));
            
            if (sourceMatches && targetMatches) {
                return pattern.score;
            }
        }

        return 0;
    }

    /**
     * Generate human-readable reason for the match
     */
    private getMatchReason(source: SchemaField, target: SchemaField, score: number): string {
        if (score >= 0.9) {
            return `Exact or near-exact match`;
        } else if (score >= 0.7) {
            return `Strong similarity in name and type`;
        } else if (score >= 0.5) {
            return `Possible match based on name or semantic similarity`;
        } else {
            return `Low confidence match`;
        }
    }

    /**
     * Suggest appropriate transformation if types don't match exactly
     */
    private suggestTransformation(source: SchemaField, target: SchemaField): FieldTransformation | undefined {
        const sourceType = this.normalizeType(source.type);
        const targetType = this.normalizeType(target.type);

        // No transformation needed if types match
        if (sourceType === targetType) {
            return undefined;
        }

        // String conversions
        if (targetType === 'string' && sourceType !== 'string') {
            return {
                type: 'toString',
                description: `Convert ${sourceType} to string`
            };
        }

        // Numeric conversions
        if (targetType === 'integer' && sourceType === 'string') {
            return {
                type: 'toInt',
                description: 'Parse string to integer'
            };
        }

        if (targetType === 'number' && sourceType === 'string') {
            return {
                type: 'toDecimal',
                description: 'Parse string to decimal'
            };
        }

        // Date conversions
        if (targetType === 'date' && sourceType === 'string') {
            return {
                type: 'toDateTime',
                description: 'Parse string to DateTime'
            };
        }

        if (targetType === 'string' && sourceType === 'date') {
            return {
                type: 'formatDate',
                parameters: { format: 'yyyy-MM-dd' },
                description: 'Format date as string'
            };
        }

        return undefined;
    }

    /**
     * Flatten nested field structure into flat array with full paths
     */
    private flattenFields(fields: SchemaField[], parentPath: string = ''): SchemaField[] {
        const result: SchemaField[] = [];

        for (const field of fields) {
            const fullPath = parentPath ? `${parentPath}.${field.name}` : field.name;
            
            result.push({
                ...field,
                path: fullPath
            });

            // Recursively flatten children
            if (field.children && field.children.length > 0) {
                result.push(...this.flattenFields(field.children, fullPath));
            }
        }

        return result;
    }
}
