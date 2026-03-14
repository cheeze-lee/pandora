import { describe, it, expect } from 'vitest';
import { parseConfig } from './config.js';

describe('parseConfig', () => {
  it('parses minimal valid config', () => {
    const yaml = `
driver: direct
providers:
  default: anthropic
  anthropic:
    default_model: claude-sonnet-4-6
stages:
  dev:
    provider: anthropic
    model: claude-sonnet-4-6
merge_strategy: squash
trusted_sources: []
`;
    const config = parseConfig(yaml);
    expect(config.driver).toBe('direct');
    expect(config.providers.default).toBe('anthropic');
    expect(config.stages.dev.provider).toBe('anthropic');
  });

  it('rejects config with unknown driver', () => {
    const yaml = `
driver: unknown
providers:
  default: anthropic
  anthropic:
    default_model: claude-sonnet-4-6
stages:
  dev:
    provider: anthropic
merge_strategy: squash
trusted_sources: []
`;
    expect(() => parseConfig(yaml)).toThrow();
  });

  it('parses multi-provider stage config', () => {
    const yaml = `
driver: direct
providers:
  default: anthropic
  anthropic:
    default_model: claude-sonnet-4-6
  openai:
    default_model: gpt-5.4
stages:
  review:
    providers:
      - provider: anthropic
        model: claude-opus-4-6
        primary: true
      - provider: openai
        model: gpt-5.4
merge_strategy: squash
trusted_sources: []
`;
    const config = parseConfig(yaml);
    const review = config.stages.review;
    expect(review.providers).toHaveLength(2);
    expect(review.providers![0].primary).toBe(true);
  });
});
