/**
 * Controls progressive activation of the shared ticket-conversation UI.
 * Enabled in development/test and when explicitly opted-in via
 * `NEXT_PUBLIC_ENABLE_TICKET_CHAT=true` once Firestore security rules are deployed.
 */
export function isTicketConversationsEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_ENABLE_TICKET_CHAT === "false") {
    return false;
  }
  if (process.env.NEXT_PUBLIC_ENABLE_TICKET_CHAT === "true") {
    return true;
  }
  return process.env.NODE_ENV !== "production";
}
