import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

export interface PromptLayer {
  source: 'baseline' | 'import' | 'override';
  content: string;
}

/**
 * Merge prompt layers: baseline -> import -> override.
 * Later layers fully replace earlier layers (no partial merge).
 */
export function mergePromptLayers(layers: PromptLayer[]): string {
  if (layers.length === 0) return '';
  return layers[layers.length - 1].content;
}

/**
 * Load prompt for a given stage from layered sources.
 * Layer order: baseline -> imports -> project override
 */
export function loadPrompt(
  agentDir: string,
  stage: string,
  importedPrompts?: Map<string, string>,
): string {
  const layers: PromptLayer[] = [];

  // 1. Baseline prompt (bundled with template)
  const baselinePath = resolve(agentDir, 'prompts', `${stage}.md`);
  if (existsSync(baselinePath)) {
    layers.push({ source: 'baseline', content: readFileSync(baselinePath, 'utf-8') });
  }

  // 2. Imported prompt (from external sources)
  const importedContent = importedPrompts?.get(stage);
  if (importedContent) {
    layers.push({ source: 'import', content: importedContent });
  }

  // 3. Project override
  const overridePath = resolve(agentDir, 'prompts', 'overrides', `${stage}.md`);
  if (existsSync(overridePath)) {
    layers.push({ source: 'override', content: readFileSync(overridePath, 'utf-8') });
  }

  return mergePromptLayers(layers);
}
