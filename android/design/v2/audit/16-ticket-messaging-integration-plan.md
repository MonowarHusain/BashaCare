# 16 — Ticket-Specific Two-Way Conversation Integration Plan

## 1. Executive Summary
To provide residents and building management with transparent, persistent communication during maintenance requests, BashaCare requires a ticket-linked private chat conversation for every repair ticket.

This document establishes the Android presentation and data layer integration plan linking `FeedbackListScreen` and `FeedbackChatScreen` to individual repair tickets in Phase F1.

---

## 2. Integration Architecture & Contracts

| Component | Shared Data Structure | Integration Scope | Phase F1 Implementation Plan |
|---|---|---|---|
| **Feedback Item Model** | `FeedbackItem(id, ticketId, buildingId, senderUid, text, timestamp, unread)` | Add optional `ticketId: String?` to link conversation thread to specific ticket | Query feedback collection where `ticketId == activeTicketId` |
| **Feedback Chat Screen** | `FeedbackChatScreen(ticketId, viewModel)` | Dedicated chat composer & conversation history for specific ticket | Launch directly via "Message Management" or "Problem Not Fixed" action |
| **Feedback List Screen** | `FeedbackListScreen` | Filter threads by `ticketId` link or building-wide feedback | Display ticket title pill inside chat list item |
| **Notification Integration** | Firebase Cloud Messaging / FCM | Unread message badge on bottom navigation bar (Tab 4: Messages) | Trigger local push notification on new manager message |

---

## 3. Data Integrity & Authorization Constraints
1. **Immutable Ticket Status:** Sending a message or reporting a complaint NEVER unlocks a permanently closed ticket or alters financial ledger records.
2. **Access Authorization:** Only the ticket raiser (resident), building manager, and building admin can view or send messages on a ticket-linked conversation thread.
3. **Phase F1 Handoff:** Shared Android and Web two-way ticket messaging functionality will be implemented during Phase F1.
