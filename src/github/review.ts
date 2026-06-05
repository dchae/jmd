import type { ReviewAction } from "../types.js";

import { Octokit } from "@octokit/rest";

const EVENT_MAP: Record<
  ReviewAction,
  "APPROVE" | "REQUEST_CHANGES" | "COMMENT"
> = {
  approve: "APPROVE",
  request_changes: "REQUEST_CHANGES",
  comment: "COMMENT",
};

export interface SubmitReviewParams {
  token: string;
  owner: string;
  repo: string;
  pullNumber: number;
  action: ReviewAction;
  body?: string;
}

export interface SubmitReviewResult {
  ok: boolean;
  htmlUrl?: string;
  error?: string;
}

/**
 * Submits a PR review to GitHub AS THE USER whose token is passed in.
 * This is what makes the approval count toward branch protection.
 *
 * Phase 2: this runs for real if GITHUB_STUB_TOKEN is set; otherwise it is
 * a no-op dry run that logs the intended call.
 */
export async function submitReview(
  params: SubmitReviewParams,
): Promise<SubmitReviewResult> {
  const { token, owner, repo, pullNumber, action, body } = params;
  const event = EVENT_MAP[action];

  // GitHub rejects an empty body for REQUEST_CHANGES / COMMENT.
  const reviewBody =
    body ?? (event === "APPROVE" ? "" : "Submitted from Slack.");

  if (!token) {
    console.log(
      `[dry-run] would POST review ${event} on ${owner}/${repo}#${pullNumber}`,
    );
    return { ok: true, htmlUrl: undefined };
  }

  try {
    const octokit = new Octokit({ auth: token });
    const res = await octokit.pulls.createReview({
      owner,
      repo,
      pull_number: pullNumber,
      event,
      body: reviewBody,
    });
    return { ok: true, htmlUrl: res.data.html_url };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error submitting review";
    console.error(`[github] review failed: ${message}`);
    return { ok: false, error: message };
  }
}
