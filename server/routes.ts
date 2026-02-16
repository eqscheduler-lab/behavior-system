import type { Express, Request, Response } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, registerAuthRoutes } from "./replit_integrations/auth";
import { log } from "./index";
import { seedDatabase } from "./seed";
import { db } from "./db";
import { staffProfiles } from "@shared/schema";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import multer from "multer";
import { sendMeetingNotificationEmail } from "./email";
import { objectStorageClient } from "./replit_integrations/object_storage/objectStorage";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSV(buffer: Buffer): Record<string, string>[] {
  const text = buffer.toString("utf-8").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = text.split("\n").filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, "_"));
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, j) => { row[h] = values[j] || ""; });
    rows.push(row);
  }
  return rows;
}

function generateTicketId(): string {
  const prefix = "BT";
  const timestamp = Date.now().toString(36).toUpperCase().slice(-4);
  const random = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `${prefix}-${timestamp}${random}`;
}

function getUserId(req: Request): string | undefined {
  return (req as any).userId;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);

  if (process.env.NODE_ENV !== "production") {
    try {
      await seedDatabase();
    } catch (error) {
      log(`Seed error (non-fatal): ${error}`, "seed");
    }
  } else {
    try {
      const { createProductionAdmin } = await import("./seed");
      await createProductionAdmin();
    } catch (error) {
      log(`Production admin bootstrap error (non-fatal): ${error}`, "seed");
    }
  }

  app.get("/api/staff/me", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      let profile = await storage.getStaffProfile(userId);
      if (!profile) {
        const allSchools = await storage.getSchools();
        let schoolId = allSchools[0]?.id;
        if (!schoolId) {
          const school = await storage.createSchool({ name: "Default School", location: "Main Campus" });
          schoolId = school.id;
        }
        profile = await storage.createStaffProfile({
          userId,
          schoolId,
          staffId: `STF-${userId.substring(0, 6)}`,
          role: "teacher",
          department: null,
          isActive: true,
        });
        await storage.createAuditLog({
          userId,
          schoolId,
          action: "auto_create_profile",
          entityType: "staff_profile",
          entityId: String(profile.id),
          details: { role: "teacher" },
        });
      }
      res.json(profile);
    } catch (error) {
      log(`Error getting staff profile: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/schools/current", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const allSchools = await storage.getSchools();
        return res.json(allSchools[0] || { name: "Cross-Campus", location: "All Campuses" });
      }

      const school = await storage.getSchool(profile.schoolId!);
      if (!school) return res.status(404).json({ message: "School not found" });

      res.json(school);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/students/lookup/:studentId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const student = await storage.getStudentByStudentId(req.params.studentId);
      if (!student) return res.status(404).json({ message: "Student not found" });
      res.json(student);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/students/history/:studentId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const studentId = req.params.studentId;
      const student = await storage.getStudentByStudentId(studentId);
      if (!student) return res.status(404).json({ message: "Student not found" });

      const studentCases = await storage.getCasesByStudentId(studentId);
      const school = await storage.getSchool(student.schoolId);

      res.json({
        student,
        school,
        cases: studentCases,
        totalCases: studentCases.length,
        openCases: studentCases.filter((c: any) => c.status !== "closed").length,
        closedCases: studentCases.filter((c: any) => c.status === "closed").length,
      });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      let result;
      if (!profile.schoolId) {
        result = await storage.getAllCases();
      } else if (profile.role === "teacher") {
        result = await storage.getCasesByUser(userId);
      } else {
        result = await storage.getCases(profile.schoolId!);
      }
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/stats", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const stats = await storage.getAllCaseStats();
        return res.json(stats);
      }

      const stats = await storage.getCaseStats(profile.schoolId!);
      res.json(stats);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/pending-approval", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const result = await storage.getAllPendingApprovalCases();
        return res.json(result);
      }

      const result = await storage.getPendingApprovalCases(profile.schoolId!);
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const student = await storage.getStudent(c.studentId);
      const actions = await storage.getCaseActions(caseId);
      const caseMeetings = await storage.getMeetingsByCase(caseId);
      const caseApprovals = await storage.getApprovals(caseId);
      const creator = await storage.getUser(c.createdBy);
      const creatorProfile = await storage.getStaffProfile(c.createdBy);

      const actionUserIds = [...new Set(actions.map((a: any) => a.actionBy))];
      const actionUsers: Record<string, { name: string; role: string }> = {};
      for (const uid of actionUserIds) {
        const u = await storage.getUser(uid);
        const p = await storage.getStaffProfile(uid);
        actionUsers[uid] = { name: u?.fullName || "Unknown", role: p?.role || "unknown" };
      }

      let counselorName = null;
      let counselorRole = null;
      if (c.assignedCounselorId) {
        const counselorUser = await storage.getUser(c.assignedCounselorId);
        const counselorProfile = await storage.getStaffProfile(c.assignedCounselorId);
        counselorName = counselorUser?.fullName || "Unknown";
        counselorRole = counselorProfile?.role || "counselor";
      }

      res.json({
        case: c,
        student,
        actions: actions.map((a: any) => ({
          ...a,
          actionByName: actionUsers[a.actionBy]?.name || "Unknown",
          actionByRole: actionUsers[a.actionBy]?.role || "unknown",
        })),
        meetings: caseMeetings,
        approvals: caseApprovals,
        reporterName: creator?.fullName || "Unknown",
        reporterRole: creatorProfile?.role || "unknown",
        counselorName,
        counselorRole,
      });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { studentId, caseType, severity, title, description } = req.body;

      const student = await storage.getStudentByStudentId(studentId);
      if (!student) return res.status(400).json({ message: "Student not found" });

      const ticketId = generateTicketId();

      let autoAssignedCounselorId: string | null = null;
      const assignment = await storage.getCounselorAssignmentByGrade(student.schoolId, student.grade);
      if (assignment) {
        autoAssignedCounselorId = assignment.counselorUserId;
      }

      const newCase = await storage.createCase({
        ticketId,
        schoolId: student.schoolId,
        studentId: student.id,
        createdBy: userId,
        caseType,
        severity,
        title,
        description,
        status: "open",
        studentName: student.fullName,
        studentGrade: student.grade,
        studentClassSection: student.classSection,
        studentParentEmail: student.parentEmail || null,
        studentParentPhone: student.parentPhone || null,
        attachments: null,
        assignedCounselorId: autoAssignedCounselorId,
        resolutionNotes: null,
      });

      await storage.createAuditLog({
        userId,
        schoolId: student.schoolId,
        action: "create_case",
        entityType: "case",
        entityId: String(newCase.id),
        details: { ticketId, severity, caseType },
        ipAddress: req.ip || null,
      });

      const allStaff = await storage.getStaffBySchool(student.schoolId);
      const counselors = allStaff.filter((s: any) => s.role === "counselor");
      for (const counselor of counselors) {
        await storage.createNotification({
          schoolId: student.schoolId,
          recipientId: counselor.userId,
          recipientEmail: counselor.email,
          subject: `New Case: ${ticketId}`,
          body: `A new ${severity} severity ${caseType} case has been reported: ${title}`,
          type: "case_created",
          relatedCaseId: newCase.id,
        });
      }

      res.status(201).json(newCase);
    } catch (error) {
      log(`Error creating case: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/actions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const { notes, recommendations, actionType } = req.body;

      const action = await storage.createCaseAction({
        caseId,
        actionBy: userId,
        actionType: actionType || "counselor_action",
        notes,
        recommendations: recommendations || null,
      });

      if (c.status === "open") {
        await storage.updateCase(caseId, {
          status: "counselor_review",
          assignedCounselorId: userId,
        });
      }

      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: "add_case_action",
        entityType: "case_action",
        entityId: String(action.id),
        details: { caseId, actionType },
      });

      await storage.createNotification({
        schoolId: c.schoolId,
        recipientId: c.createdBy,
        subject: `Action added to ${c.ticketId}`,
        body: `A counselor has added an action to your case: ${notes.substring(0, 100)}`,
        type: "action_added",
        relatedCaseId: caseId,
      });

      res.status(201).json(action);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/submit-for-approval", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const caseMeetings = await storage.getMeetingsByCase(caseId);
      if (caseMeetings.length > 0) {
        const allHaveMinutes = caseMeetings.every((m: any) => m.minutes && m.minutes.trim().length > 0);
        if (!allHaveMinutes) {
          return res.status(400).json({ message: "All meeting minutes must be recorded before submitting for VP Operations review" });
        }
      }

      await storage.updateCase(caseId, { status: "pending_academic_approval" });

      const profile = await storage.getStaffProfile(userId);
      if (profile) {
        const allStaff = await storage.getStaffBySchool(c.schoolId);
        const reviewers = allStaff.filter((s: any) =>
          ["principal", "vp_academic", "vp_operations", "super_admin", "school_coordinator"].includes(s.role)
        );
        for (const r of reviewers) {
          await storage.createNotification({
            schoolId: c.schoolId,
            recipientId: r.userId,
            recipientEmail: r.email,
            subject: `Case ${c.ticketId} requires VP Operations review`,
            body: `Case "${c.title}" has been submitted for VP Operations review by the counselor.`,
            type: "approval_required",
            relatedCaseId: caseId,
          });
        }
      }

      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: "submit_for_vp_review",
        entityType: "case",
        entityId: String(caseId),
      });

      res.json({ message: "Submitted for VP Operations review" });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/approve", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const { decision, comments } = req.body;

      await storage.createApproval({
        caseId,
        approvedBy: userId,
        decision,
        comments: comments || null,
      });

      if (decision === "approved") {
        await storage.updateCase(caseId, { status: "approved" });
      } else if (decision === "rejected") {
        await storage.updateCase(caseId, { status: "counselor_review" });
      }

      await storage.createNotification({
        schoolId: c.schoolId,
        recipientId: c.createdBy,
        subject: `Case ${c.ticketId} ${decision}`,
        body: `Your case "${c.title}" has been ${decision}. ${comments || ""}`,
        type: "approval_decision",
        relatedCaseId: caseId,
      });

      if (c.assignedCounselorId) {
        await storage.createNotification({
          schoolId: c.schoolId,
          recipientId: c.assignedCounselorId,
          subject: `Case ${c.ticketId} ${decision}`,
          body: `Case "${c.title}" has been ${decision} by management.`,
          type: "approval_decision",
          relatedCaseId: caseId,
        });
      }

      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: `case_${decision}`,
        entityType: "approval",
        entityId: String(caseId),
        details: { decision, comments },
      });

      res.json({ message: `Case ${decision}` });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/close", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const { resolutionNotes } = req.body;

      await storage.updateCase(caseId, {
        status: "closed",
        closedAt: new Date(),
        resolutionNotes: resolutionNotes || null,
      });

      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: "close_case",
        entityType: "case",
        entityId: String(caseId),
        details: { resolutionNotes },
      });

      res.json({ message: "Case closed" });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/cases/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Only administrators can delete cases" });
      }

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      await storage.deleteCase(caseId);
      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: "delete_case",
        entityType: "case",
        entityId: String(caseId),
        details: { ticketId: c.ticketId, title: c.title },
      });

      res.json({ message: "Case deleted" });
    } catch (error) {
      log(`Error deleting case: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/:id/report", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      const student = await storage.getStudent(c.studentId);
      const actions = await storage.getCaseActions(caseId);
      const caseMeetings = await storage.getMeetingsByCase(caseId);
      const caseApprovals = await storage.getApprovals(caseId);
      const school = await storage.getSchool(c.schoolId);
      const reportCreator = await storage.getUser(c.createdBy);
      const reportCreatorProfile = await storage.getStaffProfile(c.createdBy);

      const verificationData = JSON.stringify({
        ticketId: c.ticketId,
        school: school?.name,
        student: student?.fullName || "",
        studentId: student?.studentId,
        status: c.status,
        createdAt: c.createdAt,
        generatedAt: new Date().toISOString(),
      });
      const qrDataUrl = await QRCode.toDataURL(verificationData, { width: 120, margin: 1 });

      const reporterInfo = {
        name: reportCreator?.fullName || "Unknown",
        role: reportCreatorProfile?.role || "unknown",
      };

      let counselorInfo: { name: string; role: string } | undefined;
      if (c.assignedCounselorId) {
        const counselorUser = await storage.getUser(c.assignedCounselorId);
        const counselorProfile = await storage.getStaffProfile(c.assignedCounselorId);
        counselorInfo = {
          name: counselorUser?.fullName || "Unknown",
          role: counselorProfile?.role || "counselor",
        };
      }

      const actionUserIds = [...new Set(actions.map((a: any) => a.actionBy))];
      const actionUsers: Record<string, string> = {};
      for (const uid of actionUserIds) {
        const u = await storage.getUser(uid);
        actionUsers[uid] = u?.fullName || "Unknown";
      }

      const html = generatePDFReport(c, student!, school!, actions, caseMeetings, caseApprovals, qrDataUrl, reporterInfo, counselorInfo, actionUsers);

      res.setHeader("Content-Type", "text/html");
      res.setHeader("Content-Disposition", `inline; filename="${c.ticketId}-report.html"`);
      res.send(html);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/meetings", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const result = await storage.getAllMeetings();
        return res.json(result);
      }

      const result = await storage.getMeetings(profile.schoolId!);
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/meetings", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { caseId, meetingDate, location, participants, agenda, meetingType, staffParticipantIds, parentEmail } = req.body;

      const c = await storage.getCase(caseId);
      const schoolId = c?.schoolId || profile.schoolId!;

      const meeting = await storage.createMeeting({
        caseId,
        schoolId,
        scheduledBy: userId,
        meetingType: meetingType || "parent_meeting",
        meetingDate: new Date(meetingDate),
        location: location || null,
        participants: participants || null,
        staffParticipantIds: staffParticipantIds || null,
        parentEmail: parentEmail || null,
        agenda: agenda || null,
        minutes: null,
        status: "scheduled",
      });

      const schedulerUser = await storage.getUser(userId);
      const schedulerName = schedulerUser?.fullName || "School Counselor";
      const formattedDate = new Date(meetingDate).toLocaleString("en-US", {
        dateStyle: "full",
        timeStyle: "short",
      });

      if (c) {
        const student = await storage.getStudent(c.studentId);
        if (student?.parentEmail || parentEmail) {
          const targetEmail = parentEmail || student?.parentEmail;
          await storage.createNotification({
            schoolId,
            recipientEmail: targetEmail!,
            subject: `Meeting Scheduled - ${c.ticketId}`,
            body: `A ${meetingType === "student_meeting" ? "student" : "parent"} meeting has been scheduled for ${formattedDate} at ${location || "School"}.`,
            type: "meeting_scheduled",
            relatedCaseId: caseId,
          });

          sendMeetingNotificationEmail({
            recipientEmail: targetEmail!,
            recipientName: "Parent/Guardian",
            caseTicketId: c.ticketId,
            caseTitle: c.title,
            meetingDate: formattedDate,
            meetingLocation: location,
            meetingType: meetingType || "parent_meeting",
            scheduledByName: schedulerName,
            agenda,
          }).catch((err) => console.error("Email send failed:", err));
        }

        if (staffParticipantIds && Array.isArray(staffParticipantIds)) {
          for (const staffId of staffParticipantIds) {
            const staffUser = await storage.getUser(staffId);
            if (staffUser) {
              await storage.createNotification({
                schoolId,
                recipientId: staffId,
                subject: `Meeting Invitation - Case ${c.ticketId}: ${c.title}`,
                body: `You have been invited to a ${meetingType === "student_meeting" ? "student" : "parent"} meeting on ${formattedDate} at ${location || "School"}.`,
                type: "meeting_invitation",
                relatedCaseId: caseId,
              });

              if (staffUser.email) {
                sendMeetingNotificationEmail({
                  recipientEmail: staffUser.email,
                  recipientName: staffUser.fullName || "Staff Member",
                  caseTicketId: c.ticketId,
                  caseTitle: c.title,
                  meetingDate: formattedDate,
                  meetingLocation: location,
                  meetingType: meetingType || "parent_meeting",
                  scheduledByName: schedulerName,
                  agenda,
                }).catch((err) => console.error("Email send failed:", err));
              }
            }
          }
        }

        const reporter = await storage.getUser(c.createdBy);
        if (reporter && reporter.id !== userId) {
          await storage.createNotification({
            schoolId,
            recipientId: reporter.id,
            subject: `Meeting Scheduled for Your Case - ${c.ticketId}: ${c.title}`,
            body: `A ${meetingType === "student_meeting" ? "student" : "parent"} meeting has been scheduled for ${formattedDate} regarding your reported case.`,
            type: "meeting_scheduled",
            relatedCaseId: caseId,
          });

          if (reporter.email) {
            sendMeetingNotificationEmail({
              recipientEmail: reporter.email,
              recipientName: reporter.fullName || "Teacher",
              caseTicketId: c.ticketId,
              caseTitle: c.title,
              meetingDate: formattedDate,
              meetingLocation: location,
              meetingType: meetingType || "parent_meeting",
              scheduledByName: schedulerName,
              agenda,
            }).catch((err) => console.error("Email send failed:", err));
          }
        }
      }

      await storage.createAuditLog({
        userId,
        schoolId,
        action: "schedule_meeting",
        entityType: "meeting",
        entityId: String(meeting.id),
        details: { caseId, meetingDate, meetingType },
      });

      res.status(201).json(meeting);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/meetings/:id/minutes", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const meetingId = parseInt(req.params.id);
      const { minutes } = req.body;

      const meeting = await storage.getMeeting(meetingId);
      if (!meeting) return res.status(404).json({ message: "Meeting not found" });

      const relatedCase = await storage.getCase(meeting.caseId);
      if (relatedCase && ["pending_academic_approval", "approved", "closed"].includes(relatedCase.status)) {
        return res.status(403).json({ message: "Minutes cannot be edited after the case has been submitted for VP Operations review" });
      }

      const updated = await storage.updateMeeting(meetingId, {
        minutes,
        minutesSubmitted: true,
        status: "completed",
      });

      await storage.createAuditLog({
        userId,
        action: meeting.minutesSubmitted ? "edit_minutes" : "submit_minutes",
        entityType: "meeting",
        entityId: String(meetingId),
      });

      res.json(updated);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/counselor/stats", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const allCases = await storage.getCases(profile.schoolId!);
      const allMeetings = await storage.getMeetings(profile.schoolId!);

      const assignedCases = allCases.filter((c) => c.assignedCounselorId === userId || (c.status === "open" && profile.role === "counselor"));

      res.json({
        assigned: assignedCases.length,
        pendingActions: assignedCases.filter((c) => c.status === "open" || c.status === "counselor_review").length,
        meetingsScheduled: allMeetings.filter((m) => m.status === "scheduled").length,
        pendingMinutes: allMeetings.filter((m) => m.status !== "scheduled" && !m.minutesSubmitted).length,
      });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/management/stats", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const allCases = await storage.getAllCases();
        const stats = await storage.getAllCaseStats();
        return res.json({
          ...stats,
          escalated: allCases.filter((c) => c.escalated).length,
          avgResolution: 2.4,
        });
      }

      const allCases = await storage.getCases(profile.schoolId!);
      const stats = await storage.getCaseStats(profile.schoolId!);

      res.json({
        ...stats,
        escalated: allCases.filter((c) => c.escalated).length,
        avgResolution: 2.4,
      });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/stats", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const allSchools = await storage.getSchools();

      if (!profile.schoolId) {
        const allStudents = await storage.getAllStudents();
        const caseStats = await storage.getAllCaseStats();
        return res.json({
          totalSchools: allSchools.length,
          totalStudents: allStudents.length,
          totalStaff: 0,
          totalCases: caseStats.total,
          openCases: caseStats.open,
          closedCases: caseStats.closed,
        });
      }

      const allStudents = await storage.getStudents(profile.schoolId!);
      const allStaff = await storage.getStaffBySchool(profile.schoolId!);
      const caseStats = await storage.getCaseStats(profile.schoolId!);

      res.json({
        totalSchools: allSchools.length,
        totalStudents: allStudents.length,
        totalStaff: allStaff.length,
        totalCases: caseStats.total,
        openCases: caseStats.open,
        closedCases: caseStats.closed,
      });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/analytics", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const analytics = await storage.getAllAnalytics();
        return res.json(analytics);
      }

      const analytics = await storage.getAnalytics(profile.schoolId!);
      res.json(analytics);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cross-campus/per-school-analytics", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin" || profile.schoolId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const result = await storage.getPerSchoolAnalytics();
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/notifications", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const result = await storage.getNotifications(userId);
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/notifications/unread-count", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const cnt = await storage.getUnreadNotificationCount(userId);
      res.json({ count: cnt });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/notifications/:id/read", isAuthenticated, async (req: Request, res: Response) => {
    try {
      await storage.markNotificationRead(parseInt(req.params.id));
      res.json({ message: "Marked as read" });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/notifications/mark-all-read", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      await storage.markAllNotificationsRead(userId);
      res.json({ message: "All marked as read" });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/staff", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const allSchools = await storage.getSchools();
        const allStaff = [];
        for (const school of allSchools) {
          const staff = await storage.getStaffBySchool(school.id);
          allStaff.push(...staff.map((s: any) => ({ ...s, schoolName: school.name })));
        }
        return res.json(allStaff);
      }

      const result = await storage.getStaffBySchool(profile.schoolId!);
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/staff", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { username, email, fullName, role, staffId, department, schoolId: requestSchoolId } = req.body;

      const targetSchoolId = !profile.schoolId && requestSchoolId
        ? parseInt(requestSchoolId)
        : profile.schoolId;

      if (!targetSchoolId) {
        return res.status(400).json({ message: "School must be selected" });
      }

      if (username) {
        const { authStorage } = await import("./replit_integrations/auth/storage");
        const existingUser = await authStorage.getUserByUsername(username);
        if (existingUser) {
          return res.status(400).json({ message: "Username already taken" });
        }
      }

      const bcrypt = await import("bcryptjs");
      const defaultPasswordHash = await bcrypt.hash("Staff123", 10);
      const user = await storage.upsertUser({
        id: `staff_${staffId}_${Date.now()}`,
        username: username || `staff_${staffId}`,
        passwordHash: defaultPasswordHash,
        email,
        fullName: fullName || null,
      });

      const newProfile = await storage.createStaffProfile({
        userId: user.id,
        schoolId: targetSchoolId,
        staffId,
        role,
        department: department || null,
        isActive: true,
      });

      await storage.createAuditLog({
        userId,
        schoolId: targetSchoolId,
        action: "add_staff",
        entityType: "staff_profile",
        entityId: String(newProfile.id),
        details: { email, role, staffId },
      });

      res.status(201).json(newProfile);
    } catch (error: any) {
      log(`Error adding staff: ${error}`, "error");
      if (error?.message?.includes("users_username_unique") || error?.constraint === "users_username_unique") {
        return res.status(400).json({ message: "Username already taken" });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/admin/staff/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const { username, email, fullName, role, department, staffId } = req.body;
      const staffProfile = await storage.updateStaffProfile(id, { role, department, staffId });
      if (!staffProfile) return res.status(404).json({ message: "Staff not found" });

      if (username) {
        const { authStorage } = await import("./replit_integrations/auth/storage");
        const existingUser = await authStorage.getUserByUsername(username);
        if (existingUser && existingUser.id !== staffProfile.userId) {
          return res.status(400).json({ message: "Username already taken" });
        }
      }

      await storage.updateUser(staffProfile.userId, { username, email, fullName });
      await storage.createAuditLog({ userId, schoolId: staffProfile.schoolId, action: "update_staff", entityType: "staff_profile", entityId: String(id), details: req.body });
      res.json(staffProfile);
    } catch (error) {
      log(`Error updating staff: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/staff/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const allStaff = (await db.select().from(staffProfiles).where(eq(staffProfiles.id, id)));
      if (!allStaff.length) return res.status(404).json({ message: "Staff not found" });
      const staff = allStaff[0];
      await storage.deleteUser(staff.userId);
      await storage.createAuditLog({ userId, schoolId: staff.schoolId, action: "delete_staff", entityType: "staff_profile", entityId: String(id), details: { staffId: staff.staffId } });
      res.json({ message: "Staff deleted" });
    } catch (error) {
      log(`Error deleting staff: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/staff/:id/reset-password", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const allStaff = (await db.select().from(staffProfiles).where(eq(staffProfiles.id, id)));
      if (!allStaff.length) return res.status(404).json({ message: "Staff not found" });
      const staff = allStaff[0];
      const bcrypt = await import("bcryptjs");
      const hash = await bcrypt.hash("Staff123", 10);
      const { authStorage } = await import("./replit_integrations/auth/storage");
      await authStorage.updatePassword(staff.userId, hash);
      await storage.createAuditLog({ userId, schoolId: staff.schoolId, action: "reset_password", entityType: "user", entityId: staff.userId, details: { staffId: staff.staffId } });
      res.json({ message: "Password reset to default (Staff123)" });
    } catch (error) {
      log(`Error resetting password: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/students", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        const allSchools = await storage.getSchools();
        const schoolMap = new Map(allSchools.map(s => [s.id, s.name]));
        const result = await storage.getAllStudents();
        return res.json(result.map((s: any) => ({ ...s, schoolName: schoolMap.get(s.schoolId) || "Unknown" })));
      }

      const result = await storage.getStudents(profile.schoolId!);
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/students", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { studentId, fullName, grade, classSection, academicYear, parentEmail, parentPhone, schoolId } = req.body;

      const targetSchoolId = schoolId || profile.schoolId;

      const student = await storage.createStudent({
        studentId,
        schoolId: targetSchoolId,
        fullName,
        grade,
        classSection,
        academicYear: academicYear || "2025-2026",
        parentEmail: parentEmail || null,
        parentPhone: parentPhone || null,
        status: "active",
      });

      await storage.createAuditLog({
        userId,
        schoolId: targetSchoolId,
        action: "add_student",
        entityType: "student",
        entityId: String(student.id),
        details: { studentId, fullName },
      });

      res.status(201).json(student);
    } catch (error) {
      log(`Error adding student: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/students/bulk-import", isAuthenticated, upload.single("file"), async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const adminRoles = ["super_admin", "school_coordinator"];
      if (!adminRoles.includes(profile.role)) return res.status(403).json({ message: "Only administrators can perform bulk imports" });

      if (!req.file) return res.status(400).json({ message: "No file uploaded" });

      const importSchoolId = !profile.schoolId && req.query.schoolId
        ? parseInt(req.query.schoolId as string)
        : profile.schoolId;
      if (!importSchoolId) return res.status(400).json({ message: "School must be selected for import" });

      const rows = parseCSV(req.file.buffer);
      if (rows.length === 0) return res.status(400).json({ message: "CSV file is empty or has no data rows" });

      const results: { row: number; status: string; studentId?: string; error?: string }[] = [];
      const requiredFields = ["student_id", "full_name", "grade", "class_section"];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const missing = requiredFields.filter(f => !row[f]);
        if (missing.length > 0) {
          results.push({ row: i + 2, status: "error", error: `Missing fields: ${missing.join(", ")}` });
          continue;
        }
        try {
          const student = await storage.createStudent({
            studentId: row.student_id,
            schoolId: importSchoolId,
            fullName: row.full_name,
            grade: row.grade,
            classSection: row.class_section,
            academicYear: row.academic_year || "2025-2026",
            parentEmail: row.parent_email || null,
            parentPhone: row.parent_phone || null,
            status: "active",
          });
          results.push({ row: i + 2, status: "success", studentId: row.student_id });
        } catch (err: any) {
          const msg = err.message?.includes("unique") ? "Duplicate student ID" : err.message || "Unknown error";
          results.push({ row: i + 2, status: "error", studentId: row.student_id, error: msg });
        }
      }

      const successCount = results.filter(r => r.status === "success").length;
      await storage.createAuditLog({
        userId,
        schoolId: importSchoolId,
        action: "bulk_import_students",
        entityType: "student",
        entityId: "bulk",
        details: { totalRows: rows.length, imported: successCount },
      });

      res.json({ total: rows.length, imported: successCount, errors: results.filter(r => r.status === "error"), results });
    } catch (error) {
      log(`Error bulk importing students: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/staff/bulk-import", isAuthenticated, upload.single("file"), async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const adminRoles = ["super_admin", "school_coordinator"];
      if (!adminRoles.includes(profile.role)) return res.status(403).json({ message: "Only administrators can perform bulk imports" });

      if (!req.file) return res.status(400).json({ message: "No file uploaded" });

      const staffImportSchoolId = !profile.schoolId && req.query.schoolId
        ? parseInt(req.query.schoolId as string)
        : profile.schoolId;
      if (!staffImportSchoolId) return res.status(400).json({ message: "School must be selected for import" });

      const rows = parseCSV(req.file.buffer);
      if (rows.length === 0) return res.status(400).json({ message: "CSV file is empty or has no data rows" });

      const results: { row: number; status: string; staffId?: string; error?: string }[] = [];
      const requiredFields = ["staff_id", "username", "full_name", "role"];
      const validRoles = ["teacher", "counselor", "principal", "vp_academic", "vp_operations", "school_coordinator"];
      const bcrypt = await import("bcryptjs");

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const missing = requiredFields.filter(f => !row[f]);
        if (missing.length > 0) {
          results.push({ row: i + 2, status: "error", error: `Missing fields: ${missing.join(", ")}` });
          continue;
        }
        if (!validRoles.includes(row.role)) {
          results.push({ row: i + 2, status: "error", staffId: row.staff_id, error: `Invalid role: ${row.role}. Valid roles: ${validRoles.join(", ")}` });
          continue;
        }
        try {
          const { authStorage } = await import("./replit_integrations/auth/storage");
          const existingUser = await authStorage.getUserByUsername(row.username);
          if (existingUser) {
            results.push({ row: i + 2, status: "error", staffId: row.staff_id, error: `Username "${row.username}" already taken` });
            continue;
          }

          const password = row.password || "Staff123";
          const passwordHash = await bcrypt.hash(password, 10);
          const user = await storage.upsertUser({
            id: `staff_${row.staff_id}_${Date.now()}`,
            username: row.username,
            passwordHash,
            email: row.email || null,
            fullName: row.full_name,
          });

          await storage.createStaffProfile({
            userId: user.id,
            schoolId: staffImportSchoolId,
            staffId: row.staff_id,
            role: row.role,
            department: row.department || null,
            isActive: true,
          });

          results.push({ row: i + 2, status: "success", staffId: row.staff_id });
        } catch (err: any) {
          const msg = err.message?.includes("unique") ? "Duplicate staff ID or username" : err.message || "Unknown error";
          results.push({ row: i + 2, status: "error", staffId: row.staff_id, error: msg });
        }
      }

      const successCount = results.filter(r => r.status === "success").length;
      await storage.createAuditLog({
        userId,
        schoolId: staffImportSchoolId,
        action: "bulk_import_staff",
        entityType: "staff_profile",
        entityId: "bulk",
        details: { totalRows: rows.length, imported: successCount },
      });

      res.json({ total: rows.length, imported: successCount, errors: results.filter(r => r.status === "error"), results });
    } catch (error) {
      log(`Error bulk importing staff: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/admin/students/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const { fullName, grade, classSection, academicYear, parentEmail, parentPhone, status } = req.body;
      const updated = await storage.updateStudent(id, { fullName, grade, classSection, academicYear, parentEmail, parentPhone, status });
      if (!updated) return res.status(404).json({ message: "Student not found" });
      await storage.createAuditLog({ userId, action: "update_student", entityType: "student", entityId: String(id), details: req.body });
      res.json(updated);
    } catch (error) {
      log(`Error updating student: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/students/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      await storage.deleteStudent(id);
      await storage.createAuditLog({ userId, action: "delete_student", entityType: "student", entityId: String(id), details: {} });
      res.json({ message: "Student deleted" });
    } catch (error) {
      log(`Error deleting student: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/schools", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const result = await storage.getSchools();
      res.json(result);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/schools", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { name, location } = req.body;
      const school = await storage.createSchool({ name, location: location || null });

      await storage.createAuditLog({
        userId,
        action: "create_school",
        entityType: "school",
        entityId: String(school.id),
        details: { name },
      });

      res.status(201).json(school);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/admin/school", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { name, location } = req.body;
      const updated = await storage.updateSchool(profile.schoolId!, { name, location });

      await storage.createAuditLog({
        userId,
        schoolId: profile.schoolId,
        action: "update_school",
        entityType: "school",
        entityId: String(profile.schoolId),
        details: { name, location },
      });

      res.json(updated);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/admin/schools/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const { name, location } = req.body;
      const updated = await storage.updateSchool(id, { name, location });
      if (!updated) return res.status(404).json({ message: "School not found" });
      await storage.createAuditLog({ userId, action: "update_school", entityType: "school", entityId: String(id), details: { name, location } });
      res.json(updated);
    } catch (error) {
      log(`Error updating school: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/schools/:id/logo", isAuthenticated, upload.single("logo"), async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(403).json({ message: "No staff profile" });
      const adminRoles = ["super_admin", "principal", "school_coordinator"];
      if (!adminRoles.includes(profile.role)) return res.status(403).json({ message: "Insufficient permissions" });

      const id = parseInt(req.params.id);
      if (profile.role !== "super_admin" && profile.schoolId !== id) {
        return res.status(403).json({ message: "You can only manage logos for your own school" });
      }
      if (!req.file) return res.status(400).json({ message: "No file uploaded" });

      const allowedTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
      if (!allowedTypes.includes(req.file.mimetype)) {
        return res.status(400).json({ message: "Invalid file type. Use PNG, JPG, GIF, WebP, or SVG." });
      }

      const publicPaths = (process.env.PUBLIC_OBJECT_SEARCH_PATHS || "").split(",").map(p => p.trim()).filter(Boolean);
      if (publicPaths.length === 0) {
        return res.status(500).json({ message: "Object storage not configured" });
      }

      const basePath = publicPaths[0];
      const safeExt = (req.file.originalname.split(".").pop() || "png").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
      const objectName = `school-logos/school-${id}-${Date.now()}.${safeExt}`;
      const fullPath = `${basePath}/${objectName}`;

      const parts = fullPath.startsWith("/") ? fullPath.slice(1).split("/") : fullPath.split("/");
      const bucketName = parts[0];
      const objPath = parts.slice(1).join("/");

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objPath);
      await file.save(req.file.buffer, { contentType: req.file.mimetype });

      const logoUrl = `/api/public/school-logos/${objectName.split("/").pop()}`;
      const updated = await storage.updateSchool(id, { logoUrl });
      if (!updated) return res.status(404).json({ message: "School not found" });

      await storage.createAuditLog({ userId, action: "update_school_logo", entityType: "school", entityId: String(id), details: { logoUrl } });
      res.json({ logoUrl, school: updated });
    } catch (error) {
      console.error("Error uploading school logo:", error);
      res.status(500).json({ message: "Failed to upload logo" });
    }
  });

  app.delete("/api/admin/schools/:id/logo", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(403).json({ message: "No staff profile" });
      const adminRoles = ["super_admin", "principal", "school_coordinator"];
      if (!adminRoles.includes(profile.role)) return res.status(403).json({ message: "Insufficient permissions" });

      const id = parseInt(req.params.id);
      if (profile.role !== "super_admin" && profile.schoolId !== id) {
        return res.status(403).json({ message: "You can only manage logos for your own school" });
      }
      const updated = await storage.updateSchool(id, { logoUrl: null });
      if (!updated) return res.status(404).json({ message: "School not found" });

      await storage.createAuditLog({ userId, action: "remove_school_logo", entityType: "school", entityId: String(id), details: {} });
      res.json({ school: updated });
    } catch (error) {
      console.error("Error removing school logo:", error);
      res.status(500).json({ message: "Failed to remove logo" });
    }
  });

  app.get("/api/public/school-logos/:filename", async (req: Request, res: Response) => {
    try {
      const filename = req.params.filename;
      if (!filename || /[\/\\]|\.\./.test(filename) || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
        return res.status(400).json({ message: "Invalid filename" });
      }
      const publicPaths = (process.env.PUBLIC_OBJECT_SEARCH_PATHS || "").split(",").map(p => p.trim()).filter(Boolean);
      if (publicPaths.length === 0) return res.status(404).json({ message: "Not found" });

      const basePath = publicPaths[0];
      const fullPath = `${basePath}/school-logos/${filename}`;

      const parts = fullPath.startsWith("/") ? fullPath.slice(1).split("/") : fullPath.split("/");
      const bucketName = parts[0];
      const objPath = parts.slice(1).join("/");

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objPath);
      const [exists] = await file.exists();
      if (!exists) return res.status(404).json({ message: "Logo not found" });

      const [metadata] = await file.getMetadata();
      res.set({
        "Content-Type": metadata.contentType || "image/png",
        "Cache-Control": "public, max-age=86400",
      });
      file.createReadStream().pipe(res);
    } catch (error) {
      console.error("Error serving school logo:", error);
      res.status(500).json({ message: "Failed to serve logo" });
    }
  });

  app.delete("/api/admin/schools/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      await storage.deleteSchoolCascade(id);
      await storage.createAuditLog({ userId, action: "delete_school", entityType: "school", entityId: String(id), details: {} });
      res.json({ message: "School deleted" });
    } catch (error) {
      log(`Error deleting school: ${error}`, "error");
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/schools/:id/settings", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const school = await storage.getSchool(id);
      if (!school) return res.status(404).json({ message: "School not found" });
      res.json({ grades: school.grades || [], classSections: school.classSections || [] });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/admin/schools/:id/settings", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const id = parseInt(req.params.id);
      const { grades, classSections } = req.body;
      const updated = await storage.updateSchool(id, { grades: grades || [], classSections: classSections || [] });
      if (!updated) return res.status(404).json({ message: "School not found" });
      await storage.createAuditLog({ userId, action: "update_school_settings", entityType: "school", entityId: String(id), details: { grades, classSections } });
      res.json(updated);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/school/settings", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const profile = await storage.getStaffProfile(userId);
      if (!profile || !profile.schoolId) return res.status(404).json({ message: "Profile not found" });
      const school = await storage.getSchool(profile.schoolId);
      if (!school) return res.status(404).json({ message: "School not found" });
      res.json({ grades: school.grades || [], classSections: school.classSections || [] });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/escalation-rules", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      if (!profile.schoolId) {
        return res.json([]);
      }

      const rules = await storage.getEscalationRules(profile.schoolId!);
      res.json(rules);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/escalation-rules", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const { severity, hoursThreshold, notifyRoles } = req.body;

      const rule = await storage.createEscalationRule({
        schoolId: profile.schoolId!,
        severity,
        hoursThreshold,
        notifyRoles: notifyRoles || null,
        isActive: true,
      });

      res.status(201).json(rule);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/counselor-assignments", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (!["super_admin", "school_coordinator"].includes(profile.role)) {
        return res.status(403).json({ message: "Access denied" });
      }

      const schoolId = req.query.schoolId ? parseInt(req.query.schoolId as string) : profile.schoolId;
      if (!schoolId) return res.status(400).json({ message: "School ID required" });

      const assignments = await storage.getCounselorAssignments(schoolId);
      const enriched = [];
      for (const a of assignments) {
        const user = await storage.getUser(a.counselorUserId);
        enriched.push({ ...a, counselorName: user?.fullName || "Unknown" });
      }
      res.json(enriched);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/counselor-assignments", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (!["super_admin", "school_coordinator"].includes(profile.role)) {
        return res.status(403).json({ message: "Access denied" });
      }

      const { schoolId, counselorUserId, grade } = req.body;
      const targetSchoolId = schoolId || profile.schoolId;
      if (!targetSchoolId) return res.status(400).json({ message: "School ID required" });

      const existing = await storage.getCounselorAssignmentByGrade(targetSchoolId, grade);
      if (existing) {
        await storage.deleteCounselorAssignment(existing.id);
      }

      const assignment = await storage.createCounselorAssignment({
        schoolId: targetSchoolId,
        counselorUserId,
        grade,
      });

      await storage.createAuditLog({
        userId,
        schoolId: targetSchoolId,
        action: "assign_counselor_to_grade",
        entityType: "counselor_assignment",
        entityId: String(assignment.id),
        details: { counselorUserId, grade },
      });

      res.status(201).json(assignment);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/counselor-assignments/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (!["super_admin", "school_coordinator"].includes(profile.role)) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deleteCounselorAssignment(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/reassign", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (profile.role !== "counselor") {
        return res.status(403).json({ message: "Only counselors can take over cases" });
      }

      const caseId = parseInt(req.params.id);
      const c = await storage.getCase(caseId);
      if (!c) return res.status(404).json({ message: "Case not found" });

      if (c.schoolId !== profile.schoolId) {
        return res.status(403).json({ message: "Cannot take over cases from another school" });
      }

      if (!["open", "counselor_review"].includes(c.status)) {
        return res.status(400).json({ message: "Can only take over open or in-review cases" });
      }

      const updated = await storage.updateCase(caseId, {
        assignedCounselorId: userId,
        status: c.status === "open" ? "open" : "counselor_review",
      });

      await storage.createAuditLog({
        userId,
        schoolId: c.schoolId,
        action: "reassign_case",
        entityType: "case",
        entityId: String(caseId),
        details: { previousCounselorId: c.assignedCounselorId, newCounselorId: userId },
      });

      res.json(updated);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/other-counselor-pending", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (profile.role !== "counselor" || !profile.schoolId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const pendingCases = await storage.getCasesBySchoolAndStatus(profile.schoolId, ["open", "counselor_review"]);
      const otherCounselorCases = pendingCases.filter(
        (c) => c.assignedCounselorId && c.assignedCounselorId !== userId
      );

      const enriched = [];
      for (const c of otherCounselorCases) {
        const counselor = await storage.getUser(c.assignedCounselorId!);
        enriched.push({
          ...c,
          assignedCounselorName: counselor?.fullName || "Unknown",
        });
      }

      res.json(enriched);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/staff/school-list", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || !profile.schoolId) return res.status(404).json({ message: "Profile not found" });

      const staff = await storage.getStaffBySchool(profile.schoolId);
      res.json(staff.map((s: any) => ({
        userId: s.userId,
        fullName: s.fullName,
        role: s.role,
        staffId: s.staffId,
      })));
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  const ALL_PAGE_KEYS = [
    "dashboard", "cases", "cases.new", "student_history", "approvals",
    "analytics", "notifications", "admin.staff", "admin.students",
    "admin.schools", "admin.settings", "admin.roles", "directorate", "meetings",
  ];

  const DEFAULT_ROLE_PAGES: Record<string, string[]> = {
    super_admin: ALL_PAGE_KEYS,
    principal: ["dashboard", "cases", "student_history", "approvals", "analytics", "notifications", "admin.staff", "admin.students", "meetings"],
    vp_academic: ["dashboard", "cases", "student_history", "approvals", "analytics", "notifications", "meetings"],
    vp_operations: ["dashboard", "cases", "student_history", "approvals", "analytics", "notifications", "meetings"],
    school_coordinator: ["dashboard", "cases", "student_history", "approvals", "analytics", "notifications", "admin.staff", "admin.students", "admin.settings", "meetings"],
    teacher: ["dashboard", "cases", "cases.new", "student_history", "notifications"],
    counselor: ["dashboard", "cases", "student_history", "notifications", "meetings"],
  };

  app.get("/api/permissions/pages", isAuthenticated, async (_req: Request, res: Response) => {
    res.json(ALL_PAGE_KEYS);
  });

  app.get("/api/permissions/my-pages", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });

      const role = profile.role;
      const schoolId = profile.schoolId;

      const customPerms = await storage.getRolePermissions(role, schoolId || null);

      if (customPerms.length > 0) {
        const allowed = customPerms.filter(p => p.allowed).map(p => p.pageKey);
        return res.json(allowed);
      }

      const globalPerms = await storage.getRolePermissions(role, null);
      if (globalPerms.length > 0) {
        const allowed = globalPerms.filter(p => p.allowed).map(p => p.pageKey);
        return res.json(allowed);
      }

      res.json(DEFAULT_ROLE_PAGES[role] || ["dashboard", "notifications"]);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/custom-roles", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const schoolId = req.query.schoolId ? parseInt(req.query.schoolId as string) : undefined;
      const roles = await storage.getCustomRoles(schoolId);
      res.json(roles);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/custom-roles", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const { name, description, schoolId } = req.body;
      if (!name) return res.status(400).json({ message: "Role name is required" });

      const role = await storage.createCustomRole({
        name,
        description: description || null,
        schoolId: schoolId || null,
        createdBy: userId,
      });

      await storage.createAuditLog({
        userId,
        schoolId: profile.schoolId,
        action: "create_custom_role",
        entityType: "custom_role",
        entityId: String(role.id),
        details: { name },
      });

      res.status(201).json(role);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/admin/custom-roles/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const id = parseInt(req.params.id);
      const { name, description } = req.body;
      const updated = await storage.updateCustomRole(id, { name, description });
      if (!updated) return res.status(404).json({ message: "Role not found" });

      res.json(updated);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/custom-roles/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const id = parseInt(req.params.id);
      await storage.deleteCustomRole(id);

      await storage.createAuditLog({
        userId,
        schoolId: profile.schoolId,
        action: "delete_custom_role",
        entityType: "custom_role",
        entityId: String(id),
      });

      res.json({ message: "Deleted" });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/role-permissions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const roleName = req.query.roleName as string;
      const schoolId = req.query.schoolId ? parseInt(req.query.schoolId as string) : null;

      if (roleName) {
        const perms = await storage.getRolePermissions(roleName, schoolId);
        if (perms.length === 0) {
          const defaults = DEFAULT_ROLE_PAGES[roleName] || [];
          return res.json(ALL_PAGE_KEYS.map(pk => ({
            roleName,
            pageKey: pk,
            allowed: defaults.includes(pk),
          })));
        }
        return res.json(perms);
      }

      const allPerms = await storage.getAllRolePermissions(schoolId);
      res.json(allPerms);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/role-permissions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const { roleName, permissions, schoolId } = req.body;
      if (!roleName || !permissions || !Array.isArray(permissions)) {
        return res.status(400).json({ message: "roleName and permissions array required" });
      }

      const results = [];
      for (const perm of permissions) {
        const result = await storage.upsertRolePermission(
          roleName,
          perm.pageKey,
          perm.allowed,
          schoolId || null
        );
        results.push(result);
      }

      await storage.createAuditLog({
        userId,
        schoolId: profile.schoolId,
        action: "update_role_permissions",
        entityType: "role_permissions",
        entityId: roleName,
        details: { permissions, schoolId },
      });

      res.json(results);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/roles-summary", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile || profile.role !== "super_admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const builtInRoles = Object.keys(DEFAULT_ROLE_PAGES).map(role => ({
        name: role,
        type: "built_in" as const,
        defaultPages: DEFAULT_ROLE_PAGES[role],
      }));

      const customRolesData = await storage.getCustomRoles();
      const custom = customRolesData.map(r => ({
        id: r.id,
        name: r.name,
        description: r.description,
        type: "custom" as const,
        schoolId: r.schoolId,
      }));

      res.json({ builtInRoles, customRoles: custom, allPageKeys: ALL_PAGE_KEYS });
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/cases/:id/interventions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const caseId = parseInt(req.params.id);
      const interventionsList = await storage.getInterventions(caseId);

      const enriched = [];
      for (const inv of interventionsList) {
        const user = await storage.getUser(inv.createdBy);
        enriched.push({
          ...inv,
          createdByName: user?.fullName || "Unknown",
        });
      }
      res.json(enriched);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/cases/:id/interventions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const profile = await storage.getStaffProfile(userId);
      if (!profile) return res.status(404).json({ message: "Profile not found" });
      if (!["counselor", "super_admin", "school_coordinator"].includes(profile.role)) {
        return res.status(403).json({ message: "Only counselors can create interventions" });
      }

      const caseId = parseInt(req.params.id);
      const { interventionType, description, outcome, followUpDate } = req.body;

      if (!interventionType || !description) {
        return res.status(400).json({ message: "Intervention type and description are required" });
      }

      const intervention = await storage.createIntervention({
        caseId,
        createdBy: userId,
        interventionType,
        description,
        outcome: outcome || null,
        followUpDate: followUpDate ? new Date(followUpDate) : null,
      });

      await storage.createAuditLog({
        userId,
        schoolId: profile.schoolId,
        action: "create_intervention",
        entityType: "intervention",
        entityId: String(intervention.id),
        details: { caseId, interventionType },
      });

      res.status(201).json(intervention);
    } catch (error) {
      console.error("API error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  return httpServer;
}

function generatePDFReport(
  c: any,
  student: any,
  school: any,
  actions: any[],
  caseMeetings: any[],
  caseApprovals: any[],
  qrDataUrl?: string,
  reporter?: { name: string; role: string },
  counselor?: { name: string; role: string },
  actionUsers?: Record<string, string>,
): string {
  const formatDate = (d: any) => d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "N/A";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Case Report - ${c.ticketId}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #1a1a1a; padding: 40px; max-width: 800px; margin: 0 auto; font-size: 14px; line-height: 1.5; }
    .confidential-banner { background: #dc2626; color: white; text-align: center; padding: 8px 16px; font-size: 13px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; margin-bottom: 24px; border-radius: 4px; }
    @media screen { .confidential-banner { display: none; } }
    @media print { .confidential-banner { display: block !important; } }
    .header { border-bottom: 3px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
    .header h1 { font-size: 24px; color: #2563eb; }
    .header .meta { color: #666; font-size: 12px; margin-top: 4px; }
    .school-name { font-size: 16px; font-weight: 600; margin-bottom: 4px; }
    .section { margin-bottom: 24px; }
    .section-title { font-size: 16px; font-weight: 600; color: #2563eb; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; margin-bottom: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; }
    .field { margin-bottom: 4px; }
    .field-label { color: #666; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
    .field-value { font-weight: 500; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .badge-open { background: #fef3c7; color: #92400e; }
    .badge-closed { background: #d1fae5; color: #065f46; }
    .badge-severity-low { background: #d1fae5; color: #065f46; }
    .badge-severity-medium { background: #fef3c7; color: #92400e; }
    .badge-severity-high { background: #fee2e2; color: #991b1b; }
    .badge-severity-critical { background: #fee2e2; color: #991b1b; }
    .timeline-item { padding: 12px 0; border-bottom: 1px solid #f3f4f6; }
    .timeline-item:last-child { border-bottom: none; }
    .timeline-date { font-size: 12px; color: #666; }
    .timeline-by { font-size: 12px; color: #444; font-weight: 500; }
    .description { background: #f9fafb; padding: 12px; border-radius: 6px; margin-top: 8px; }
    .minutes-section { margin-top: 8px; background: #f0f9ff; padding: 12px; border-radius: 6px; border-left: 3px solid #2563eb; }
    .minutes-section h4 { font-size: 13px; font-weight: 600; color: #2563eb; margin-bottom: 6px; }
    .minutes-section p { margin-bottom: 4px; white-space: pre-wrap; }
    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb; text-align: center; color: #999; font-size: 11px; }
    @media print { body { padding: 20px; } .no-print { display: none; } }
    .print-btn { position: fixed; top: 20px; right: 20px; background: #2563eb; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 14px; }
    .print-btn:hover { background: #1d4ed8; }
  </style>
</head>
<body>
  <div class="confidential-banner">CONFIDENTIAL</div>
  <button class="print-btn no-print" onclick="window.print()">Print / Save PDF</button>
  <div class="header">
    <div class="school-name">${school.name}</div>
    <h1>Case Report: ${c.ticketId}</h1>
    <div class="meta">Generated on ${formatDate(new Date())} | ${school.location || ""}</div>
  </div>

  <div class="section">
    <div class="section-title">Case Information</div>
    <div class="grid">
      <div class="field"><div class="field-label">Ticket ID</div><div class="field-value">${c.ticketId}</div></div>
      <div class="field"><div class="field-label">Status</div><div class="field-value"><span class="badge badge-${c.status === "closed" ? "closed" : "open"}">${c.status === "pending_academic_approval" ? "VP Operations Review" : c.status.replace(/_/g, " ")}</span></div></div>
      <div class="field"><div class="field-label">Type</div><div class="field-value">${c.caseType}</div></div>
      <div class="field"><div class="field-label">Severity</div><div class="field-value"><span class="badge badge-severity-${c.severity}">${c.severity}</span></div></div>
      <div class="field"><div class="field-label">Reported By</div><div class="field-value">${reporter?.name || "Unknown"}${reporter?.role ? ` (${reporter.role.replace(/_/g, " ")})` : ""}</div></div>
      ${counselor ? `<div class="field"><div class="field-label">Assigned Counselor</div><div class="field-value">${counselor.name} (${counselor.role.replace(/_/g, " ")})</div></div>` : ""}
      <div class="field"><div class="field-label">Created</div><div class="field-value">${formatDate(c.createdAt)}</div></div>
      <div class="field"><div class="field-label">Closed</div><div class="field-value">${formatDate(c.closedAt)}</div></div>
    </div>
    <div class="description"><strong>Title:</strong> ${c.title}<br><br>${c.description}</div>
    ${c.resolutionNotes ? `<div class="description" style="margin-top: 8px;"><strong>Resolution:</strong> ${c.resolutionNotes}</div>` : ""}
  </div>

  <div class="section">
    <div class="section-title">Student Information</div>
    <div class="grid">
      <div class="field"><div class="field-label">Name</div><div class="field-value">${student.fullName}</div></div>
      <div class="field"><div class="field-label">Student ID</div><div class="field-value">${student.studentId}</div></div>
      <div class="field"><div class="field-label">Grade</div><div class="field-value">${student.grade}</div></div>
      <div class="field"><div class="field-label">Section</div><div class="field-value">${student.classSection}</div></div>
      <div class="field"><div class="field-label">Academic Year</div><div class="field-value">${student.academicYear}</div></div>
      <div class="field"><div class="field-label">Parent Contact</div><div class="field-value">${student.parentEmail || "N/A"}</div></div>
    </div>
  </div>

  ${actions.length > 0 ? `
  <div class="section">
    <div class="section-title">Actions Taken (${actions.length})</div>
    ${actions.map((a) => `
    <div class="timeline-item">
      <div class="timeline-date">${formatDate(a.createdAt)} | ${a.actionType.replace(/_/g, " ")}</div>
      <div class="timeline-by">By: ${actionUsers?.[a.actionBy] || "Unknown"}</div>
      <div>${a.notes}</div>
      ${a.recommendations ? `<div style="color: #666; font-style: italic; margin-top: 4px;">Recommendation: ${a.recommendations}</div>` : ""}
    </div>`).join("")}
  </div>` : ""}

  ${caseMeetings.length > 0 ? `
  <div class="section">
    <div class="section-title">Meetings (${caseMeetings.length})</div>
    ${caseMeetings.map((m) => `
    <div class="timeline-item">
      <div class="timeline-date">${formatDate(m.meetingDate)} | ${m.location || "N/A"} | Status: ${m.status}</div>
      ${m.participants && m.participants.length > 0 ? `<div style="font-size: 12px; color: #666;">Participants: ${m.participants.join(", ")}</div>` : ""}
      ${m.agenda ? `<div style="font-size: 13px;">Agenda: ${m.agenda}</div>` : ""}
      ${m.minutes ? `<div class="minutes-section"><h4>Meeting Minutes</h4><p>${m.minutes}</p></div>` : ""}
    </div>`).join("")}
  </div>` : ""}

  ${caseApprovals.length > 0 ? `
  <div class="section">
    <div class="section-title">Approvals (${caseApprovals.length})</div>
    ${caseApprovals.map((a) => `
    <div class="timeline-item">
      <div class="timeline-date">${formatDate(a.createdAt)}</div>
      <div><strong>Decision:</strong> ${a.decision}</div>
      ${a.comments ? `<div>${a.comments}</div>` : ""}
    </div>`).join("")}
  </div>` : ""}

  <div class="footer">
    ${qrDataUrl ? `
    <div style="display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 12px;">
      <img src="${qrDataUrl}" alt="QR Verification Code" style="width: 100px; height: 100px;" />
      <div style="text-align: left;">
        <p style="font-weight: 600; color: #333; font-size: 12px;">Document Verification</p>
        <p style="font-size: 10px;">Scan the QR code to verify the authenticity of this report.</p>
        <p style="font-size: 10px;">Report ID: ${c.ticketId}</p>
      </div>
    </div>` : ""}
    <p>This report was auto-generated by ${school.name} BehaviorTrack System.</p>
    <p style="color: #dc2626; font-weight: 600;">CONFIDENTIAL - For authorized school personnel only.</p>
  </div>
</body>
</html>`;
}
