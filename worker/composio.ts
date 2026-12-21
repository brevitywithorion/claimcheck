import { describeError, timeoutSignal } from "./safe";
import type { ComposioDraftResult } from "../src/lib/types";

export interface ComposioEnv {
  COMPOSIO_API_KEY?: string;
  COMPOSIO_ENTITY_ID?: string;
  COMPOSIO_DRAFT_ACTION?: string;
}

const DEFAULT_ACTION = "GMAIL_CREATE_EMAIL_DRAFT";

/**
 * Strictly draft-only Composio adjuster note integration.
 * ClaimCheck NEVER sends emails or mutates claim records without explicit human approval.
 */
export async function createHumanApprovedAuditDraft(
  input: {
    claimId: string;
    to: string;
    subject: string;
    body: string;
    approvedByHuman?: boolean;
  },
  env: ComposioEnv,
): Promise<ComposioDraftResult> {
  const apiKey = env.COMPOSIO_API_KEY?.trim();
  const action = env.COMPOSIO_DRAFT_ACTION?.trim() || DEFAULT_ACTION;
  const entityId = env.COMPOSIO_ENTITY_ID?.trim() || "default";

  if (!apiKey) {
    return {
      mode: "preview_draft",
      humanApprovalRequired: true,
      sent: false,
      action,
      draftId: `preview-${input.claimId.toLowerCase()}-${Date.now().toString(36)}`,
      subject: input.subject,
      to: input.to,
      body: input.body,
      note: "Preview draft generated locally (set COMPOSIO_API_KEY secret to save a real draft via Composio). Nothing was sent.",
    };
  }

  try {
    const res = await fetch(`https://backend.composio.dev/api/v2/actions/${encodeURIComponent(action)}/execute`, {
      method: "POST",
      signal: timeoutSignal(),
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        entityId,
        input: {
          recipient_email: input.to,
          subject: input.subject,
          body: input.body,
        },
      }),
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return {
        mode: "preview_draft",
        humanApprovalRequired: true,
        sent: false,
        action,
        draftId: `preview-fallback-${Date.now().toString(36)}`,
        subject: input.subject,
        to: input.to,
        body: input.body,
        note: `Composio returned HTTP ${res.status}; returned preview draft instead. Nothing was sent.`,
      };
    }

    const data = (await res.json()) as { data?: { id?: string; draft_id?: string }; executionId?: string };
    const draftId = data.data?.id || data.data?.draft_id || data.executionId || `composio-${Date.now().toString(36)}`;

    return {
      mode: "live_draft",
      humanApprovalRequired: true,
      sent: false,
      action,
      draftId,
      subject: input.subject,
      to: input.to,
      body: input.body,
      note: `Saved draft ${draftId} via Composio (${action}). Awaiting explicit human adjuster approval before sending.`,
    };
  } catch (err) {
    return {
      mode: "preview_draft",
      humanApprovalRequired: true,
      sent: false,
      action,
      draftId: `preview-err-${Date.now().toString(36)}`,
      subject: input.subject,
      to: input.to,
      body: input.body,
      note: `Composio network error (${describeError(err, [apiKey])}); returned preview draft. Nothing was sent.`,
    };
  }
}
