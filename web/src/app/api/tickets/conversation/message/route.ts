import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/serverAuth";
import { MAX_FEEDBACK_MESSAGE_LENGTH } from "@/lib/ticketConversationPolicy";
import {
  appendTicketConversationMessage,
  authorizeTicketConversationCaller,
} from "@/lib/ticketConversationServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/tickets/conversation/message
 * Sends a validated message into a ticket-linked conversation thread with
 * server-verified sender identity/role, server timestamp, and clientMessageId deduplication.
 */
export async function POST(request: NextRequest) {
  let body: {
    ticketId?: unknown;
    text?: unknown;
    clientMessageId?: unknown;
  };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as {
      ticketId?: unknown;
      text?: unknown;
      clientMessageId?: unknown;
    };
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const ticketId = typeof body.ticketId === "string" ? body.ticketId.trim() : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const clientMessageId =
    typeof body.clientMessageId === "string" ? body.clientMessageId.trim() : undefined;

  if (!text) {
    return jsonError(400, "EMPTY_MESSAGE", "Message text cannot be empty.");
  }
  if (text.length > MAX_FEEDBACK_MESSAGE_LENGTH) {
    return jsonError(
      400,
      "MESSAGE_TOO_LONG",
      `Message must be ${MAX_FEEDBACK_MESSAGE_LENGTH} characters or fewer.`
    );
  }

  const auth = await authorizeTicketConversationCaller(request, ticketId);
  if (!auth.ok) return auth.response;

  const result = await appendTicketConversationMessage({
    ctx: auth.ctx,
    text,
    clientMessageId,
  });

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
