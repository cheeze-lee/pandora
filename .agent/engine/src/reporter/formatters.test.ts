import { describe, it, expect } from 'vitest';
import { formatReport } from './formatters.js';
import type { DevReport, VerifyReport, ReviewReport, FailureReport } from './types.js';

describe('formatReport', () => {
  it('formats dev report with test results', () => {
    const report: DevReport = {
      type: 'dev',
      tests: [
        { name: 'test_login', result: 'pass', duration_ms: 120 },
        { name: 'test_logout', result: 'fail', duration_ms: 340 },
      ],
      coverageScope: 'auth module unit tests',
      limitations: 'No external service dependencies tested',
    };
    const md = formatReport(report);
    expect(md).toContain('## Dev Lightweight Harness');
    expect(md).toContain('test_login');
    expect(md).toContain('pass');
    expect(md).toContain('Limitations');
  });

  it('formats verify report with per-harness detail + aggregate', () => {
    const report: VerifyReport = {
      type: 'verify',
      harnesses: [{
        name: 'auth',
        workflowFile: 'verify-harness-auth.yml',
        verificationStrategy: 'full',
        services: [{ name: 'postgres', image: 'postgres:16', rationale: 'Auth uses PostgreSQL for session storage' }],
        fixtureChoice: 'Seed users via SQL migration',
        assumptions: ['Default password policy applies'],
        uncoveredAreas: ['OAuth flow with external IdP'],
        result: 'pass',
        executionLogSummary: 'All 12 tests passed in 4.2s',
      }],
      overallCoverage: '1/1 harnesses passed',
      integrationGapAnalysis: 'No cross-module integration tests',
    };
    const md = formatReport(report);
    expect(md).toContain('## Verify Harness Report');
    expect(md).toContain('Service Configuration');
    expect(md).toContain('rationale');
    expect(md).toContain('Uncovered Areas');
    expect(md).toContain('Integration Gap');
  });

  it('formats review report with harness coverage assessment', () => {
    const report: ReviewReport = {
      type: 'review',
      businessLogicSummary: 'JWT auth with refresh token rotation',
      riskPoints: ['Token expiry race condition'],
      confidenceLevel: 'medium',
      harnessExecutionStatus: [{ harness: 'auth', status: 'passed', coverage: 'login, logout, refresh' }],
      harnessQualityAssessment: 'Good coverage of happy path, missing edge cases for concurrent refresh',
      contextStalenessCheck: [{ file: 'architecture.md', status: 'up-to-date' }],
    };
    const md = formatReport(report);
    expect(md).toContain('## Code Review');
    expect(md).toContain('Business Logic');
    expect(md).toContain('Confidence');
    expect(md).toContain('Harness Coverage');
    expect(md).toContain('Harness Quality');
  });

  it('formats failure report with next steps', () => {
    const report: FailureReport = {
      type: 'failure',
      stage: 'verify',
      approachesTried: ['Fixed DB connection string', 'Added missing migration'],
      failureCause: 'Schema mismatch between test and production migrations',
      nextSteps: 'Manual review of migration files required',
      humanInterventionRequired: true,
    };
    const md = formatReport(report);
    expect(md).toContain('## Stage Failure');
    expect(md).toContain('Approaches Tried');
    expect(md).toContain('Human Intervention Required');
  });
});
