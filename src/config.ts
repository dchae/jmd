import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  slack: {
    signingSecret: required("SLACK_SIGNING_SECRET"),
    botToken: required("SLACK_BOT_TOKEN"),
    defaultChannel: required("SLACK_DEFAULT_CHANNEL"),
  },
  github: {
    webhookSecret: required("GITHUB_WEBHOOK_SECRET"),
    // Phase 2 only. Replaced by per-user OAuth tokens in Phase 3.
    stubToken: process.env.GITHUB_STUB_TOKEN ?? "",
  },
  port: Number(process.env.PORT ?? 3000),
};
