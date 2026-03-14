import type { PandoraConfig, StageConfig } from '../config.js';

export type ProviderName = 'anthropic' | 'openai' | 'gemini' | 'vertex_ai';

export interface ResolvedProvider {
  name: ProviderName;
  model: string;
  driver: 'direct' | 'litellm';
  primary: boolean;
  orgId?: string;
  vertexProject?: string;
  vertexLocation?: string;
}

export function detectAvailableProviders(): ProviderName[] {
  const available: ProviderName[] = [];

  if (process.env.ANTHROPIC_API_KEY) available.push('anthropic');
  if (process.env.OPENAI_API_KEY) available.push('openai');
  if (process.env.GEMINI_API_KEY) available.push('gemini');
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS && process.env.VERTEX_PROJECT) {
    available.push('vertex_ai');
  }

  return available;
}

export function resolveProviderForStage(
  stage: string,
  config: PandoraConfig,
  available: ProviderName[],
): ResolvedProvider[] {
  const stageConfig = config.stages[stage];
  if (!stageConfig) {
    throw new Error(`Stage "${stage}" not found in config`);
  }

  // Multi-provider mode
  if (stageConfig.providers && stageConfig.providers.length > 0) {
    return stageConfig.providers
      .filter((p) => available.includes(p.provider as ProviderName))
      .map((p, i) => ({
        name: p.provider as ProviderName,
        model: p.model || getDefaultModel(p.provider, config),
        driver: p.driver || stageConfig.driver || config.driver,
        primary: p.primary ?? i === 0,
        orgId: process.env.OPENAI_ORG_ID,
        vertexProject: process.env.VERTEX_PROJECT,
        vertexLocation: process.env.VERTEX_LOCATION || 'us-central1',
      }));
  }

  // Single provider mode
  const providerName = resolveProviderName(stageConfig.provider, config, available);
  if (!providerName) {
    throw new Error(`No available provider for stage "${stage}"`);
  }

  return [{
    name: providerName,
    model: stageConfig.model || getDefaultModel(providerName, config),
    driver: stageConfig.driver || config.driver,
    primary: true,
    orgId: process.env.OPENAI_ORG_ID,
    vertexProject: process.env.VERTEX_PROJECT,
    vertexLocation: process.env.VERTEX_LOCATION || 'us-central1',
  }];
}

function resolveProviderName(
  requested: string | undefined,
  config: PandoraConfig,
  available: ProviderName[],
): ProviderName | null {
  const name = requested === 'default'
    ? config.providers.default
    : requested || config.providers.default;

  if (available.includes(name as ProviderName)) return name as ProviderName;

  const fallback = config.providers.fallback;
  if (fallback && available.includes(fallback as ProviderName)) return fallback as ProviderName;

  if (available.length > 0) return available[0];

  return null;
}

function getDefaultModel(providerName: string, config: PandoraConfig): string {
  const providerConfig = (config.providers as Record<string, unknown>)[providerName];
  if (providerConfig && typeof providerConfig === 'object' && 'default_model' in providerConfig) {
    return (providerConfig as { default_model: string }).default_model;
  }
  const defaults: Record<string, string> = {
    anthropic: 'claude-sonnet-4-6',
    openai: 'gpt-5.4',
    gemini: 'gemini-3',
    vertex_ai: 'gemini-3',
  };
  return defaults[providerName] || 'unknown';
}
