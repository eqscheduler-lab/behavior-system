import { db } from "./db";
import { cases, users, staffProfiles, schools } from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";
import { sendPendingActionReminderEmail } from "./email";

export async function sendPendingReminders(): Promise<{ sent: number; errors: number; details: string[] }> {
  const details: string[] = [];
  let sent = 0;
  let errors = 0;

  try {
    const pendingCases = await db
      .select()
      .from(cases)
      .where(inArray(cases.status, ["open", "counselor_review", "pending_academic_approval"]));

    if (pendingCases.length === 0) {
      details.push("No pending cases found");
      return { sent, errors, details };
    }

    const schoolIds = [...new Set(pendingCases.map((c) => c.schoolId).filter(Boolean))] as number[];
    const schoolList = schoolIds.length > 0
      ? await db.select().from(schools).where(inArray(schools.id, schoolIds))
      : [];
    const schoolMap = new Map(schoolList.map((s) => [s.id, s]));

    for (const c of pendingCases) {
      try {
        const now = new Date();
        const createdAt = new Date(c.createdAt!);
        const daysPending = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
        const school = c.schoolId ? schoolMap.get(c.schoolId) : null;
        const schoolName = school?.name || "Unknown School";
        const caseCreatedDate = createdAt.toLocaleDateString("en-US", {
          year: "numeric", month: "long", day: "numeric",
        });

        if (c.status === "open" || c.status === "counselor_review") {
          if (!c.assignedCounselorId) {
            details.push(`Case ${c.ticketId}: No counselor assigned, skipped`);
            continue;
          }

          const [counselorUser] = await db
            .select()
            .from(users)
            .where(eq(users.id, c.assignedCounselorId));

          if (!counselorUser?.email) {
            details.push(`Case ${c.ticketId}: Counselor has no email, skipped`);
            continue;
          }

          const pendingAction = c.status === "open"
            ? "Review and take initial action on this case"
            : "Complete counselor review and submit for VP Operations approval";

          const success = await sendPendingActionReminderEmail({
            recipientEmail: counselorUser.email,
            recipientName: counselorUser.fullName || counselorUser.username,
            caseTicketId: c.ticketId,
            caseTitle: c.title,
            severity: c.severity,
            studentName: c.studentName || "Unknown Student",
            schoolName,
            pendingAction,
            daysPending,
            caseCreatedDate,
          });

          if (success) {
            sent++;
            details.push(`Case ${c.ticketId}: Reminder sent to counselor ${counselorUser.email}`);
          } else {
            errors++;
            details.push(`Case ${c.ticketId}: Failed to send reminder to ${counselorUser.email}`);
          }
        } else if (c.status === "pending_academic_approval") {
          if (!c.schoolId) {
            details.push(`Case ${c.ticketId}: No school assigned, skipped`);
            continue;
          }

          const vpProfiles = await db
            .select()
            .from(staffProfiles)
            .where(
              and(
                eq(staffProfiles.schoolId, c.schoolId),
                eq(staffProfiles.role, "vp_operations"),
                eq(staffProfiles.isActive, true)
              )
            );

          if (vpProfiles.length === 0) {
            details.push(`Case ${c.ticketId}: No VP Operations found at school, skipped`);
            continue;
          }

          const vpUserIds = vpProfiles.map((p) => p.userId);
          const vpUsers = await db
            .select()
            .from(users)
            .where(inArray(users.id, vpUserIds));

          for (const vpUser of vpUsers) {
            if (!vpUser.email) {
              details.push(`Case ${c.ticketId}: VP ${vpUser.username} has no email, skipped`);
              continue;
            }

            const success = await sendPendingActionReminderEmail({
              recipientEmail: vpUser.email,
              recipientName: vpUser.fullName || vpUser.username,
              caseTicketId: c.ticketId,
              caseTitle: c.title,
              severity: c.severity,
              studentName: c.studentName || "Unknown Student",
              schoolName,
              pendingAction: "Review and approve/reject this case (VP Operations approval)",
              daysPending,
              caseCreatedDate,
            });

            if (success) {
              sent++;
              details.push(`Case ${c.ticketId}: Reminder sent to VP Operations ${vpUser.email}`);
            } else {
              errors++;
              details.push(`Case ${c.ticketId}: Failed to send reminder to VP ${vpUser.email}`);
            }
          }
        }
      } catch (caseError) {
        errors++;
        details.push(`Case ${c.ticketId}: Error processing - ${(caseError as Error).message}`);
      }
    }
  } catch (error) {
    console.error("Error in sendPendingReminders:", error);
    details.push(`System error: ${(error as Error).message}`);
    errors++;
  }

  return { sent, errors, details };
}

let reminderInterval: NodeJS.Timeout | null = null;

export function startReminderScheduler(intervalHours = 6) {
  if (reminderInterval) {
    clearInterval(reminderInterval);
  }

  const intervalMs = intervalHours * 60 * 60 * 1000;

  console.log(`Reminder scheduler started: will check every ${intervalHours} hour(s)`);

  reminderInterval = setInterval(async () => {
    console.log("Running scheduled pending action reminders...");
    const result = await sendPendingReminders();
    console.log(`Reminder run complete: ${result.sent} sent, ${result.errors} errors`);
  }, intervalMs);
}

export function stopReminderScheduler() {
  if (reminderInterval) {
    clearInterval(reminderInterval);
    reminderInterval = null;
    console.log("Reminder scheduler stopped");
  }
}
