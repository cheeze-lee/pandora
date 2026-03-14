import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseConfig } from './config.js';

export const VALID_STAGES = ['dev', 'verify', 'review', 'feedback', 'merge', 'deploy'] as const;
export type Stage = typeof VALID_STAGES[number];

export function resolveStage(input: string): Stage {
  if (!VALID_STAGES.includes(input as Stage)) {
    throw new Error(`Unknown stage: ${input}. Valid: ${VALID_STAGES.join(', ')}`);
  }
  return input as Stage;
}

async function main() {
  const [stage, ...rest] = process.argv.slice(2);
  if (!stage) {
    console.error('Usage: pandora-engine <stage> [--pr=N] [--issue=N]');
    process.exit(1);
  }

  const resolvedStage = resolveStage(stage);

  // Parse flags
  const flags: Record<string, string> = {};
  for (const arg of rest) {
    const match = arg.match(/^--(\w+)=(.+)$/);
    if (match) flags[match[1]] = match[2];
  }

  // Load config
  const configPath = resolve(process.cwd(), '.agent/config.yml');
  const configYaml = readFileSync(configPath, 'utf-8');
  const config = parseConfig(configYaml);

  console.log(JSON.stringify({
    event: 'engine_start',
    stage: resolvedStage,
    flags,
    driver: config.driver,
    default_provider: config.providers.default,
  }));

  // TODO: Wire up provider-resolver, loaders, and stage execution
  console.log(JSON.stringify({ event: 'engine_complete', stage: resolvedStage }));
}

// Only run main when executed directly
const isMainModule = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isMainModule) {
  main().catch((err) => {
    console.error(JSON.stringify({ event: 'engine_error', error: String(err) }));
    process.exit(1);
  });
}
