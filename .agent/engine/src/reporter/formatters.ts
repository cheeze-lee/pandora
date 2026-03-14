import type { StageReport, DevReport, VerifyReport, ReviewReport, DeployReport, FailureReport } from './types.js';

export function formatReport(report: StageReport): string {
  switch (report.type) {
    case 'dev': return formatDevReport(report);
    case 'verify': return formatVerifyReport(report);
    case 'review': return formatReviewReport(report);
    case 'deploy': return formatDeployReport(report);
    case 'failure': return formatFailureReport(report);
  }
}

function formatDevReport(r: DevReport): string {
  const tests = r.tests.map((t) => `| ${t.name} | ${t.result === 'pass' ? '✅ pass' : '❌ fail'} | ${t.duration_ms}ms |`).join('\n');
  return `## Dev Lightweight Harness\n\n| Test | Result | Duration |\n|---|---|---|\n${tests}\n\n**Coverage:** ${r.coverageScope}\n\n**Limitations:** ${r.limitations}`;
}

function formatVerifyReport(r: VerifyReport): string {
  const sections = r.harnesses.map((h) => {
    const services = h.services.map((s) => `  - \`${s.image}\` (rationale: ${s.rationale})`).join('\n');
    const strategyLabel = h.verificationStrategy === 'full' ? '' : ` | Strategy: \`${h.verificationStrategy}\``;
    const manualSteps = h.manualVerificationSteps?.length
      ? `\n\n**Manual Verification Needed:**\n${h.manualVerificationSteps.map((s) => `- [ ] ${s}`).join('\n')}`
      : '';
    return `### Harness: ${h.name} (${h.result === 'pass' ? '✅' : '❌'}${strategyLabel})\n\n**Workflow:** \`${h.workflowFile}\`\n\n**Service Configuration:**\n${services}\n\n**Fixture:** ${h.fixtureChoice}\n**Assumptions:** ${h.assumptions.join('; ')}\n**Uncovered Areas:** ${h.uncoveredAreas.join('; ') || 'None'}\n\n**Execution:** ${h.executionLogSummary}${manualSteps}`;
  }).join('\n\n---\n\n');

  const needsManual = r.harnesses.some((h) => h.manualVerificationSteps?.length);
  const manualNote = needsManual ? '\n\n> ⚠️ Some harnesses used partial verification. See manual verification checklists above.' : '';

  return `## Verify Harness Report\n\n${sections}\n\n---\n\n**Overall:** ${r.overallCoverage}\n\n**Integration Gap Analysis:** ${r.integrationGapAnalysis}${manualNote}`;
}

function formatReviewReport(r: ReviewReport): string {
  const risks = r.riskPoints.map((p) => `- ${p}`).join('\n');
  const harnesses = r.harnessExecutionStatus.map((h) => `| ${h.harness} | ${h.status} | ${h.coverage} |`).join('\n');
  const staleness = r.contextStalenessCheck.map((c) => `| ${c.file} | ${c.status} |`).join('\n');
  return `## Code Review\n\n**Business Logic:** ${r.businessLogicSummary}\n\n**Risk Points:**\n${risks}\n\n**Confidence:** ${r.confidenceLevel}\n\n### Harness Coverage\n| Harness | Status | Coverage |\n|---|---|---|\n${harnesses}\n\n**Harness Quality:** ${r.harnessQualityAssessment}\n\n### Context Staleness\n| File | Status |\n|---|---|\n${staleness}`;
}

function formatDeployReport(r: DeployReport): string {
  const health = r.healthcheckResults.map((h) => `| ${h.endpoint} | ${h.status} |`).join('\n');
  const rollback = r.rollbackDecision ? `\n\n**Rollback:** ${r.rollbackDecision.triggered ? '⚠️ TRIGGERED' : 'Not needed'} — ${r.rollbackDecision.reason}` : '';
  return `## Deploy Report\n\n**Impact:** ${r.changeImpactScope}\n\n| Endpoint | Status |\n|---|---|\n${health}${rollback}`;
}

function formatFailureReport(r: FailureReport): string {
  const approaches = r.approachesTried.map((a, i) => `${i + 1}. ${a}`).join('\n');
  return `## Stage Failure: ${r.stage}\n\n**Approaches Tried:**\n${approaches}\n\n**Root Cause:** ${r.failureCause}\n\n**Next Steps:** ${r.nextSteps}\n\n**Human Intervention Required:** ${r.humanInterventionRequired ? 'Yes' : 'No'}`;
}
