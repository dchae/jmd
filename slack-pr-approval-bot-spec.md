# Slack → GitHub PR Approval Bot — Build Spec

A custom Slack bot that lets org members submit **real** GitHub PR review approvals from Slack — approvals that count
toward branch protection and required-reviewer rules.

---

## The core constraint

A GitHub PR approval only "counts" if it is submitted **as the reviewer's own GitHub identity**. A bot approving with a
single shared service account does **not** satisfy required-reviewer / branch-protection rules and is a security hole.

**Therefore the backbone of this system is a per-user GitHub OAuth flow** that maps each Slack user → that person's
GitHub access token. Most of the engineering effort lives here, not in the buttons.

---

## Architecture

```
                    GitHub webhook (PR opened / review_requested)
                                   │
                                   ▼
   ┌──────────────────────────────────────────────────────────┐
   │                     Bot backend (server)                   │
   │                                                            │
   │  • Slack Bolt app (events + interactivity endpoint)        │
   │  • GitHub webhook receiver (verify HMAC signature)         │
   │  • OAuth service (Slack user ↔ GitHub token mapping)       │
   │  • Token store (encrypted)                                 │
   └──────────────────────────────────────────────────────────┘
        │                          ▲                    │
        │ post message w/ buttons  │ button click POST  │ submit review
        ▼                          │                    ▼
     Slack channel  ────────────────                GitHub REST API
                                          POST /repos/{o}/{r}/pulls/{n}/reviews
                                          { event: "APPROVE" }
```

### Flow

1. PR is opened / a reviewer is requested → GitHub fires a webhook.
2. Backend verifies the webhook signature, posts a Slack message with PR summary and **Approve / Request changes /
   Comment** buttons (Slack Block Kit).
3. A reviewer clicks **Approve**. Slack POSTs an interaction payload to the backend (includes who clicked, message
   context, and a `response_url`).
4. Backend looks up that Slack user's GitHub token.
   - If not linked yet → reply (ephemeral) with an "Connect your GitHub account" OAuth link.
   - If linked → call the GitHub Reviews API with `event: "APPROVE"` using **their** token.
5. Backend updates the Slack message ("✅ Approved by @alice") via the `response_url`.

---

## Components & stack

| Concern             | Recommended choice                                                             |
| ------------------- | ------------------------------------------------------------------------------ |
| Slack app framework | **Bolt** (JS, Python, or Java) — handles events + interactivity                |
| Backend host        | Any always-on service (Cloud Run, Lambda+API GW, Fly.io, a small VM)           |
| GitHub auth         | **GitHub OAuth App** or **GitHub App** w/ user-to-server tokens                |
| Token storage       | Encrypted at rest (KMS / Secrets Manager / sealed DB column)                   |
| GitHub events in    | Webhook (`pull_request`, `pull_request_review`) — verify `X-Hub-Signature-256` |
| GitHub action out   | REST: `POST /repos/{owner}/{repo}/pulls/{number}/reviews`                      |

### Why GitHub App (not just OAuth App)

A **GitHub App** gives you fine-grained, per-repo install permissions and **user-to-server tokens** so actions are
attributed to the individual. Prefer it over a classic OAuth App for org-wide installs and least-privilege scoping.
Required permissions: Pull requests (read/write), plus webhook subscriptions for `pull_request` and
`pull_request_review`.

---

## The OAuth linking flow (the hard part)

1. First time a Slack user clicks a button without a linked account, send them an ephemeral message with a "Connect
   GitHub" button → your `/oauth/start` URL with `state` encoding their Slack user ID (signed, short-lived).
2. GitHub redirects back to `/oauth/callback` with a code → exchange for a user token.
3. Store `slack_user_id → github_token` (encrypted), plus refresh token if using a GitHub App.
4. Resume the original action, or tell them to click Approve again.

Edge cases to handle:

- Token expiry / refresh (GitHub App user tokens expire; refresh them).
- Reviewer clicks Approve but isn't a requested reviewer / lacks repo write — surface the GitHub API error back to Slack
  clearly.
- Self-approval / author === approver — block and explain.
- Re-approval after new commits.

---

## Security checklist

- Verify **every** Slack request signature (`X-Slack-Signature`) and GitHub webhook HMAC.
- Encrypt stored GitHub tokens; never log them.
- Scope the GitHub App to only the repos that need it.
- Signed, expiring `state` in the OAuth flow to prevent CSRF / Slack-ID spoofing.
- Rate-limit the interactivity endpoint.

---

## Minimal API references

- Submit a review (approve): `POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews` with body
  `{ "event": "APPROVE", "body": "<optional comment>" }`
- Webhook events to subscribe: `pull_request`, `pull_request_review`.
- Slack: Block Kit buttons + Interactivity request URL + `chat.update` / `response_url`.

---

## Suggested build phases

1. **Skeleton** — Bolt app + webhook receiver; post a static PR message to a channel.
2. **Buttons** — add Approve/Request-changes buttons; log clicks (no GitHub call yet).
3. **OAuth** — GitHub App + per-user linking flow + encrypted token store.
4. **Wire approval** — on click, submit review as the user; update the Slack message.
5. **Hardening** — signature verification, error surfacing, token refresh, edge cases.
6. **Verify** — test against a repo with branch protection requiring N approvals; confirm the Slack-submitted approval
   actually satisfies the required-reviewer rule.

---

## Reference implementations to crib from

- AI code-review bot with Approve/Request-changes buttons (GitHub Action + Slack + LLM)
- `kentaro-m/pr-notify-bot` — Slackbot reminding reviewers (webhook + Bolt patterns)
- `abinavseelan/review-bot` — Slack ↔ GitHub PR review integration
- Slack "Developing approval workflows" best-practices guide
- Axolo's `/lgtm` is a working example of the attributed-approval UX (for comparison)
