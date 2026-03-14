import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseConfig } from '../../config.js';
import { readFileSync } from 'node:fs';
import { resolveStage } from '../../index.js';
import { detectAvailableProviders, resolveProviderForStage } from '../../providers/provider-resolver.js';
import { loadPrompt } from '../../loader/prompt-loader.js';
import { filterSkillsByStage, type SkillEntry } from '../../loader/skill-loader.js';
import { McpLauncher } from '../../loader/mcp-launcher.js';
import { formatReport } from '../../reporter/formatters.js';
import type { DevReport, VerifyReport, ReviewReport, FailureReport } from '../../reporter/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FIXTURES = resolve(__dirname, 'fixtures');

describe('Engine integration: config → provider → loader → report', () => {
  let config: ReturnType<typeof parseConfig>;

  beforeEach(() => {
    const yaml = readFileSync(resolve(FIXTURES, 'config.yml'), 'utf-8');
    config = parseConfig(yaml);
  });

  it('parses fixture config correctly', () => {
    expect(config.driver).toBe('direct');
    expect(config.providers.default).toBe('anthropic');
    expect(config.stages.dev.provider).toBe('anthropic');
  });

  it('resolves all valid stages', () => {
    for (const stage of ['dev', 'verify', 'review', 'feedback', 'merge', 'deploy']) {
      expect(resolveStage(stage)).toBe(stage);
    }
  });

  it('resolves provider for dev stage', () => {
    const providers = resolveProviderForStage('dev', config, ['anthropic']);
    expect(providers).toHaveLength(1);
    expect(providers[0].name).toBe('anthropic');
    expect(providers[0].model).toBe('claude-sonnet-4-6');
    expect(providers[0].driver).toBe('direct');
  });

  it('loads prompt for dev stage from fixtures', () => {
    const prompt = loadPrompt(FIXTURES, 'dev');
    expect(prompt).toContain('dev agent');
  });

  it('filters skills by stage from fixture baseline', () => {
    const skills: SkillEntry[] = [
      { name: 'test-driven-development', source: 'superpowers', stages: ['dev'] },
      { name: 'harness-manager', source: 'built-in', stages: ['dev', 'verify'] },
    ];
    const devSkills = filterSkillsByStage(skills, 'dev');
    expect(devSkills).toHaveLength(2);
    const verifySkills = filterSkillsByStage(skills, 'verify');
    expect(verifySkills).toHaveLength(1);
    expect(verifySkills[0].name).toBe('harness-manager');
  });

  it('filters MCP servers by stage from fixture baseline', () => {
    const launcher = new McpLauncher([
      { name: 'context7', command: 'echo', args: ['mock'], stages: ['dev', 'verify', 'review'] },
    ]);
    expect(launcher.getServersForStage('dev')).toHaveLength(1);
    expect(launcher.getServersForStage('deploy')).toHaveLength(0);
  });
});

describe('Engine integration: report formatting round-trip', () => {
  it('dev report formats correctly', () => {
    const report: DevReport = {
      type: 'dev',
      tests: [
        { name: 'test_login', result: 'pass', duration_ms: 50 },
        { name: 'test_refresh', result: 'pass', duration_ms: 80 },
      ],
      coverageScope: 'auth module',
      limitations: 'No external IdP tested',
    };
    const md = formatReport(report);
    expect(md).toContain('## Dev Lightweight Harness');
    expect(md).toContain('test_login');
    expect(md).toContain('auth module');
  });

  it('verify report includes per-harness detail', () => {
    const report: VerifyReport = {
      type: 'verify',
      harnesses: [{
        name: 'auth',
        workflowFile: 'verify-harness-auth.yml',
        verificationStrategy: 'full',
        services: [{ name: 'postgres', image: 'postgres:16', rationale: 'Session storage' }],
        fixtureChoice: 'SQL seed',
        assumptions: ['Default password policy'],
        uncoveredAreas: ['OAuth flow'],
        result: 'pass',
        executionLogSummary: '8 tests passed',
      }],
      overallCoverage: '1/1 passed',
      integrationGapAnalysis: 'None detected',
    };
    const md = formatReport(report);
    expect(md).toContain('Service Configuration');
    expect(md).toContain('Session storage');
    expect(md).toContain('Uncovered Areas');
  });

  it('review report includes harness coverage + context staleness', () => {
    const report: ReviewReport = {
      type: 'review',
      businessLogicSummary: 'JWT auth with refresh rotation',
      riskPoints: ['Token expiry race condition'],
      confidenceLevel: 'medium',
      harnessExecutionStatus: [{ harness: 'auth', status: 'passed', coverage: 'login, refresh, logout' }],
      harnessQualityAssessment: 'Good coverage, missing concurrent refresh test',
      contextStalenessCheck: [
        { file: 'architecture.md', status: 'up-to-date' },
        { file: 'services.yml', status: 'needs-update' },
      ],
    };
    const md = formatReport(report);
    expect(md).toContain('Harness Coverage');
    expect(md).toContain('Harness Quality');
    expect(md).toContain('Context Staleness');
    expect(md).toContain('needs-update');
  });

  it('failure report includes human intervention flag', () => {
    const report: FailureReport = {
      type: 'failure',
      stage: 'verify',
      approachesTried: ['Fixed migration', 'Updated seed data'],
      failureCause: 'Schema drift between dev and test',
      nextSteps: 'Manual migration review required',
      humanInterventionRequired: true,
    };
    const md = formatReport(report);
    expect(md).toContain('Stage Failure');
    expect(md).toContain('Human Intervention Required');
    expect(md).toContain('Yes');
  });
});

describe('Engine integration: provider fallback chain', () => {
  it('falls back to any available when preferred is missing', () => {
    const config = parseConfig(readFileSync(resolve(FIXTURES, 'config.yml'), 'utf-8'));
    const providers = resolveProviderForStage('dev', config, ['openai']);
    expect(providers).toHaveLength(1);
    expect(providers[0].name).toBe('openai');
  });

  it('throws when zero providers available', () => {
    const config = parseConfig(readFileSync(resolve(FIXTURES, 'config.yml'), 'utf-8'));
    expect(() => resolveProviderForStage('dev', config, [])).toThrow();
  });
});
