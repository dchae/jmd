import express from "express";
import bolt from "@slack/bolt";
import { config } from "./config.js";
import { webhooks, onPullRequestReadyForReview } from "./github/webhook.js";
import { getGithubTokenForSlackUser } from "./github/tokens.js";
import { submitReview } from "./github/review.js";
import {
  ACTION_IDS,
  buildPrMessage,
  buildResolvedMessage,
} from "./slack/messages.js";
import { decodeButtonValue, PullRequestRef, ReviewAction } from "./types.js";

const { App, ExpressReceiver } = bolt;

// ExpressReceiver lets us share one Express app between Slack and GitHub routes.
const receiver = new ExpressReceiver({
  signingSecret: config.slack.signingSecret,
  endpoints: "/slack/events",
});

const app = new App({
  token: config.slack.botToken,
  receiver,
});

// --- GitHub webhook endpoint (raw body needed for HMAC verification) ---
receiver.router.post(
  "/github/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const id = req.header("x-github-delivery") ?? "";
    const name = req.header("x-github-event") ?? "";
    const signature = req.header("x-hub-signature-256") ?? "";
    try {
      await webhooks.verifyAndReceive({
        id,
        name: name as never,
        signature,
        payload: req.body.toString("utf8"),
      });
      res.status(202).send("accepted");
    } catch (err) {
      console.error("[github] webhook verification failed", err);
      res.status(400).send("invalid signature");
    }
  },
);

// --- Post a Slack message when a PR is ready for review ---
onPullRequestReadyForReview(async (pr: PullRequestRef) => {
  await app.client.chat.postMessage({
    channel: config.slack.defaultChannel,
    text: `New PR ready for review: #${pr.number} ${pr.title}`,
    blocks: buildPrMessage(pr),
  });
});

// --- Handle button clicks ---
async function handleReviewAction(
  action: ReviewAction,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  args: any,
): Promise<void> {
  const { ack, body, action: btn, client, respond } = args;
  await ack();

  const payload = decodeButtonValue(btn.value);
  const slackUserId: string = body.user.id;

  const token = await getGithubTokenForSlackUser(slackUserId);
  if (token === null) {
    // Phase 3: replace with a real "Connect GitHub" OAuth link.
    await respond({
      response_type: "ephemeral",
      replace_original: false,
      text: "You haven't linked your GitHub account yet. (OAuth flow lands in Phase 3.)",
    });
    return;
  }

  const result = await submitReview({
    token,
    owner: payload.owner,
    repo: payload.repo,
    pullNumber: payload.number,
    action,
  });

  const pr: PullRequestRef = {
    owner: payload.owner,
    repo: payload.repo,
    number: payload.number,
    title: body.message?.blocks?.[0]?.text?.text ?? `#${payload.number}`,
    author: "",
    url: `https://github.com/${payload.owner}/${payload.repo}/pull/${payload.number}`,
  };

  if (!result.ok) {
    await respond({
      response_type: "ephemeral",
      replace_original: false,
      text: `GitHub rejected the ${action}: ${result.error}`,
    });
    return;
  }

  const verb =
    action === "approve"
      ? "✅ Approved"
      : action === "request_changes"
        ? "✋ Changes requested"
        : "💬 Commented";

  await client.chat.update({
    channel: body.channel.id,
    ts: body.message.ts,
    text: `${verb} by <@${slackUserId}>`,
    blocks: buildResolvedMessage(pr, `${verb} by <@${slackUserId}>`),
  });
}

app.action(ACTION_IDS.approve, (args) => handleReviewAction("approve", args));
app.action(ACTION_IDS.requestChanges, (args) =>
  handleReviewAction("request_changes", args),
);
app.action(ACTION_IDS.comment, (args) => handleReviewAction("comment", args));

// --- Boot ---
(async () => {
  await app.start(config.port);
  console.log(`⚡️ slack-pr-approval-bot running on :${config.port}`);
  console.log(`   Slack events:   POST /slack/events`);
  console.log(`   GitHub webhook: POST /github/webhook`);
})();
