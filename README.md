# slack-pr-approval-bot

Approve GitHub PRs from Slack. This is the **Phase 1–2** scaffold from the build spec: PR webhook → Slack message with
buttons → review submitted to GitHub.

Per-user OAuth (Phase 3) is **stubbed** behind a single seam so the rest works end-to-end today and you can drop real
attribution in later without touching the handlers.

## What works now

- GitHub `pull_request` webhook received & HMAC-verified (`/github/webhook`).
- A Block Kit message with **Approve / Request changes / Comment** buttons posts to a channel.
- Clicking a button submits a real review to GitHub via the Octokit `pulls.createReview` call — using whatever token
  `getGithubTokenForSlackUser()` returns.
- With no `GITHUB_STUB_TOKEN`, the review call is a logged dry-run (safe to test wiring).

## What's stubbed (Phase 3)

`src/github/tokens.ts` returns a single stub token instead of looking up the clicking user's own GitHub OAuth token.
Until that's real, approvals are attributed to whoever owns the stub token — which is fine for testing but **will not**
correctly satisfy required-reviewer rules per person. See the spec's "OAuth linking flow" section.

## Setup

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev            # or: npm run build && npm start
```

### Slack app

- Create an app, add bot scopes `chat:write` and `commands`.
- Enable **Interactivity** → Request URL: `https://<host>/slack/events`.
- Install to workspace, copy the bot token + signing secret into `.env`.
- Invite the bot to your target channel; put that channel ID in `SLACK_DEFAULT_CHANNEL`.

### GitHub

- Create a **GitHub App** (preferred) or repo webhook.
- Webhook URL: `https://<host>/github/webhook`, content type `application/json`, secret = `GITHUB_WEBHOOK_SECRET`.
  Subscribe to **Pull requests**.
- For local testing, set `GITHUB_STUB_TOKEN` to a PAT with `repo` scope to see real reviews, or leave it blank for
  dry-run.

### Exposing localhost

Use `ngrok http 3000` (or similar) and use the public URL for both request URLs above.

## Layout

```
src/
  config.ts            env loading + validation
  types.ts             PR ref + button payload codec
  slack/messages.ts    Block Kit builders
  github/webhook.ts    signed webhook receiver
  github/tokens.ts     Phase 3 OAuth seam (stubbed)
  github/review.ts     submitReview() -> Octokit pulls.createReview
  index.ts             wiring: Bolt + Express + handlers
```

## Next (Phase 3+)

1. GitHub App user-to-server OAuth + encrypted token store; make `tokens.ts` real.
2. On unlinked user, reply with a "Connect GitHub" link instead of the placeholder.
3. Handle token refresh, self-approval blocks, and re-review on new commits.
4. Verify against a branch-protected repo requiring N approvals.
