import { db } from "./db";
import { eq, and, desc, count, sql, ne, isNull, lt, inArray } from "drizzle-orm";
import {
  users,
  schools,
  staffProfiles,
  students,
  cases,
  caseActions,
  meetings,
  approvals,
  auditLogs,
  escalationRules,
  notifications,
  counselorAssignments,
  customRoles,
  rolePermissions,
  interventions,
  type User,
  type InsertSchool,
  type School,
  type InsertStaffProfile,
  type StaffProfile,
  type InsertStudent,
  type Student,
  type InsertCase,
  type Case,
  type InsertCaseAction,
  type CaseAction,
  type InsertMeeting,
  type Meeting,
  type InsertApproval,
  type Approval,
  type InsertAuditLog,
  type AuditLog,
  type InsertEscalationRule,
  type EscalationRule,
  type InsertNotification,
  type Notification,
  type InsertCounselorAssignment,
  type CounselorAssignment,
  type InsertCustomRole,
  type CustomRole,
  type InsertRolePermission,
  type RolePermission,
  type InsertIntervention,
  type Intervention,
} from "@shared/schema";
import type { UpsertUser } from "@shared/models/auth";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  getSchools(): Promise<School[]>;
  getSchool(id: number): Promise<School | undefined>;
  createSchool(data: InsertSchool): Promise<School>;
  updateSchool(id: number, data: Partial<InsertSchool>): Promise<School | undefined>;

  getStaffProfile(userId: string): Promise<StaffProfile | undefined>;
  getStaffBySchool(schoolId: number): Promise<any[]>;
  createStaffProfile(data: InsertStaffProfile): Promise<StaffProfile>;
  updateStaffProfile(id: number, data: Partial<InsertStaffProfile>): Promise<StaffProfile | undefined>;

  getStudents(schoolId: number): Promise<Student[]>;
  getAllStudents(): Promise<Student[]>;
  getStudent(id: number): Promise<Student | undefined>;
  getStudentByStudentId(studentId: string): Promise<Student | undefined>;
  createStudent(data: InsertStudent): Promise<Student>;
  updateStudent(id: number, data: Partial<InsertStudent>): Promise<Student | undefined>;
  deleteStudent(id: number): Promise<void>;
  deleteStaffProfile(id: number): Promise<void>;
  deleteUser(id: string): Promise<void>;
  deleteSchool(id: number): Promise<void>;
  deleteCase(id: number): Promise<void>;
  deleteSchoolCascade(id: number): Promise<void>;
  updateUser(id: string, data: Partial<UpsertUser>): Promise<User | undefined>;

  getCases(schoolId: number): Promise<Case[]>;
  getAllCases(): Promise<Case[]>;
  getCasesByUser(userId: string): Promise<Case[]>;
  getCasesByStudentId(studentId: string): Promise<any[]>;
  getCase(id: number): Promise<Case | undefined>;
  getCaseByTicketId(ticketId: string): Promise<Case | undefined>;
  createCase(data: InsertCase & { ticketId: string }): Promise<Case>;
  updateCase(id: number, data: Partial<Case>): Promise<Case | undefined>;
  getPendingApprovalCases(schoolId: number): Promise<Case[]>;
  getAllPendingApprovalCases(): Promise<Case[]>;

  getCaseActions(caseId: number): Promise<CaseAction[]>;
  createCaseAction(data: InsertCaseAction): Promise<CaseAction>;

  getMeetings(schoolId: number): Promise<Meeting[]>;
  getAllMeetings(): Promise<Meeting[]>;
  getMeetingsByCase(caseId: number): Promise<Meeting[]>;
  getMeeting(id: number): Promise<Meeting | undefined>;
  createMeeting(data: InsertMeeting): Promise<Meeting>;
  updateMeeting(id: number, data: Partial<Meeting>): Promise<Meeting | undefined>;

  getApprovals(caseId: number): Promise<Approval[]>;
  createApproval(data: InsertApproval): Promise<Approval>;

  createAuditLog(data: InsertAuditLog): Promise<AuditLog>;

  getEscalationRules(schoolId: number): Promise<EscalationRule[]>;
  createEscalationRule(data: InsertEscalationRule): Promise<EscalationRule>;

  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  createNotification(data: InsertNotification): Promise<Notification>;
  markNotificationRead(id: number): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  getCaseStats(schoolId: number): Promise<{ total: number; open: number; closed: number; pending: number }>;
  getAllCaseStats(): Promise<{ total: number; open: number; closed: number; pending: number }>;
  getAnalytics(schoolId: number): Promise<any>;
  getAllAnalytics(): Promise<any>;
  getPerSchoolAnalytics(): Promise<any[]>;

  getCounselorAssignments(schoolId: number): Promise<CounselorAssignment[]>;
  getCounselorAssignmentByGrade(schoolId: number, grade: string): Promise<CounselorAssignment | undefined>;
  createCounselorAssignment(data: InsertCounselorAssignment): Promise<CounselorAssignment>;
  deleteCounselorAssignment(id: number): Promise<void>;

  getCasesBySchoolAndStatus(schoolId: number, statuses: string[]): Promise<Case[]>;

  getCustomRoles(schoolId?: number): Promise<CustomRole[]>;
  getCustomRole(id: number): Promise<CustomRole | undefined>;
  createCustomRole(data: InsertCustomRole): Promise<CustomRole>;
  updateCustomRole(id: number, data: Partial<InsertCustomRole>): Promise<CustomRole | undefined>;
  deleteCustomRole(id: number): Promise<void>;

  getRolePermissions(roleName: string, schoolId?: number | null): Promise<RolePermission[]>;
  getAllRolePermissions(schoolId?: number | null): Promise<RolePermission[]>;
  upsertRolePermission(roleName: string, pageKey: string, allowed: boolean, schoolId?: number | null): Promise<RolePermission>;
  deleteRolePermissions(roleName: string, schoolId?: number | null): Promise<void>;

  getInterventions(caseId: number): Promise<Intervention[]>;
  createIntervention(data: InsertIntervention): Promise<Intervention>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email,
          fullName: userData.fullName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getSchools(): Promise<School[]> {
    return db.select().from(schools).orderBy(schools.name);
  }

  async getSchool(id: number): Promise<School | undefined> {
    const [school] = await db.select().from(schools).where(eq(schools.id, id));
    return school;
  }

  async createSchool(data: InsertSchool): Promise<School> {
    const [school] = await db.insert(schools).values(data).returning();
    return school;
  }

  async updateSchool(id: number, data: Partial<InsertSchool>): Promise<School | undefined> {
    const [school] = await db.update(schools).set(data).where(eq(schools.id, id)).returning();
    return school;
  }

  async getStaffProfile(userId: string): Promise<StaffProfile | undefined> {
    const [profile] = await db.select().from(staffProfiles).where(eq(staffProfiles.userId, userId));
    return profile;
  }

  async getStaffBySchool(schoolId: number): Promise<any[]> {
    const results = await db
      .select({
        id: staffProfiles.id,
        staffId: staffProfiles.staffId,
        role: staffProfiles.role,
        department: staffProfiles.department,
        isActive: staffProfiles.isActive,
        userId: staffProfiles.userId,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
      })
      .from(staffProfiles)
      .innerJoin(users, eq(staffProfiles.userId, users.id))
      .where(eq(staffProfiles.schoolId, schoolId))
      .orderBy(staffProfiles.role, users.fullName);
    return results;
  }

  async createStaffProfile(data: InsertStaffProfile): Promise<StaffProfile> {
    const [profile] = await db.insert(staffProfiles).values(data).returning();
    return profile;
  }

  async updateStaffProfile(id: number, data: Partial<InsertStaffProfile>): Promise<StaffProfile | undefined> {
    const [profile] = await db.update(staffProfiles).set(data).where(eq(staffProfiles.id, id)).returning();
    return profile;
  }

  async getStudents(schoolId: number): Promise<Student[]> {
    return db.select().from(students).where(eq(students.schoolId, schoolId)).orderBy(students.fullName);
  }

  async getAllStudents(): Promise<Student[]> {
    return db.select().from(students).orderBy(students.fullName);
  }

  async getStudent(id: number): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student;
  }

  async getStudentByStudentId(studentId: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.studentId, studentId));
    return student;
  }

  async createStudent(data: InsertStudent): Promise<Student> {
    const [student] = await db.insert(students).values(data).returning();
    return student;
  }

  async updateStudent(id: number, data: Partial<InsertStudent>): Promise<Student | undefined> {
    const [student] = await db.update(students).set(data).where(eq(students.id, id)).returning();
    return student;
  }

  async deleteStudent(id: number): Promise<void> {
    const studentCases = await db.select().from(cases).where(eq(cases.studentId, id));
    await this.deleteCasesByIds(studentCases.map(c => c.id));
    await db.delete(students).where(eq(students.id, id));
  }

  private async deleteCasesByIds(caseIds: number[]): Promise<void> {
    if (caseIds.length === 0) return;
    await db.delete(interventions).where(inArray(interventions.caseId, caseIds));
    await db.delete(caseActions).where(inArray(caseActions.caseId, caseIds));
    await db.delete(meetings).where(inArray(meetings.caseId, caseIds));
    await db.delete(approvals).where(inArray(approvals.caseId, caseIds));
    await db.delete(notifications).where(inArray(notifications.relatedCaseId, caseIds));
    await db.delete(cases).where(inArray(cases.id, caseIds));
  }

  private async cleanupUserReferences(userId: string): Promise<void> {
    const userCases = await db.select().from(cases).where(eq(cases.createdBy, userId));
    await this.deleteCasesByIds(userCases.map(c => c.id));
    await db.update(cases).set({ assignedCounselorId: null }).where(eq(cases.assignedCounselorId, userId));
    await db.delete(interventions).where(eq(interventions.createdBy, userId));
    await db.delete(caseActions).where(eq(caseActions.actionBy, userId));
    await db.delete(meetings).where(eq(meetings.scheduledBy, userId));
    await db.delete(approvals).where(eq(approvals.approvedBy, userId));
    await db.delete(notifications).where(eq(notifications.recipientId, userId));
    await db.delete(auditLogs).where(eq(auditLogs.userId, userId));
  }

  async deleteCase(id: number): Promise<void> {
    await this.deleteCasesByIds([id]);
  }

  async deleteStaffProfile(id: number): Promise<void> {
    await db.delete(staffProfiles).where(eq(staffProfiles.id, id));
  }

  async deleteUser(id: string): Promise<void> {
    await this.cleanupUserReferences(id);
    await db.delete(staffProfiles).where(eq(staffProfiles.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async deleteSchool(id: number): Promise<void> {
    await db.delete(schools).where(eq(schools.id, id));
  }

  async deleteSchoolCascade(id: number): Promise<void> {
    const schoolCases = await db.select().from(cases).where(eq(cases.schoolId, id));
    await this.deleteCasesByIds(schoolCases.map(c => c.id));
    await db.delete(rolePermissions).where(eq(rolePermissions.schoolId, id));
    await db.delete(customRoles).where(eq(customRoles.schoolId, id));
    await db.delete(counselorAssignments).where(eq(counselorAssignments.schoolId, id));
    await db.delete(notifications).where(eq(notifications.schoolId, id));
    await db.delete(auditLogs).where(eq(auditLogs.schoolId, id));
    await db.delete(escalationRules).where(eq(escalationRules.schoolId, id));
    await db.delete(students).where(eq(students.schoolId, id));
    const schoolStaff = await db.select().from(staffProfiles).where(eq(staffProfiles.schoolId, id));
    for (const s of schoolStaff) {
      await this.cleanupUserReferences(s.userId);
      await db.delete(staffProfiles).where(eq(staffProfiles.id, s.id));
      await db.delete(users).where(eq(users.id, s.userId));
    }
    await db.delete(schools).where(eq(schools.id, id));
  }

  async updateUser(id: string, data: Partial<UpsertUser>): Promise<User | undefined> {
    const [user] = await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return user;
  }

  async getCases(schoolId: number): Promise<Case[]> {
    return db.select().from(cases).where(eq(cases.schoolId, schoolId)).orderBy(desc(cases.createdAt));
  }

  async getAllCases(): Promise<Case[]> {
    return db.select().from(cases).orderBy(desc(cases.createdAt));
  }

  async getCasesByUser(userId: string): Promise<Case[]> {
    return db.select().from(cases).where(eq(cases.createdBy, userId)).orderBy(desc(cases.createdAt));
  }

  async getCasesByStudentId(studentId: string): Promise<any[]> {
    const student = await this.getStudentByStudentId(studentId);
    if (!student) return [];

    const studentCases = await db
      .select()
      .from(cases)
      .where(eq(cases.studentId, student.id))
      .orderBy(desc(cases.createdAt));

    return studentCases.map((c) => ({
      ...c,
      student,
    }));
  }

  async getCase(id: number): Promise<Case | undefined> {
    const [c] = await db.select().from(cases).where(eq(cases.id, id));
    return c;
  }

  async getCaseByTicketId(ticketId: string): Promise<Case | undefined> {
    const [c] = await db.select().from(cases).where(eq(cases.ticketId, ticketId));
    return c;
  }

  async createCase(data: InsertCase & { ticketId: string }): Promise<Case> {
    const [c] = await db.insert(cases).values(data).returning();
    return c;
  }

  async updateCase(id: number, data: Partial<Case>): Promise<Case | undefined> {
    const [c] = await db.update(cases).set({ ...data, updatedAt: new Date() }).where(eq(cases.id, id)).returning();
    return c;
  }

  async getPendingApprovalCases(schoolId: number): Promise<Case[]> {
    return db
      .select()
      .from(cases)
      .where(and(eq(cases.schoolId, schoolId), eq(cases.status, "pending_academic_approval")))
      .orderBy(desc(cases.createdAt));
  }

  async getAllPendingApprovalCases(): Promise<Case[]> {
    return db
      .select()
      .from(cases)
      .where(eq(cases.status, "pending_academic_approval"))
      .orderBy(desc(cases.createdAt));
  }

  async getCaseActions(caseId: number): Promise<CaseAction[]> {
    return db.select().from(caseActions).where(eq(caseActions.caseId, caseId)).orderBy(desc(caseActions.createdAt));
  }

  async createCaseAction(data: InsertCaseAction): Promise<CaseAction> {
    const [action] = await db.insert(caseActions).values(data).returning();
    return action;
  }

  async getMeetings(schoolId: number): Promise<Meeting[]> {
    return db.select().from(meetings).where(eq(meetings.schoolId, schoolId)).orderBy(desc(meetings.meetingDate));
  }

  async getAllMeetings(): Promise<Meeting[]> {
    return db.select().from(meetings).orderBy(desc(meetings.meetingDate));
  }

  async getMeetingsByCase(caseId: number): Promise<Meeting[]> {
    return db.select().from(meetings).where(eq(meetings.caseId, caseId)).orderBy(desc(meetings.meetingDate));
  }

  async getMeeting(id: number): Promise<Meeting | undefined> {
    const [m] = await db.select().from(meetings).where(eq(meetings.id, id));
    return m;
  }

  async createMeeting(data: InsertMeeting): Promise<Meeting> {
    const [m] = await db.insert(meetings).values(data).returning();
    return m;
  }

  async updateMeeting(id: number, data: Partial<Meeting>): Promise<Meeting | undefined> {
    const [m] = await db.update(meetings).set(data).where(eq(meetings.id, id)).returning();
    return m;
  }

  async getApprovals(caseId: number): Promise<Approval[]> {
    return db.select().from(approvals).where(eq(approvals.caseId, caseId)).orderBy(desc(approvals.createdAt));
  }

  async createApproval(data: InsertApproval): Promise<Approval> {
    const [a] = await db.insert(approvals).values(data).returning();
    return a;
  }

  async createAuditLog(data: InsertAuditLog): Promise<AuditLog> {
    const [log] = await db.insert(auditLogs).values(data).returning();
    return log;
  }

  async getEscalationRules(schoolId: number): Promise<EscalationRule[]> {
    return db.select().from(escalationRules).where(eq(escalationRules.schoolId, schoolId));
  }

  async createEscalationRule(data: InsertEscalationRule): Promise<EscalationRule> {
    const [rule] = await db.insert(escalationRules).values(data).returning();
    return rule;
  }

  async getNotifications(userId: string): Promise<Notification[]> {
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, userId))
      .orderBy(desc(notifications.sentAt))
      .limit(50);
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(eq(notifications.recipientId, userId), eq(notifications.isRead, false)));
    return result?.count || 0;
  }

  async createNotification(data: InsertNotification): Promise<Notification> {
    const [n] = await db.insert(notifications).values(data).returning();
    return n;
  }

  async markNotificationRead(id: number): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.recipientId, userId), eq(notifications.isRead, false)));
  }

  async getCaseStats(schoolId: number): Promise<{ total: number; open: number; closed: number; pending: number }> {
    const allCases = await db.select().from(cases).where(eq(cases.schoolId, schoolId));
    return {
      total: allCases.length,
      open: allCases.filter((c) => c.status === "open" || c.status === "counselor_review").length,
      closed: allCases.filter((c) => c.status === "closed").length,
      pending: allCases.filter((c) => c.status === "pending_academic_approval" || c.status === "approved").length,
    };
  }

  async getAllCaseStats(): Promise<{ total: number; open: number; closed: number; pending: number }> {
    const allCases = await db.select().from(cases);
    return {
      total: allCases.length,
      open: allCases.filter((c) => c.status === "open" || c.status === "counselor_review").length,
      closed: allCases.filter((c) => c.status === "closed").length,
      pending: allCases.filter((c) => c.status === "pending_academic_approval" || c.status === "approved").length,
    };
  }

  private computeAnalytics(allCases: Case[], allMeetings: Meeting[], allStudents: Student[]) {
    const openCases = allCases.filter((c) => c.status !== "closed");
    const closedCases = allCases.filter((c) => c.status === "closed");

    const avgResolution = closedCases.length > 0
      ? closedCases.reduce((sum, c) => {
          const days = c.closedAt && c.createdAt
            ? (new Date(c.closedAt).getTime() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60 * 24)
            : 0;
          return sum + days;
        }, 0) / closedCases.length
      : 0;

    const bySeverity = ["low", "medium", "high", "critical"].map((s) => ({
      name: s.charAt(0).toUpperCase() + s.slice(1),
      value: allCases.filter((c) => c.severity === s).length,
    }));

    const byType = ["behavioral", "academic", "attendance", "bullying", "disciplinary", "other"].map((t) => ({
      name: t.charAt(0).toUpperCase() + t.slice(1),
      value: allCases.filter((c) => c.caseType === t).length,
    })).filter((d) => d.value > 0);

    const gradeMap: Record<string, number> = {};
    for (const c of allCases) {
      const student = allStudents.find((s) => s.id === c.studentId);
      if (student) {
        gradeMap[student.grade] = (gradeMap[student.grade] || 0) + 1;
      }
    }
    const byGrade = Object.entries(gradeMap).map(([grade, cnt]) => ({ grade: `Grade ${grade}`, count: cnt }));

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const trend = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear();
      const m = date.getMonth();
      const opened = allCases.filter((c) => c.createdAt && new Date(c.createdAt).getMonth() === m && new Date(c.createdAt).getFullYear() === year).length;
      const closed = closedCases.filter((c) => c.closedAt && new Date(c.closedAt).getMonth() === m && new Date(c.closedAt).getFullYear() === year).length;
      trend.push({ month, opened, closed });
    }

    return {
      totalOpen: openCases.length,
      totalClosed: closedCases.length,
      avgResolutionDays: avgResolution,
      totalEscalated: allCases.filter((c) => c.escalated).length,
      bySeverity,
      byType,
      byGrade,
      trend,
      meetingStats: {
        total: allMeetings.length,
        completed: allMeetings.filter((m) => m.status === "completed").length,
        pending: allMeetings.filter((m) => m.status === "scheduled").length,
      },
    };
  }

  async getAnalytics(schoolId: number): Promise<any> {
    const allCases = await db.select().from(cases).where(eq(cases.schoolId, schoolId));
    const allMeetings = await db.select().from(meetings).where(eq(meetings.schoolId, schoolId));
    const allStudents = await db.select().from(students).where(eq(students.schoolId, schoolId));
    return this.computeAnalytics(allCases, allMeetings, allStudents);
  }

  async getAllAnalytics(): Promise<any> {
    const allCases = await db.select().from(cases);
    const allMeetings = await db.select().from(meetings);
    const allStudents = await db.select().from(students);
    return this.computeAnalytics(allCases, allMeetings, allStudents);
  }

  async getPerSchoolAnalytics(): Promise<any[]> {
    const allSchools = await db.select().from(schools).orderBy(schools.name);
    const result = [];
    for (const school of allSchools) {
      const schoolCases = await db.select().from(cases).where(eq(cases.schoolId, school.id));
      const schoolMeetings = await db.select().from(meetings).where(eq(meetings.schoolId, school.id));
      const schoolStudents = await db.select().from(students).where(eq(students.schoolId, school.id));
      const stats = this.computeAnalytics(schoolCases, schoolMeetings, schoolStudents);
      const staffCount = await db.select({ count: count() }).from(staffProfiles).where(eq(staffProfiles.schoolId, school.id));
      result.push({
        school,
        analytics: stats,
        studentCount: schoolStudents.length,
        staffCount: staffCount[0]?.count || 0,
      });
    }
    return result;
  }
  async getCounselorAssignments(schoolId: number): Promise<CounselorAssignment[]> {
    return db.select().from(counselorAssignments).where(eq(counselorAssignments.schoolId, schoolId)).orderBy(counselorAssignments.grade);
  }

  async getCounselorAssignmentByGrade(schoolId: number, grade: string): Promise<CounselorAssignment | undefined> {
    const [assignment] = await db.select().from(counselorAssignments).where(
      and(eq(counselorAssignments.schoolId, schoolId), eq(counselorAssignments.grade, grade))
    );
    return assignment;
  }

  async createCounselorAssignment(data: InsertCounselorAssignment): Promise<CounselorAssignment> {
    const [assignment] = await db.insert(counselorAssignments).values(data).returning();
    return assignment;
  }

  async deleteCounselorAssignment(id: number): Promise<void> {
    await db.delete(counselorAssignments).where(eq(counselorAssignments.id, id));
  }

  async getCasesBySchoolAndStatus(schoolId: number, statuses: string[]): Promise<Case[]> {
    return db.select().from(cases).where(
      and(eq(cases.schoolId, schoolId), inArray(cases.status, statuses as any))
    ).orderBy(desc(cases.createdAt));
  }

  async getCustomRoles(schoolId?: number): Promise<CustomRole[]> {
    if (schoolId) {
      return db.select().from(customRoles).where(eq(customRoles.schoolId, schoolId)).orderBy(customRoles.name);
    }
    return db.select().from(customRoles).orderBy(customRoles.name);
  }

  async getCustomRole(id: number): Promise<CustomRole | undefined> {
    const [role] = await db.select().from(customRoles).where(eq(customRoles.id, id));
    return role;
  }

  async createCustomRole(data: InsertCustomRole): Promise<CustomRole> {
    const [role] = await db.insert(customRoles).values(data).returning();
    return role;
  }

  async updateCustomRole(id: number, data: Partial<InsertCustomRole>): Promise<CustomRole | undefined> {
    const [role] = await db.update(customRoles).set(data).where(eq(customRoles.id, id)).returning();
    return role;
  }

  async deleteCustomRole(id: number): Promise<void> {
    await db.delete(rolePermissions).where(eq(rolePermissions.roleName, `custom_${id}`));
    await db.delete(customRoles).where(eq(customRoles.id, id));
  }

  async getRolePermissions(roleName: string, schoolId?: number | null): Promise<RolePermission[]> {
    if (schoolId) {
      return db.select().from(rolePermissions).where(
        and(eq(rolePermissions.roleName, roleName), eq(rolePermissions.schoolId, schoolId))
      );
    }
    return db.select().from(rolePermissions).where(
      and(eq(rolePermissions.roleName, roleName), isNull(rolePermissions.schoolId))
    );
  }

  async getAllRolePermissions(schoolId?: number | null): Promise<RolePermission[]> {
    if (schoolId) {
      return db.select().from(rolePermissions).where(eq(rolePermissions.schoolId, schoolId));
    }
    return db.select().from(rolePermissions).where(isNull(rolePermissions.schoolId));
  }

  async upsertRolePermission(roleName: string, pageKey: string, allowed: boolean, schoolId?: number | null): Promise<RolePermission> {
    const existing = await db.select().from(rolePermissions).where(
      and(
        eq(rolePermissions.roleName, roleName),
        eq(rolePermissions.pageKey, pageKey),
        schoolId ? eq(rolePermissions.schoolId, schoolId) : isNull(rolePermissions.schoolId)
      )
    );
    if (existing.length > 0) {
      const [updated] = await db.update(rolePermissions).set({ allowed, updatedAt: new Date() })
        .where(eq(rolePermissions.id, existing[0].id)).returning();
      return updated;
    }
    const [created] = await db.insert(rolePermissions).values({
      roleName,
      pageKey,
      allowed,
      schoolId: schoolId || undefined,
    }).returning();
    return created;
  }

  async deleteRolePermissions(roleName: string, schoolId?: number | null): Promise<void> {
    if (schoolId) {
      await db.delete(rolePermissions).where(
        and(eq(rolePermissions.roleName, roleName), eq(rolePermissions.schoolId, schoolId))
      );
    } else {
      await db.delete(rolePermissions).where(
        and(eq(rolePermissions.roleName, roleName), isNull(rolePermissions.schoolId))
      );
    }
  }

  async getInterventions(caseId: number): Promise<Intervention[]> {
    return db.select().from(interventions).where(eq(interventions.caseId, caseId)).orderBy(desc(interventions.createdAt));
  }

  async createIntervention(data: InsertIntervention): Promise<Intervention> {
    const [intervention] = await db.insert(interventions).values(data).returning();
    return intervention;
  }
}

export const storage = new DatabaseStorage();
