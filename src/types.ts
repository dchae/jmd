/** Minimal PR shape we carry through the system. */
export interface PullRequestRef {
  owner: string;
  repo: string;
  number: number;
  title: string;
  author: string;
  url: string;
}

export type ReviewAction = "approve" | "request_changes" | "comment";

/** Encoded into a button's `value` so the action handler is stateless. */
export interface ButtonPayload {
  action: ReviewAction;
  owner: string;
  repo: string;
  number: number;
}

export function encodeButtonValue(p: ButtonPayload): string {
  return JSON.stringify(p);
}

export function decodeButtonValue(raw: string): ButtonPayload {
  return JSON.parse(raw) as ButtonPayload;
}
