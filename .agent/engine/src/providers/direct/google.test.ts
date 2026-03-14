import { describe, it, expect } from 'vitest';
import { GoogleProvider } from './google.js';

describe('GoogleProvider', () => {
  it('reports available with API key', () => {
    const provider = new GoogleProvider({ apiKey: 'test-key' });
    expect(provider.isAvailable()).toBe(true);
    expect(provider.name).toBe('gemini');
  });

  it('reports unavailable with no credentials', () => {
    const provider = new GoogleProvider({});
    expect(provider.isAvailable()).toBe(false);
  });
});
