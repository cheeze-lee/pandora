import { describe, it, expect, vi } from 'vitest';
import { buildCommentIdentifier, shouldUpdateExisting } from './gh-comment.js';

describe('buildCommentIdentifier', () => {
  it('builds unique identifier per stage', () => {
    const id = buildCommentIdentifier('review', 'run-123');
    expect(id).toContain('pandora-review');
    expect(id).toContain('run-123');
  });
});

describe('shouldUpdateExisting', () => {
  it('returns true for same stage and run', () => {
    const body = '<!-- pandora-review-run-123 -->\n## Code Review\n...';
    expect(shouldUpdateExisting(body, 'review', 'run-123')).toBe(true);
  });

  it('returns false for different stage', () => {
    const body = '<!-- pandora-dev-run-123 -->\n## Dev\n...';
    expect(shouldUpdateExisting(body, 'review', 'run-123')).toBe(false);
  });
});
