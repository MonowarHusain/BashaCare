export type FeedbackCategory = "future_issue" | "feedback" | "billing" | "general";

export type FeedbackThreadStatus = "open" | "resolved";

export type FeedbackRole = "owner" | "tenant" | "admin" | "manager";

export interface FeedbackThread {
  id: string;
  buildingId: string;
  flatNumber: string;
  createdByUid: string;
  createdByName: string;
  createdByRole: FeedbackRole;
  category: FeedbackCategory;
  subject: string;
  status: FeedbackThreadStatus;
  lastMessage: string;
  lastMessageAt: number;
  lastSenderRole: string;
  unreadByAdmin: boolean;
  unreadByResident: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface FeedbackMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  createdAt: number;
}
