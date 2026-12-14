import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/serverAuth";
import {
  authorizeTicketConversationCaller,
  markTicketConversationRead,
} from "@/lib/ticketConversationServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/tickets/conversation/read
 * Stamps the caller's own `readAtByUid[uid]` timestamp on a ticket thread
 * without clearing other management users' unread status.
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

  const result = await markTicketConversationRead(auth.ctx);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
