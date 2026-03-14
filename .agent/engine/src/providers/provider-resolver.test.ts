import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { detectAvailableProviders, resolveProviderForStage } from './provider-resolver.js';
import type { PandoraConfig } from '../config.js';

describe('detectAvailableProviders', () => {
  const originalEnv = process.env;

  beforeEach(() => { process.env = { ...originalEnv }; });
  afterEach(() => { process.env = originalEnv; });

  it('detects anthropic when ANTHROPIC_API_KEY is set', () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test';
    const providers = detectAvailableProviders();
    expect(providers).toContain('anthropic');
  });

  it('detects openai with org-id', () => {
    process.env.OPENAI_API_KEY = 'sk-test';
    process.env.OPENAI_ORG_ID = 'org-test';
    const result = detectAvailableProviders();
    expect(result).toContain('openai');
  });

  it('detects gemini api key mode', () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const result = detectAvailableProviders();
    expect(result).toContain('gemini');
  });

  it('detects vertex ai mode', () => {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = '/path/to/creds.json';
    process.env.VERTEX_PROJECT = 'my-project';
    const result = detectAvailableProviders();
    expect(result).toContain('vertex_ai');
  });

  it('returns empty array when no keys set', () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.VERTEX_PROJECT;
    const result = detectAvailableProviders();
    expect(result).toHaveLength(0);
  });
});

const makeConfig = (overrides: Partial<PandoraConfig> = {}): PandoraConfig => ({
  driver: 'direct',
  providers: {
    default: 'anthropic',
    fallback: 'openai',
    anthropic: { default_model: 'claude-sonnet-4-6' },
    openai: { default_model: 'gpt-5.4' },
  },
  stages: {
    dev: { provider: 'anthropic', model: 'claude-sonnet-4-6' },
    review: {
      providers: [
        { provider: 'anthropic', model: 'claude-opus-4-6', primary: true },
        { provider: 'openai', model: 'gpt-5.4' },
      ],
    },
  },
  merge_strategy: 'squash',
  trusted_sources: [],
  ...overrides,
});

describe('resolveProviderForStage', () => {
  it('resolves single provider for stage', () => {
    const config = makeConfig();
    const result = resolveProviderForStage('dev', config, ['anthropic']);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('anthropic');
    expect(result[0].model).toBe('claude-sonnet-4-6');
    expect(result[0].primary).toBe(true);
  });

  it('resolves multi-provider stage filtering unavailable', () => {
    const config = makeConfig();
    const result = resolveProviderForStage('review', config, ['anthropic']);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('anthropic');
    expect(result[0].primary).toBe(true);
  });

  it('falls back when requested provider unavailable', () => {
    const config = makeConfig();
    const result = resolveProviderForStage('dev', config, ['openai']);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('openai');
  });

  it('throws when no provider available', () => {
    const config = makeConfig({ providers: { default: 'anthropic' } });
    expect(() => resolveProviderForStage('dev', config, [])).toThrow();
  });
});
