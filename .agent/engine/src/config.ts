import * as yaml from 'js-yaml';
import { z } from 'zod';

const ProviderConfigSchema = z.object({
  default_model: z.string(),
  backend: z.enum(['api_key', 'vertex_ai']).optional(),
});

const StageProviderEntrySchema = z.object({
  provider: z.string(),
  model: z.string().optional(),
  primary: z.boolean().optional(),
  driver: z.enum(['direct', 'litellm']).optional(),
});

const SingleStageSchema = z.object({
  provider: z.string().optional(),
  model: z.string().optional(),
  driver: z.enum(['direct', 'litellm']).optional(),
  providers: z.array(StageProviderEntrySchema).optional(),
});

const ConfigSchema = z.object({
  driver: z.enum(['direct', 'litellm']),
  providers: z.object({
    default: z.string(),
    fallback: z.string().optional(),
  }).catchall(z.union([z.string(), ProviderConfigSchema])),
  stages: z.record(SingleStageSchema),
  merge_strategy: z.enum(['squash', 'merge', 'rebase']).default('squash'),
  trusted_sources: z.array(z.string()).default([]),
});

export type PandoraConfig = z.infer<typeof ConfigSchema>;
export type StageConfig = z.infer<typeof SingleStageSchema>;

export function parseConfig(yamlContent: string): PandoraConfig {
  const raw = yaml.load(yamlContent);
  return ConfigSchema.parse(raw);
}
