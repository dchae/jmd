import { config } from "../config.js";

/**
 * Phase 3 seam: maps a Slack user ID -> that user's GitHub OAuth token.
 *
 * For Phase 1-2 we return a single stub token so the approval call is
 * real-shaped and testable. In Phase 3, replace the body with a lookup
 * against your encrypted token store, and return `null` when the user
 * hasn't linked their GitHub account yet (so the caller can prompt the
 * OAuth flow). See the build spec, "The OAuth linking flow".
 */
export async function getGithubTokenForSlackUser(
  slackUserId: string,
): Promise<string | null> {
  void slackUserId;
  return config.github.stubToken || null;
}
