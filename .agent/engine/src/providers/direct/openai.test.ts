import { describe, it, expect } from 'vitest';
import { OpenAIProvider } from './openai.js';

describe('OpenAIProvider', () => {
  it('reports available with key', () => {
    const provider = new OpenAIProvider('sk-test');
    expect(provider.isAvailable()).toBe(true);
  });

  it('accepts optional org-id', () => {
    const provider = new OpenAIProvider('sk-test', 'org-test');
    expect(provider.isAvailable()).toBe(true);
    expect(provider.name).toBe('openai');
  });
});
