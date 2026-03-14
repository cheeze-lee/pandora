import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as yaml from 'js-yaml';

export interface ImportEntry {
  name: string;
  source: string;
  commit: string;
  sha256: string;
  path: string;
}

interface ParsedSource {
  host: 'github';
  owner: string;
  repo: string;
}

export function parseImportSource(source: string): ParsedSource {
  const match = source.match(/^github:([^/]+)\/([^/]+)$/);
  if (!match) throw new Error(`Invalid source format: ${source}. Expected "github:owner/repo"`);
  return { host: 'github', owner: match[1], repo: match[2] };
}

export function validateTrustedSource(source: string, trustedSources: string[]): boolean {
  if (trustedSources.length === 0) return false;
  return trustedSources.some((pattern) => {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return regex.test(source);
  });
}

export function verifyChecksum(content: string, expectedSha256: string): void {
  const actual = createHash('sha256').update(content).digest('hex');
  if (actual !== expectedSha256) {
    throw new Error(`Checksum mismatch: expected ${expectedSha256}, got ${actual}`);
  }
}

export async function resolveImports(
  agentDir: string,
  trustedSources: string[],
  githubToken?: string,
): Promise<Map<string, string>> {
  const importsPath = resolve(agentDir, 'imports.yml');
  if (!existsSync(importsPath)) return new Map();

  const raw = yaml.load(readFileSync(importsPath, 'utf-8')) as { imports: ImportEntry[] };
  if (!raw?.imports?.length) return new Map();

  const results = new Map<string, string>();
  const cacheDir = resolve(agentDir, '.cache', 'imports');
  mkdirSync(cacheDir, { recursive: true });

  for (const entry of raw.imports) {
    if (!validateTrustedSource(entry.source, trustedSources)) {
      throw new Error(`Untrusted source: ${entry.source}. Add to trusted_sources in config.yml`);
    }

    const cacheKey = `${entry.name}-${entry.commit}`;
    const cachePath = resolve(cacheDir, cacheKey);
    if (existsSync(cachePath)) {
      results.set(entry.name, readFileSync(cachePath, 'utf-8'));
      continue;
    }

    const parsed = parseImportSource(entry.source);
    const url = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${entry.path}?ref=${entry.commit}`;
    const headers: Record<string, string> = { Accept: 'application/vnd.github.raw+json' };
    if (githubToken) headers.Authorization = `token ${githubToken}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new Error(`Failed to fetch import ${entry.name}: ${response.status} ${response.statusText}`);
    }
    const content = await response.text();

    verifyChecksum(content, entry.sha256);

    writeFileSync(cachePath, content, 'utf-8');
    results.set(entry.name, content);
  }

  return results;
}
