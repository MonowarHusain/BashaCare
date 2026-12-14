export type FeedbackCategory =
  | "future_issue"
  | "feedback"
  | "billing"
  | "general"
  | "repair_ticket";

export type FeedbackThreadStatus = "open" | "resolved";

export type FeedbackRole = "owner" | "tenant" | "admin" | "manager";

export type FeedbackConversationType = "general" | "ticket";

export interface FeedbackThread {
  id: string;
  buildingId: string;
  conversationType?: FeedbackConversationType;
  ticketId?: string | null;
  ticketTitle?: string | null;
  ticketStatus?: string | null;
  ticketScope?: "flat" | "common" | null;
  ticketCreatedAt?: number | null;
  flatNumber: string;
  residentUid?: string | null;
  residentName?: string | null;
  participantUids?: string[];
  createdByUid: string;
  createdByName: string;
  createdByRole: FeedbackRole;
  category: FeedbackCategory;
  subject: string;
  status: FeedbackThreadStatus;
  lastMessage: string;
  lastMessageAt: number;
  lastSenderUid?: string;
  lastSenderRole: string;
  unreadByAdmin: boolean;
  unreadByResident: boolean;
  readAtByUid?: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}

export interface FeedbackMessage {
  id: string;
  clientMessageId?: string;
  threadId?: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  createdAt: number;
  localStatus?: "sending" | "sent" | "failed";
}
