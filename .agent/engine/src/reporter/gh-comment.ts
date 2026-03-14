import { Octokit } from 'octokit';
import { formatReport } from './formatters.js';
import type { StageReport } from './types.js';

export function buildCommentIdentifier(stage: string, runId: string): string {
  return `pandora-${stage}-${runId}`;
}

export function shouldUpdateExisting(body: string, stage: string, runId: string): boolean {
  return body.includes(`<!-- ${buildCommentIdentifier(stage, runId)} -->`);
}

export async function postReport(
  report: StageReport,
  options: { owner: string; repo: string; prNumber: number; runId: string; token: string },
): Promise<void> {
  const octokit = new Octokit({ auth: options.token });
  const stage = report.type;
  const identifier = buildCommentIdentifier(stage, options.runId);
  const body = `<!-- ${identifier} -->\n${formatReport(report)}`;

  const { data: comments } = await octokit.rest.issues.listComments({
    owner: options.owner,
    repo: options.repo,
    issue_number: options.prNumber,
  });

  const existing = comments.find((c) => c.body && shouldUpdateExisting(c.body, stage, options.runId));

  if (existing) {
    await octokit.rest.issues.updateComment({
      owner: options.owner,
      repo: options.repo,
      comment_id: existing.id,
      body,
    });
  } else {
    await octokit.rest.issues.createComment({
      owner: options.owner,
      repo: options.repo,
      issue_number: options.prNumber,
      body,
    });
  }
}
