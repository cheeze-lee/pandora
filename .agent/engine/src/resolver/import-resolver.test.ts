import { describe, it, expect } from 'vitest';
import {
  parseImportSource,
  validateTrustedSource,
  verifyChecksum,
  type ImportEntry,
} from './import-resolver.js';

describe('parseImportSource', () => {
  it('parses github source string', () => {
    const result = parseImportSource('github:my-org/agent-skills');
    expect(result).toEqual({ host: 'github', owner: 'my-org', repo: 'agent-skills' });
  });

  it('throws on invalid source format', () => {
    expect(() => parseImportSource('invalid-source')).toThrow('Invalid source format');
  });
});

describe('validateTrustedSource', () => {
  it('allows source matching trusted pattern', () => {
    const trusted = ['github:my-org/*'];
    expect(validateTrustedSource('github:my-org/skills', trusted)).toBe(true);
  });

  it('rejects source not in trusted list', () => {
    const trusted = ['github:my-org/*'];
    expect(validateTrustedSource('github:other-org/skills', trusted)).toBe(false);
  });

  it('rejects all sources when trusted list is empty', () => {
    expect(validateTrustedSource('github:any/repo', [])).toBe(false);
  });
});

describe('verifyChecksum', () => {
  it('passes when SHA256 matches', () => {
    const content = 'hello world';
    const expectedSha = 'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9';
    expect(() => verifyChecksum(content, expectedSha)).not.toThrow();
  });

  it('throws on SHA256 mismatch', () => {
    expect(() => verifyChecksum('hello world', 'wrong-hash')).toThrow('Checksum mismatch');
  });
});
