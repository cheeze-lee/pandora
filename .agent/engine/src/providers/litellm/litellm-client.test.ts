import { describe, it, expect } from 'vitest';
import { LiteLLMProvider, buildModelString } from './litellm-client.js';

describe('buildModelString', () => {
  it('builds anthropic model string', () => {
    expect(buildModelString('anthropic', 'claude-sonnet-4-6')).toBe('anthropic/claude-sonnet-4-6');
  });

  it('builds vertex_ai model string', () => {
    expect(buildModelString('vertex_ai', 'gemini-3')).toBe('vertex_ai/gemini-3');
  });

  it('builds openai model string', () => {
    expect(buildModelString('openai', 'gpt-5.4')).toBe('openai/gpt-5.4');
  });
});
