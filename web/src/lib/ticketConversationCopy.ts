import type { Language } from "@/lib/i18n";

export interface TicketConversationCopy {
  repairConversationTitle: string;
  messageManagementCta: string;
  openConversationCta: string;
  hideConversationCta: string;
  openInInboxCta: string;
  viewRepairCta: string;
  commonAreaLabel: string;
  unreadBadge: (count: number) => string;
  unreadLabel: string;
  noMessagesYet: string;
  emptyTicketChatHint: string;
  writeMessagePlaceholder: string;
  sendCta: string;
  sendingLabel: string;
  sentLabel: string;
  failedLabel: string;
  tryAgainCta: string;
  loadEarlierCta: string;
  loadingConversation: string;
  todayLabel: string;
  yesterdayLabel: string;
  workDoneQuestionTitle: string;
  workDoneQuestionHint: string;
  problemResolvedCta: string;
  problemNotFixedCta: string;
  problemNotFixedPrefill: string;
  lockedRecordChatNotice: string;
  inboxTitle: string;
  inboxSubtitle: string;
  searchPlaceholder: string;
  filterAll: string;
  filterTicketChats: string;
  filterGeneral: string;
  filterOpen: string;
  filterResolved: string;
  markResolvedCta: string;
  reopenCta: string;
  resolvedThreadBanner: string;
  newGeneralMessageCta: string;
  noThreadsMatch: string;
  selectConversationPrompt: string;
  ticketRefLabel: (shortId: string) => string;
  roleLabel: (role: string) => string;
}

const EN_COPY: TicketConversationCopy = {
  repairConversationTitle: "Repair conversation",
  messageManagementCta: "Message management",
  openConversationCta: "Open conversation",
  hideConversationCta: "Hide conversation",
  openInInboxCta: "Open in inbox",
  viewRepairCta: "View repair",
  commonAreaLabel: "Common area",
  unreadBadge: (count) => `${count} unread`,
  unreadLabel: "Unread",
  noMessagesYet: "No messages yet",
  emptyTicketChatHint:
    "Send a private message about this repair. Only you and building management can see this conversation.",
  writeMessagePlaceholder: "Write a message...",
  sendCta: "Send",
  sendingLabel: "Sending...",
  sentLabel: "Sent",
  failedLabel: "Message failed",
  tryAgainCta: "Try again",
  loadEarlierCta: "Load earlier messages",
  loadingConversation: "Loading conversation...",
  todayLabel: "Today",
  yesterdayLabel: "Yesterday",
  workDoneQuestionTitle: "Is this repair fixed properly?",
  workDoneQuestionHint:
    "Share the confirmation code only if the problem is fixed. If the problem remains, message building management directly.",
  problemResolvedCta: "Problem resolved — View confirmation code",
  problemNotFixedCta: "Problem is not fixed",
  problemNotFixedPrefill:
    "The repair work was marked done, but the problem is still not fixed. Please inspect again.",
  lockedRecordChatNotice:
    "This repair record is permanently locked for audit protection. You can still message management here for follow-up or questions.",
  inboxTitle: "Messages & Repair Conversations",
  inboxSubtitle:
    "Private conversations linked to repair tickets and general building feedback.",
  searchPlaceholder: "Search by flat, repair title, or message...",
  filterAll: "All",
  filterTicketChats: "Repair Chats",
  filterGeneral: "General",
  filterOpen: "Open",
  filterResolved: "Resolved",
  markResolvedCta: "Mark resolved",
  reopenCta: "Reopen",
  resolvedThreadBanner:
    "Marked resolved. Any new message will reopen this conversation.",
  newGeneralMessageCta: "New general message",
  noThreadsMatch: "No conversations match your filter.",
  selectConversationPrompt:
    "Select a repair conversation on the left to read and reply.",
  ticketRefLabel: (shortId) => `Repair #${shortId}`,
  roleLabel: (role) => {
    const clean = role.trim().toLowerCase();
    if (clean === "admin") return "Admin";
    if (clean === "manager") return "Manager";
    if (clean === "owner") return "Owner";
    return "Tenant";
  },
};

