import { describe, it, expect } from 'vitest';
import { filterSkillsByStage, loadSkillContent, type SkillEntry } from './skill-loader.js';

const MOCK_SKILLS: SkillEntry[] = [
  { name: 'test-driven-development', source: 'superpowers', stages: ['dev'] },
  { name: 'systematic-debugging', source: 'superpowers', stages: ['dev', 'verify'] },
  { name: 'verification-before-completion', source: 'superpowers', stages: ['dev', 'verify', 'deploy'] },
  { name: 'requesting-code-review', source: 'superpowers', stages: ['review'] },
  { name: 'harness-manager', source: 'built-in', stages: ['dev', 'verify'] },
];

describe('filterSkillsByStage', () => {
  it('returns only skills for the given stage', () => {
    const devSkills = filterSkillsByStage(MOCK_SKILLS, 'dev');
    expect(devSkills.map((s) => s.name)).toEqual([
      'test-driven-development',
      'systematic-debugging',
      'verification-before-completion',
      'harness-manager',
    ]);
  });

  it('filters out disabled skills', () => {
    const disabled = ['test-driven-development'];
    const devSkills = filterSkillsByStage(MOCK_SKILLS, 'dev', disabled);
    expect(devSkills.map((s) => s.name)).not.toContain('test-driven-development');
  });

  it('returns empty for stage with no matching skills', () => {
    const mergeSkills = filterSkillsByStage(MOCK_SKILLS, 'merge');
    expect(mergeSkills).toHaveLength(0);
  });
});
