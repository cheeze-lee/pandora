import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadPrompt, mergePromptLayers } from './prompt-loader.js';

describe('mergePromptLayers', () => {
  it('returns baseline when no override exists', () => {
    const layers: import('./prompt-loader.js').PromptLayer[] = [
      { source: 'baseline', content: '# Dev Agent\nYou are a dev agent.' },
    ];
    const result = mergePromptLayers(layers);
    expect(result).toContain('You are a dev agent.');
  });

  it('override replaces baseline entirely (same name)', () => {
    const layers: import('./prompt-loader.js').PromptLayer[] = [
      { source: 'baseline', content: '# Dev Agent\nBaseline content.' },
      { source: 'import', content: '# Dev Agent\nImport content.' },
      { source: 'override', content: '# Dev Agent\nOverride content.' },
    ];
    const result = mergePromptLayers(layers);
    expect(result).toBe('# Dev Agent\nOverride content.');
    expect(result).not.toContain('Baseline');
  });

  it('import layer replaces baseline', () => {
    const layers: import('./prompt-loader.js').PromptLayer[] = [
      { source: 'baseline', content: 'Baseline.' },
      { source: 'import', content: 'Imported.' },
    ];
    const result = mergePromptLayers(layers);
    expect(result).toBe('Imported.');
  });
});
