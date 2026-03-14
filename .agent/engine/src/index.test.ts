import { describe, it, expect } from 'vitest';
import { resolveStage, VALID_STAGES } from './index.js';

describe('resolveStage', () => {
  it('accepts valid stage names', () => {
    for (const stage of VALID_STAGES) {
      expect(resolveStage(stage)).toBe(stage);
    }
  });

  it('rejects invalid stage name', () => {
    expect(() => resolveStage('invalid')).toThrow('Unknown stage');
  });
});
