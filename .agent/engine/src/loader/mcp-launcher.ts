import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import * as yaml from 'js-yaml';

export interface McpServerConfig {
  name: string;
  command: string;
  args?: string[];
  description?: string;
  stages: string[];
  env?: Record<string, string>;
}

interface McpBaseline {
  servers: Record<string, Omit<McpServerConfig, 'name'>>;
}

export class McpLauncher {
  private servers: McpServerConfig[];
  private processes: Map<string, ChildProcess> = new Map();

  constructor(servers: McpServerConfig[]) {
    this.servers = servers;
  }

  static fromConfig(agentDir: string): McpLauncher {
    const baselinePath = resolve(agentDir, 'mcps', 'baseline.yml');
    if (!existsSync(baselinePath)) return new McpLauncher([]);

    const raw = yaml.load(readFileSync(baselinePath, 'utf-8')) as McpBaseline;
    const servers = Object.entries(raw.servers).map(([name, config]) => ({
      name,
      ...config,
    }));
    return new McpLauncher(servers);
  }

  getServersForStage(stage: string): McpServerConfig[] {
    return this.servers.filter((s) => s.stages.includes(stage));
  }

  async launchForStage(stage: string, envOverrides?: Record<string, string>): Promise<void> {
    const serversToLaunch = this.getServersForStage(stage);
    for (const server of serversToLaunch) {
      const child = spawn(server.command, server.args || [], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, ...server.env, ...envOverrides },
      });

      child.on('error', (err) => {
        console.error(JSON.stringify({ event: 'mcp_error', server: server.name, error: String(err) }));
      });

      this.processes.set(server.name, child);
      console.log(JSON.stringify({ event: 'mcp_started', server: server.name, pid: child.pid }));
    }
  }

  async cleanup(): Promise<void> {
    for (const [name, child] of this.processes) {
      try {
        child.kill('SIGTERM');
        await Promise.race([
          new Promise<void>((res) => child.on('exit', () => res())),
          new Promise<void>((res) => setTimeout(() => { child.kill('SIGKILL'); res(); }, 5000)),
        ]);
      } catch {
        // Process may already be dead
      }
      console.log(JSON.stringify({ event: 'mcp_stopped', server: name }));
    }
    this.processes.clear();
  }
}