const BN_COPY: TicketConversationCopy = {
  repairConversationTitle: "মেরামত নিয়ে কথোপকথন",
  messageManagementCta: "কর্তৃপক্ষকে বার্তা দিন",
  openConversationCta: "কথোপকথন খুলুন",
  hideConversationCta: "কথোপকথন লুকান",
  openInInboxCta: "ইনবক্সে খুলুন",
  viewRepairCta: "মেরামত দেখুন",
  commonAreaLabel: "কমন এরিয়া",
  unreadBadge: (count) => `${count.toLocaleString("bn-BD")}টি অপঠিত`,
  unreadLabel: "নতুন বার্তা",
  noMessagesYet: "এখনও কোনো বার্তা নেই",
  emptyTicketChatHint:
    "এই মেরামত সম্পর্কে ব্যক্তিগত বার্তা পাঠান। শুধুমাত্র আপনি ও ভবন কর্তৃপক্ষ এটি দেখতে পারবেন।",
  writeMessagePlaceholder: "বার্তা লিখুন...",
  sendCta: "পাঠান",
  sendingLabel: "পাঠানো হচ্ছে...",
  sentLabel: "পাঠানো হয়েছে",
  failedLabel: "বার্তা পাঠানো যায়নি",
  tryAgainCta: "আবার চেষ্টা করুন",
  loadEarlierCta: "আগের বার্তা দেখুন",
  loadingConversation: "কথোপকথন লোড হচ্ছে...",
  todayLabel: "আজ",
  yesterdayLabel: "গতকাল",
  workDoneQuestionTitle: "সমস্যাটি কি ঠিকমতো সমাধান হয়েছে?",
  workDoneQuestionHint:
    "কাজ ঠিকমতো শেষ হলে কেবল নিশ্চিতকরণ কোড দিন। সমস্যা থেকে গেলে সরাসরি কর্তৃপক্ষকে বার্তা দিন।",
  problemResolvedCta: "সমস্যার সমাধান হয়েছে — নিশ্চিতকরণ কোড দেখুন",
  problemNotFixedCta: "সমস্যার সমাধান হয়নি",
  problemNotFixedPrefill:
    "কাজ সম্পন্ন হিসেবে চিহ্নিত হয়েছে, কিন্তু সমস্যাটির এখনও পুরোপুরি সমাধান হয়নি। অনুগ্রহ করে আবার পরীক্ষা করুন।",
  lockedRecordChatNotice:
    "হিসাব ও অডিটের নিরাপত্তার জন্য এই মেরামত রেকর্ডটি স্থায়ীভাবে লক করা আছে। তবে পরবর্তী অনুসন্ধানের জন্য এখানে বার্তা পাঠাতে পারবেন।",
  inboxTitle: "বার্তা ও মেরামত কথোপকথন",
  inboxSubtitle:
    "মেরামতের অনুরোধ এবং সাধারণ ভবন-সংক্রান্ত মতামতের ব্যক্তিগত বার্তা।",
  searchPlaceholder: "ফ্ল্যাট, মেরামতের শিরোনাম বা বার্তা খুঁজুন...",
  filterAll: "সবগুলো",
  filterTicketChats: "মেরামত বার্তা",
  filterGeneral: "সাধারণ",
  filterOpen: "চলমান",
  filterResolved: "সমাধানকৃত",
  markResolvedCta: "সমাধান হয়েছে",
  reopenCta: "আবার খুলুন",
  resolvedThreadBanner:
    "সমাধানকৃত হিসেবে চিহ্নিত। নতুন বার্তা পাঠালে আবার চালু হবে।",
  newGeneralMessageCta: "নতুন সাধারণ বার্তা",
  noThreadsMatch: "কোনো কথোপকথন পাওয়া যায়নি।",
  selectConversationPrompt:
    "পড়তে ও উত্তর দিতে বাম দিক থেকে একটি কথোপকথন বেছে নিন।",
  ticketRefLabel: (shortId) => `মেরামত #${shortId}`,
  roleLabel: (role) => {
    const clean = role.trim().toLowerCase();
    if (clean === "admin") return "এডমিন";
    if (clean === "manager") return "ম্যানেজার";
    if (clean === "owner") return "মালিক";
    return "ভাড়াটিয়া";
  },
};

export function getTicketConversationCopy(
  lang: Language | "en" | "bn"
): TicketConversationCopy {
  return lang === "bn" ? BN_COPY : EN_COPY;
}
