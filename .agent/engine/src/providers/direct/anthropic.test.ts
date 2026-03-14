import { describe, it, expect, vi } from 'vitest';
import { AnthropicProvider } from './anthropic.js';

describe('AnthropicProvider', () => {
  it('reports available when ANTHROPIC_API_KEY is set', () => {
    const provider = new AnthropicProvider('sk-test');
    expect(provider.isAvailable()).toBe(true);
    expect(provider.name).toBe('anthropic');
    expect(provider.driver).toBe('direct');
  });

  it('reports unavailable when no key', () => {
    const provider = new AnthropicProvider('');
    expect(provider.isAvailable()).toBe(false);
  });
});
