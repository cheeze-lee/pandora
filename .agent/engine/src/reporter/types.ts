export interface DevReport {
  type: 'dev';
  tests: { name: string; result: 'pass' | 'fail'; duration_ms: number }[];
  coverageScope: string;
  limitations: string;
}

export type VerificationStrategy = 'full' | 'mock' | 'contract' | 'sampled' | 'dry-run' | 'software-path' | 'layered' | 'retry-threshold';

export interface HarnessResult {
  name: string;
  workflowFile: string;
  verificationStrategy: VerificationStrategy;
  services: { name: string; image: string; rationale: string }[];
  fixtureChoice: string;
  assumptions: string[];
  uncoveredAreas: string[];
  result: 'pass' | 'fail';
  executionLogSummary: string;
  manualVerificationSteps?: string[];
}

export interface VerifyReport {
  type: 'verify';
  harnesses: HarnessResult[];
  overallCoverage: string;
  integrationGapAnalysis: string;
}

export interface ReviewReport {
  type: 'review';
  businessLogicSummary: string;
  riskPoints: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
  harnessExecutionStatus: { harness: string; status: string; coverage: string }[];
  harnessQualityAssessment: string;
  contextStalenessCheck: { file: string; status: 'up-to-date' | 'needs-update' }[];
}

export interface DeployReport {
  type: 'deploy';
  changeImpactScope: string;
  healthcheckResults: { endpoint: string; status: 'healthy' | 'degraded' | 'down' }[];
  rollbackDecision?: { triggered: boolean; reason: string };
}

export interface FailureReport {
  type: 'failure';
  stage: string;
  approachesTried: string[];
  failureCause: string;
  nextSteps: string;
  humanInterventionRequired: boolean;
}

export type StageReport = DevReport | VerifyReport | ReviewReport | DeployReport | FailureReport;
