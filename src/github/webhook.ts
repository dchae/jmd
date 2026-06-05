import type { PullRequestRef } from "../types.js";

import { Webhooks } from "@octokit/webhooks";

import { config } from "../config.js";

export const webhooks = new Webhooks({ secret: config.github.webhookSecret });

/**
 * Register a callback for PRs that become review-ready.
 * Fires on `opened`, `reopened`, and `ready_for_review`.
 */
export function onPullRequestReadyForReview(
  handler: (pr: PullRequestRef) => Promise<void>,
): void {
  webhooks.on("pull_request", async ({ payload }) => {
    const relevant = ["opened", "reopened", "ready_for_review"];
    if (!relevant.includes(payload.action)) return;
    if (payload.pull_request.draft) return;

    await handler({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      number: payload.pull_request.number,
      title: payload.pull_request.title,
      author: payload.pull_request.user?.login ?? "unknown",
      url: payload.pull_request.html_url,
    });
  });
}
