import { describe, it, expect } from 'vitest';
import { runMultiProvider } from './multi-runner.js';
import type { AgentProvider, AgentRequest, AgentResponse } from './interface.js';

const mockProvider = (name: string, content: string): AgentProvider => ({
  name,
  driver: 'direct',
  isAvailable: () => true,
  complete: async () => ({
    content,
    usage: { inputTokens: 10, outputTokens: 20 },
  }),
});

describe('runMultiProvider', () => {
  it('runs single provider and returns result', async () => {
    const providers = [mockProvider('anthropic', 'result-a')];
    const request: AgentRequest = {
      model: 'test',
      systemPrompt: 'test',
      messages: [{ role: 'user', content: 'test' }],
      maxTokens: 100,
    };

    const results = await runMultiProvider(providers, request);
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('result-a');
  });

  it('runs multiple providers in parallel', async () => {
    const providers = [
      mockProvider('anthropic', 'result-a'),
      mockProvider('openai', 'result-b'),
    ];
    const request: AgentRequest = {
      model: 'test',
      systemPrompt: 'test',
      messages: [{ role: 'user', content: 'test' }],
      maxTokens: 100,
    };

    const results = await runMultiProvider(providers, request);
    expect(results).toHaveLength(2);
  });
});
