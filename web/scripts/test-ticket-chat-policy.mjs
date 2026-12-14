import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const requireFromWeb = createRequire(path.join(webRoot, "package.json"));
const ts = requireFromWeb("typescript");

function loadTsModule(relPath, mocks = {}) {
  const fullPath = path.join(webRoot, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const customRequire = (specifier) => {
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    return requireFromWeb(specifier);
  };
  const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`;
  const compiledFn = vm.runInThisContext(wrapped, { filename: fullPath });
  compiledFn(mod.exports, customRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const constants = loadTsModule("src/lib/constants.ts");
const domainMath = loadTsModule("src/lib/domainMath.ts", {
  "@/lib/constants": constants,
  "@/types/accounting": {},
});
const rbac = loadTsModule("src/lib/rbac.ts", {
  "@/lib/constants": constants,
  "@/lib/domainMath": domainMath,
});
const policy = loadTsModule("src/lib/ticketConversationPolicy.ts", {
  "@/lib/rbac": rbac,
  "@/types/feedback": {},
});
const clientHelpers = loadTsModule("src/lib/ticketConversationClient.ts", {
  "firebase/firestore": {},
  "@/lib/rbac": rbac,
  "@/lib/ticketConversationPolicy": policy,
  "@/types/feedback": {},
});

const MOVE_IN = 1_760_000_000_000;

test("getTicketConversationId formats deterministic ticket_<id> document key", () => {
  assert.equal(policy.getTicketConversationId("tk_101"), "ticket_tk_101");
  assert.equal(policy.getTicketConversationId("  tk_101  "), "ticket_tk_101");
  assert.equal(policy.getTicketConversationId(""), "");
});

test("canAccessTicketConversation enforces proxy flat, common isolation, move-in cutoff, and former-flat exclusion", () => {
  const proxyFlatTicket = {
    buildingId: "bldg_1",
    flatId: "2A",
    scope: "flat",
    createdBy: "mgr_uid",
    createdAt: MOVE_IN + 10_000,
  };
  const oldFlatTicket = {
    buildingId: "bldg_1",
    flatId: "2A",
    scope: "flat",
    createdBy: "owner_2a",
    createdAt: MOVE_IN - 10_000,
  };
  const commonTicket = {
    buildingId: "bldg_1",
    flatId: "COMMON",
    scope: "common",
    createdBy: "owner_2a",
    createdAt: MOVE_IN + 10_000,
  };

  // Approved owner of 2A can chat on proxy-created flat 2A ticket
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "owner_2a",
      membership: { status: "approved", role: "owner", flatIds: ["2A", "2B"] },
      ticket: proxyFlatTicket,
    }).allowed,
    true
  );

  // Approved multi-flat owner can chat on 2B/2A, denied on 3C
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "owner_3c",
      membership: { status: "approved", role: "owner", flatId: "3C" },
      ticket: proxyFlatTicket,
    }).allowed,
    false
  );

  // Former tenant reassigned from 2A to 4C cannot chat on 2A even if listed in participantUids
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "former_2a",
      membership: {
        status: "approved",
        role: "tenant",
        flatId: "4C",
        tenantMoveInDate: MOVE_IN,
      },
      ticket: proxyFlatTicket,
      threadParticipantUids: ["former_2a"],
    }).allowed,
    false
  );

  // Tenant post-move-in allowed; pre-move-in denied
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "tenant_2a",
      membership: {
        status: "approved",
        role: "tenant",
        flatId: "2A",
        tenantMoveInDate: MOVE_IN,
      },
      ticket: proxyFlatTicket,
    }).allowed,
    true
  );
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "tenant_2a",
      membership: {
        status: "approved",
        role: "tenant",
        flatId: "2A",
        tenantMoveInDate: MOVE_IN,
      },
      ticket: oldFlatTicket,
    }).allowed,
    false
  );

  // Common-area ticket: creator + manager/admin allowed, unrelated building resident denied
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "owner_2a",
      membership: { status: "approved", role: "owner", flatId: "2A" },
      ticket: commonTicket,
    }).allowed,
    true
  );
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "owner_3b",
      membership: { status: "approved", role: "owner", flatId: "3B" },
      ticket: commonTicket,
    }).allowed,
    false
  );
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "mgr_uid",
      membership: { status: "approved", role: "manager", flatId: "OFFICE" },
      ticket: commonTicket,
    }).allowed,
    true
  );

  // Pending or removed membership strictly denied
  assert.equal(
    policy.canAccessTicketConversation({
      callerUid: "owner_2a",
      membership: { status: "pending", role: "owner", flatId: "2A" },
      ticket: proxyFlatTicket,
    }).allowed,
    false
  );
});

test("isFeedbackThreadUnreadForUser isolates peer manager/admin read state via readAtByUid", () => {
  const threadAfterResidentMsg = {
    lastMessageAt: 2000,
    lastSenderUid: "owner_2a",
    unreadByAdmin: true,
    unreadByResident: false,
    readAtByUid: { owner_2a: 2000, mgr_uid: 2000 },
  };

  // Resident sent the latest message -> not unread for sender
  assert.equal(
    policy.isFeedbackThreadUnreadForUser(threadAfterResidentMsg, "owner_2a", false),
    false
  );
  // Manager has read at 2000 -> cleared ONLY for mgr_uid
  assert.equal(
    policy.isFeedbackThreadUnreadForUser(threadAfterResidentMsg, "mgr_uid", true),
    false
  );
  // Admin has NOT read yet -> STILL unread for admin_uid
  assert.equal(
    policy.isFeedbackThreadUnreadForUser(threadAfterResidentMsg, "admin_uid", true),
    true
  );
});

test("mergeMessagesWithOptimistic deduplicates retried clientMessageId entries cleanly", () => {
  const server = [
    {
      id: "m_1",
      clientMessageId: "m_1",
      senderUid: "mgr_uid",
      senderName: "Manager",
      senderRole: "manager",
      text: "On our way",
      createdAt: 1000,
      localStatus: "sent",
    },
    {
      id: "msg_retry_1",
      clientMessageId: "msg_retry_1",
      senderUid: "owner_2a",
      senderName: "Owner",
      senderRole: "owner",
      text: "Thanks!",
      createdAt: 2005,
      localStatus: "sent",
    },
  ];
  const local = [
    {
      id: "msg_retry_1",
      clientMessageId: "msg_retry_1",
      senderUid: "owner_2a",
      senderName: "Owner",
      senderRole: "owner",
      text: "Thanks!",
      createdAt: 2000,
      localStatus: "sending",
    },
    {
      id: "msg_failed_2",
      clientMessageId: "msg_failed_2",
      senderUid: "owner_2a",
      senderName: "Owner",
      senderRole: "owner",
      text: "Offline note",
      createdAt: 3000,
      localStatus: "failed",
    },
  ];

  const merged = clientHelpers.mergeMessagesWithOptimistic(server, local);
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((m) => m.id),
    ["m_1", "msg_retry_1", "msg_failed_2"]
  );
  assert.equal(merged[1].localStatus, "sent");
  assert.equal(merged[2].localStatus, "failed");
});

test("ticket conversation backend & client helpers never mutate tickets collection documents", () => {
  const serverSrc = fs.readFileSync(
    path.join(webRoot, "src/lib/ticketConversationServer.ts"),
    "utf8"
  );
  const clientSrc = fs.readFileSync(
    path.join(webRoot, "src/lib/ticketConversationClient.ts"),
    "utf8"
  );

  // Server helper only reads tickets (.get()), never calls set/update/delete on tickets
  assert.equal(/collection\(["']tickets["']\)\.doc\([^)]+\)\.(set|update|delete)/.test(serverSrc), false);
  // Client helper never imports or targets tickets collection writes
  assert.equal(/doc\([^,]+,\s*["']tickets["']/.test(clientSrc), false);
});
