import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { mapFirestoreTicket, TicketRecord, toMillis } from "@/lib/exportUtils";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import {
  BuildingExpense,
  CommitteeBalanceSummary,
  formatMonthKeyLabel,
  MaintenanceSchedule,
  ServiceBill,
} from "@/types/accounting";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTakaPlain(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-US");
  return num < 0 ? `-৳ ${absFormatted}` : `৳ ${absFormatted}`;
}

function toDhakaMonthKey(ms: number): string {
  if (!ms || ms <= 0) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date(ms));
    const y = parts.find((p) => p.type === "year")?.value || "";
    const m = parts.find((p) => p.type === "month")?.value || "";
    return y && m ? `${y}-${m}` : "";
  } catch {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
}

function resolveTicketCost(t: TicketRecord): number {
  return Number(t.totalCost || t.estimatedCost || 0) || 0;
}

interface OwnerRecipient {
  uid: string;
  name: string;
  email: string;
  role: string;
  flats: string[];
}

function buildOwnerDigestHtml(params: {
  buildingName: string;
  monthLabel: string;
  recipient: OwnerRecipient;
  ownerBills: ServiceBill[];
  ownerRepairs: TicketRecord[];
  summary: CommitteeBalanceSummary;
  alerts: { title: string; dueLabel: string; overdue: boolean }[];
}): string {
  const { buildingName, monthLabel, recipient, ownerBills, ownerRepairs, summary, alerts } = params;
  const bName = escapeHtml(buildingName);
  const mLabel = escapeHtml(monthLabel);
  const ownerName = escapeHtml(recipient.name);
  const flatsText =
    recipient.flats.length > 0 ? escapeHtml(recipient.flats.join(", ")) : "Committee";

  const billRows =
    ownerBills.length === 0
      ? `<tr><td colspan="4" style="padding:10px 8px;color:#71717A;font-size:12px;">No monthly service bill generated for your flat(s) in ${mLabel}.</td></tr>`
      : ownerBills
          .map((bill) => {
            const statusColor =
              bill.status === "paid"
                ? "#16A34A"
                : bill.status === "submitted"
                ? "#D97706"
                : "#DC2626";
            const statusText =
              bill.status === "paid"
                ? `PAID (${escapeHtml(bill.paymentMethod || "Cash")}${
                    bill.trxId ? ` • ${escapeHtml(bill.trxId)}` : ""
                  })`
                : bill.status === "submitted"
                ? `PENDING VERIFICATION (${escapeHtml(bill.paymentMethod || "")} ${escapeHtml(
                    bill.trxId || ""
                  )})`
                : "UNPAID — ACTION REQUIRED";
            const payerMeta = bill.paidByName
              ? `<div style="font-size:11px;color:#71717A;">By: ${escapeHtml(bill.paidByName)}</div>`
              : "";
            return `<tr>
              <td style="padding:9px 8px;border-bottom:1px solid #F4F4F5;font-weight:700;">Flat ${escapeHtml(
                bill.flatNumber
              )}</td>
              <td style="padding:9px 8px;border-bottom:1px solid #F4F4F5;">
                <span style="font-size:11px;font-weight:700;color:${statusColor};">${statusText}</span>
                ${payerMeta}
              </td>
              <td style="padding:9px 8px;border-bottom:1px solid #F4F4F5;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(
                formatTakaPlain(bill.totalDue)
              )}</td>
            </tr>`;
          })
          .join("");

  const repairRows =
    ownerRepairs.length === 0
      ? `<p style="margin:0;font-size:12px;color:#71717A;">No locked repair bills recorded on your flat(s) in ${mLabel}.</p>`
      : `<table style="width:100%;border-collapse:collapse;font-size:12px;">
          ${ownerRepairs
            .map((t) => {
              const cost = resolveTicketCost(t);
              return `<tr>
                <td style="padding:7px 0;border-bottom:1px solid #F4F4F5;">
                  <strong>Flat ${escapeHtml(t.flatId)}</strong> — ${escapeHtml(t.title)}
                </td>
                <td style="padding:7px 0;border-bottom:1px solid #F4F4F5;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">
                  ${escapeHtml(formatTakaPlain(cost))}
                </td>
              </tr>`;
            })
            .join("")}
        </table>`;

  const alertsSection =
    alerts.length === 0
      ? ""
      : `<div style="margin-top:20px;padding:14px 16px;border-radius:10px;border:1px solid #FDE68A;background:#FFFBEB;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#B45309;margin-bottom:6px;">
            Preventive Maintenance Alerts
          </div>
          <ul style="margin:0;padding-left:16px;font-size:12px;color:#78350F;line-height:1.6;">
            ${alerts
              .map(
                (a) =>
                  `<li><strong>${escapeHtml(a.title)}</strong> — ${
                    a.overdue ? `<span style="color:#DC2626;font-weight:700;">Overdue</span>` : "Due"
                  } (${escapeHtml(a.dueLabel)})</li>`
              )
              .join("")}
          </ul>
        </div>`;

  const netColor = summary.netBalance >= 0 ? "#16A34A" : "#DC2626";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${bName} Monthly Statement (${mLabel})</title>
</head>
<body style="margin:0;padding:0;background-color:#FBFBFD;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181B;">
  <div style="max-width:600px;margin:28px auto;padding:0 16px;">
    <div style="background:#FFFFFF;border:1px solid #E4E4E7;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #E4E4E7;background:#FBFBFD;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#007AFF;">
          NRB Owner Monthly Digest • ${mLabel}
        </div>
        <div style="font-size:19px;font-weight:700;color:#18181B;margin-top:3px;">${bName}</div>
        <div style="font-size:12px;color:#71717A;margin-top:4px;">
          Prepared for <strong>${ownerName}</strong> • Assigned Unit(s): <strong>${flatsText}</strong>
        </div>
      </div>

      <div style="padding:24px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717A;margin-bottom:8px;">
          1. Your Flat Service Charge Status (${mLabel})
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;border:1px solid #E4E4E7;border-radius:8px;margin-bottom:20px;">
          <thead>
            <tr style="background:#FBFBFD;color:#71717A;text-align:left;font-size:11px;">
              <th style="padding:8px;border-bottom:1px solid #E4E4E7;">Flat</th>
              <th style="padding:8px;border-bottom:1px solid #E4E4E7;">Payment Status &amp; TrxID</th>
              <th style="padding:8px;border-bottom:1px solid #E4E4E7;text-align:right;">Total Due</th>
            </tr>
          </thead>
          <tbody>${billRows}</tbody>
        </table>

        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717A;margin-bottom:8px;">
          2. Your Flat Repair Bills (${mLabel})
        </div>
        <div style="margin-bottom:20px;padding:12px 14px;border:1px solid #E4E4E7;border-radius:8px;background:#FBFBFD;">
          ${repairRows}
        </div>

        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717A;margin-bottom:8px;">
          3. Building Committee Income vs. Expense (${mLabel})
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;border:1px solid #E4E4E7;border-radius:8px;">
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;color:#3F3F46;">Service Charge Billed (${summary.unpaidFlatsCount} unpaid flats)</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.totalServiceBilled)
            )}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;color:#16A34A;font-weight:600;">Service Charge Collected (+)</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;text-align:right;color:#16A34A;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.totalServiceCollected)
            )}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;color:#52525B;">Locked Maintenance &amp; Repairs (−)</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.totalLockedRepairs)
            )}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;color:#52525B;">Generator Diesel Log (−)</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F4F4F5;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.totalDieselCost)
            )}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #E4E4E7;color:#52525B;">Staff Salaries, Lift AMC &amp; Utilities (−)</td>
            <td style="padding:8px 12px;border-bottom:1px solid #E4E4E7;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.totalStaffAndOverheads)
            )}</td>
          </tr>
          <tr style="background:#FBFBFD;">
            <td style="padding:10px 12px;font-weight:700;font-size:13px;">Net Monthly Committee Balance</td>
            <td style="padding:10px 12px;text-align:right;font-weight:800;font-size:14px;color:${netColor};font-variant-numeric:tabular-nums;">${escapeHtml(
              formatTakaPlain(summary.netBalance)
            )}</td>
          </tr>
        </table>

        ${alertsSection}

        <div style="margin-top:22px;text-align:center;">
          <a href="https://bashacare-web.vercel.app/ledger" style="display:inline-block;background:#007AFF;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:8px;">
            Open Full Committee Ledger
          </a>
        </div>
        <div style="margin-top:16px;border-top:1px solid #E4E4E7;padding-top:12px;font-size:11px;color:#71717A;text-align:center;">
          BashaCare Building Accounting • Automated Committee Statement
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Missing or invalid Authorization Bearer token." },
        { status: 401 }
      );
    }

    const idToken = authHeader.slice("Bearer ".length).trim();
    if (!idToken) {
      return NextResponse.json({ error: "Empty Bearer token." }, { status: 401 });
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    let callerUid = "";
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      callerUid = decoded.uid;
    } catch {
      return NextResponse.json(
        { error: "Unauthorized: invalid or expired Firebase ID token." },
        { status: 401 }
      );
    }

    let body: {
      buildingId?: string;
      monthKey?: string;
      dryRun?: boolean;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const buildingId = String(body.buildingId || "").trim();
    const monthKey = String(body.monthKey || "").trim();
    const dryRun = body.dryRun === true;

    if (!buildingId || !/^\d{4}-\d{2}$/.test(monthKey)) {
      return NextResponse.json(
        { error: "buildingId and valid monthKey (YYYY-MM) are required." },
        { status: 400 }
      );
    }

    // Verify caller is approved Admin (403 for manager/owner/tenant)
    const callerSnap = await adminDb.collection("users").doc(callerUid).get();
    if (!callerSnap.exists) {
      return NextResponse.json({ error: "Caller user profile not found." }, { status: 403 });
    }
    const callerData = callerSnap.data() || {};
    const callerMem = callerData.memberships?.[buildingId];
    if (!callerMem || callerMem.status !== "approved") {
      return NextResponse.json(
        { error: "Forbidden: not an approved member of this building." },
        { status: 403 }
      );
    }

    const { isAdmin } = getRoleFlags(callerMem.role, callerMem.isFoundingOwner);
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: only Building Committee Admins can send NRB Monthly Digests." },
        { status: 403 }
      );
    }

    const senderName = String(
      callerData.fullName || callerData.username || callerData.email || "Committee Admin"
    );

    const [buildingSnap, membersSnap, billsSnap, ticketsSnap, expensesSnap, schedulesSnap] =
      await Promise.all([
        adminDb.collection("buildings").doc(buildingId).get(),
        adminDb
          .collection("users")
          .where(`memberships.${buildingId}.status`, "==", "approved")
          .get(),
        adminDb
          .collection("service_bills")
          .where("buildingId", "==", buildingId)
          .where("monthKey", "==", monthKey)
          .get(),
        adminDb.collection("tickets").where("buildingId", "==", buildingId).get(),
        adminDb
          .collection("building_expenses")
          .where("buildingId", "==", buildingId)
          .where("monthKey", "==", monthKey)
          .get(),
        adminDb
          .collection("maintenance_schedules")
          .where("buildingId", "==", buildingId)
          .get(),
      ]);

    const buildingName = String(
      buildingSnap.data()?.buildingName || callerMem.buildingName || "BashaCare Building"
    );

    // Collect owners & admins with valid emails
    const recipients: OwnerRecipient[] = [];
    const seenEmails = new Set<string>();
    membersSnap.forEach((d) => {
      const u = d.data();
      const mem = u.memberships?.[buildingId];
      if (!mem) return;
      const flags = getRoleFlags(mem.role, mem.isFoundingOwner);
      if (flags.normalizedRole !== "owner" && !flags.isAdmin) return;

      const email = String(u.email || "").trim().toLowerCase();
      if (!email || seenEmails.has(email)) return;
      seenEmails.add(email);

      const flats = getAssignedFlats(mem).filter(
        (f) => f && f.toUpperCase() !== "OFFICE" && f.toUpperCase() !== "COMMON"
      );

      recipients.push({
        uid: d.id,
        name: String(u.fullName || u.username || email.split("@")[0]),
        email,
        role: flags.normalizedRole,
        flats,
      });
    });

    const bills: ServiceBill[] = [];
    billsSnap.forEach((d) => {
      const data = d.data() as ServiceBill;
      bills.push({ ...data, id: d.id });
    });

    const lockedRepairsInMonth: TicketRecord[] = [];
    ticketsSnap.forEach((d) => {
      const t = mapFirestoreTicket(d.id, d.data() as Record<string, unknown>);
      const isFinalized = t.isLocked || t.status === "completed";
      if (!isFinalized) return;
      const refMs = toMillis(t.completedAt) || toMillis(t.createdAt);
      if (toDhakaMonthKey(refMs) === monthKey) {
        lockedRepairsInMonth.push(t);
      }
    });

    const expenses: BuildingExpense[] = [];
    expensesSnap.forEach((d) => {
      const data = d.data() as BuildingExpense;
      expenses.push({ ...data, id: d.id });
    });

    const nowMs = Date.now();
    const soonThresholdMs = nowMs + 14 * 24 * 60 * 60 * 1000;
    const alerts: { title: string; dueLabel: string; overdue: boolean }[] = [];
    schedulesSnap.forEach((d) => {
      const sched = d.data() as MaintenanceSchedule;
      if (!sched.nextDueAt) return;
      if (sched.nextDueAt <= soonThresholdMs) {
        alerts.push({
          title: sched.title,
          overdue: sched.nextDueAt < nowMs,
          dueLabel: new Date(sched.nextDueAt).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
        });
      }
    });

    // Committee balance sheet math
    const totalServiceBilled = bills.reduce((sum, b) => sum + (Number(b.totalDue) || 0), 0);
    const totalServiceCollected = bills
      .filter((b) => b.status === "paid")
      .reduce((sum, b) => sum + (Number(b.totalDue) || 0), 0);
    const unpaidFlatsCount = bills.filter((b) => b.status !== "paid").length;

    const totalLockedRepairs = lockedRepairsInMonth.reduce(
      (sum, t) => sum + resolveTicketCost(t),
      0
    );
    const totalDieselCost = expenses
      .filter((e) => e.type === "diesel")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const totalStaffAndOverheads = expenses
      .filter((e) => e.type !== "diesel")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const totalExpenses = totalLockedRepairs + totalDieselCost + totalStaffAndOverheads;
    const netBalance = totalServiceCollected - totalExpenses;

    const summary: CommitteeBalanceSummary = {
      monthKey,
      totalServiceBilled,
      totalServiceCollected,
      unpaidFlatsCount,
      totalLockedRepairs,
      totalDieselCost,
      totalStaffAndOverheads,
      totalExpenses,
      netBalance,
    };

    const monthLabel = formatMonthKeyLabel(monthKey, "en");
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "BashaCare <no-reply@mail.mono.bro.bd>";

    const renderedPayloads = recipients.map((rec) => {
      const upperFlats = new Set(rec.flats.map((f) => f.trim().toUpperCase()));
      const ownerBills = bills.filter((b) =>
        upperFlats.has((b.flatNumber || "").trim().toUpperCase())
      );
      const ownerRepairs = lockedRepairsInMonth.filter(
        (t) =>
          t.scope !== "common" &&
          upperFlats.has((t.flatId || "").trim().toUpperCase())
      );

      return {
        from: fromEmail,
        to: rec.email,
        subject: `[${buildingName}] Monthly Account Statement — ${monthLabel}`,
        html: buildOwnerDigestHtml({
          buildingName,
          monthLabel,
          recipient: rec,
          ownerBills,
          ownerRepairs,
          summary,
          alerts,
        }),
      };
    });

    if (dryRun) {
      const sampleRecipient: OwnerRecipient = recipients[0] || {
        uid: "sample",
        name: "Flat Owner",
        email: "",
        role: "owner",
        flats: [],
      };
      const sampleHtml =
        renderedPayloads[0]?.html ||
        buildOwnerDigestHtml({
          buildingName,
          monthLabel,
          recipient: sampleRecipient,
          ownerBills: bills.slice(0, 2),
          ownerRepairs: lockedRepairsInMonth.slice(0, 2),
          summary,
          alerts,
        });

      return NextResponse.json({
        dryRun: true,
        recipientCount: recipients.length,
        recipients: recipients.map((r) => ({
          name: r.name,
          email: r.email,
          flats: r.flats,
        })),
        summary,
        sampleHtml,
      });
    }

    if (recipients.length === 0) {
      return NextResponse.json(
        { error: "No approved flat owners or admins with an email address found in this building." },
        { status: 400 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: "Email delivery is not configured (missing RESEND_API_KEY)." },
        { status: 503 }
      );
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const CHUNK_SIZE = 100;
    for (let i = 0; i < renderedPayloads.length; i += CHUNK_SIZE) {
      const chunk = renderedPayloads.slice(i, i + CHUNK_SIZE);
      const batchResult = await resend.batch.send(chunk);
      if (batchResult.error) {
        return NextResponse.json(
          {
            error: `Resend batch dispatch failed: ${batchResult.error.message}`,
          },
          { status: 502 }
        );
      }
    }

    const sentAt = Date.now();
    const logId = `${buildingId}_${monthKey}_${sentAt}`;
    await adminDb.collection("digest_logs").doc(logId).set({
      id: logId,
      buildingId,
      monthKey,
      recipientCount: recipients.length,
      sentByUid: callerUid,
      sentByName: senderName,
      sentAt,
      summary,
    });

    return NextResponse.json({
      status: "sent",
      recipientCount: recipients.length,
      sentAt,
      summary,
    });
  } catch (err: unknown) {
    console.error("send-monthly-digest error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to dispatch monthly digest." },
      { status: 500 }
    );
  }
}
