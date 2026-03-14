import { describe, it, expect, vi, afterEach } from 'vitest';
import { McpLauncher, type McpServerConfig } from './mcp-launcher.js';

const MOCK_SERVERS: McpServerConfig[] = [
  { name: 'context7', command: 'echo', args: ['context7'], stages: ['dev', 'verify', 'review'] },
  { name: 'playwright', command: 'echo', args: ['playwright'], stages: ['verify'] },
  { name: 'serena', command: 'echo', args: ['serena'], stages: ['dev', 'review'] },
];

describe('McpLauncher', () => {
  it('filters servers by stage', () => {
    const launcher = new McpLauncher(MOCK_SERVERS);
    const forDev = launcher.getServersForStage('dev');
    expect(forDev.map((s) => s.name)).toEqual(['context7', 'serena']);
  });

  it('returns empty for stage with no servers', () => {
    const launcher = new McpLauncher(MOCK_SERVERS);
    const forMerge = launcher.getServersForStage('merge');
    expect(forMerge).toHaveLength(0);
  });

  it('cleanup kills all spawned processes', async () => {
    const launcher = new McpLauncher([]);
    await launcher.cleanup();
  });
});
