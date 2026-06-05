import type { KnownBlock } from "@slack/types";

import { type PullRequestRef, encodeButtonValue } from "../types.js";

export const ACTION_IDS = {
  approve: "pr_approve",
  requestChanges: "pr_request_changes",
  comment: "pr_comment",
} as const;

/** Block Kit message announcing a PR with review action buttons. */
export function buildPrMessage(pr: PullRequestRef): KnownBlock[] {
  return [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*<${pr.url}|#${pr.number} ${pr.title}>*\n${pr.owner}/${pr.repo} · opened by \`${pr.author}\``,
      },
    },
    {
      type: "actions",
      block_id: "pr_review_actions",
      elements: [
        {
          type: "button",
          style: "primary",
          text: { type: "plain_text", text: "✅ Approve" },
          action_id: ACTION_IDS.approve,
          value: encodeButtonValue({
            action: "approve",
            owner: pr.owner,
            repo: pr.repo,
            number: pr.number,
          }),
        },
        {
          type: "button",
          style: "danger",
          text: { type: "plain_text", text: "✋ Request changes" },
          action_id: ACTION_IDS.requestChanges,
          value: encodeButtonValue({
            action: "request_changes",
            owner: pr.owner,
            repo: pr.repo,
            number: pr.number,
          }),
        },
        {
          type: "button",
          text: { type: "plain_text", text: "💬 Comment" },
          action_id: ACTION_IDS.comment,
          value: encodeButtonValue({
            action: "comment",
            owner: pr.owner,
            repo: pr.repo,
            number: pr.number,
          }),
        },
      ],
    },
  ];
}

/** Replacement blocks once an action resolves, so the buttons disappear. */
export function buildResolvedMessage(
  pr: PullRequestRef,
  statusLine: string,
): KnownBlock[] {
  return [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*<${pr.url}|#${pr.number} ${pr.title}>*\n${pr.owner}/${pr.repo} · opened by \`${pr.author}\`\n${statusLine}`,
      },
    },
  ];
}
