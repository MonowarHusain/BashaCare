import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/serverAuth";
import {
  authorizeTicketConversationCaller,
  ensureTicketConversationThread,
} from "@/lib/ticketConversationServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/tickets/conversation
 * Retrieves or atomically initializes the single conversation thread `feedback_threads/ticket_${ticketId}`
 * after verifying ticket ownership/role participation on the server.
 */
export async function POST(request: NextRequest) {
  let body: { ticketId?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as { ticketId?: unknown };
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const ticketId = typeof body.ticketId === "string" ? body.ticketId.trim() : "";
  const auth = await authorizeTicketConversationCaller(request, ticketId);
  if (!auth.ok) return auth.response;

  const { thread, created } = await ensureTicketConversationThread(auth.ctx);

  return NextResponse.json(
    { thread, created },
    { headers: { "Cache-Control": "no-store" } }
  );
}
