import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as yaml from 'js-yaml';

export interface SkillEntry {
  name: string;
  source: 'superpowers' | 'user' | 'built-in';
  stages: string[];
}

interface SkillsConfig {
  skills: SkillEntry[];
}

interface DisabledConfig {
  disabled: string[];
}

export function filterSkillsByStage(
  skills: SkillEntry[],
  stage: string,
  disabled: string[] = [],
): SkillEntry[] {
  return skills.filter(
    (s) => s.stages.includes(stage) && !disabled.includes(s.name),
  );
}

export function loadSkillContent(
  agentDir: string,
  skills: SkillEntry[],
): string {
  const contents: string[] = [];
  for (const skill of skills) {
    const skillDir = resolve(agentDir, 'skills', skill.name);
    const singleFile = resolve(agentDir, 'skills', `${skill.name}.md`);

    if (existsSync(skillDir)) {
      const files = readdirSync(skillDir).filter((f: string) => f.endsWith('.md')).sort();
      for (const file of files) {
        contents.push(readFileSync(resolve(skillDir, file), 'utf-8'));
      }
    } else if (existsSync(singleFile)) {
      contents.push(readFileSync(singleFile, 'utf-8'));
    }
  }
  return contents.join('\n\n---\n\n');
}

export function loadSkillsForStage(agentDir: string, stage: string): string {
  const baselinePath = resolve(agentDir, 'skills', 'baseline.yml');
  if (!existsSync(baselinePath)) return '';

  const config = yaml.load(readFileSync(baselinePath, 'utf-8')) as SkillsConfig;

  const disabledPath = resolve(agentDir, 'skills', '_disabled.yml');
  const disabled: string[] = existsSync(disabledPath)
    ? (yaml.load(readFileSync(disabledPath, 'utf-8')) as DisabledConfig)?.disabled || []
    : [];

  const filtered = filterSkillsByStage(config.skills, stage, disabled);
  return loadSkillContent(agentDir, filtered);
}
