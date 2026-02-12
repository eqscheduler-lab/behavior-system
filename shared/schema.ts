export * from "./models/auth";

import { sql, relations } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  pgEnum,
  jsonb,
  serial,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export const roleEnum = pgEnum("user_role", [
  "super_admin",
  "principal",
  "vp_academic",
  "vp_operations",
  "school_coordinator",
  "teacher",
  "counselor",
]);

export const caseStatusEnum = pgEnum("case_status", [
  "open",
  "counselor_review",
  "pending_academic_approval",
  "approved",
  "closed",
]);

export const severityEnum = pgEnum("severity_level", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const caseTypeEnum = pgEnum("case_type", [
  "behavioral",
  "academic",
  "attendance",
  "bullying",
  "disciplinary",
  "other",
]);

export const schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  location: text("location"),
  logoUrl: text("logo_url"),
  defaultLanguage: varchar("default_language", { length: 10 }).default("en"),
  grades: text("grades").array().default(sql`ARRAY[]::text[]`),
  classSections: text("class_sections").array().default(sql`ARRAY[]::text[]`),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSchoolSchema = createInsertSchema(schools).omit({
  id: true,
  createdAt: true,
});
export type InsertSchool = z.infer<typeof insertSchoolSchema>;
export type School = typeof schools.$inferSelect;

export const staffProfiles = pgTable("staff_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  schoolId: integer("school_id").references(() => schools.id),
  staffId: varchar("staff_id", { length: 50 }).notNull(),
  role: roleEnum("role").notNull().default("teacher"),
  department: varchar("department", { length: 100 }),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStaffProfileSchema = createInsertSchema(staffProfiles).omit({
  id: true,
  createdAt: true,
});
export type InsertStaffProfile = z.infer<typeof insertStaffProfileSchema>;
export type StaffProfile = typeof staffProfiles.$inferSelect;

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  studentId: varchar("student_id", { length: 50 }).notNull().unique(),
  schoolId: integer("school_id").notNull().references(() => schools.id),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  grade: varchar("grade", { length: 20 }).notNull(),
  classSection: varchar("class_section", { length: 20 }).notNull(),
  academicYear: varchar("academic_year", { length: 20 }).notNull(),
  parentEmail: varchar("parent_email", { length: 255 }),
  parentPhone: varchar("parent_phone", { length: 30 }),
  status: varchar("status", { length: 20 }).default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStudentSchema = createInsertSchema(students).omit({
  id: true,
  createdAt: true,
});
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof students.$inferSelect;

export const cases = pgTable("cases", {
  id: serial("id").primaryKey(),
  ticketId: varchar("ticket_id", { length: 30 }).notNull().unique(),
  schoolId: integer("school_id").notNull().references(() => schools.id),
  studentId: integer("student_id").notNull().references(() => students.id),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  assignedCounselorId: varchar("assigned_counselor_id").references(() => users.id),
  caseType: caseTypeEnum("case_type").notNull(),
  severity: severityEnum("severity").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  status: caseStatusEnum("status").notNull().default("open"),
  studentName: varchar("student_name", { length: 200 }),
  studentGrade: varchar("student_grade", { length: 20 }),
  studentClassSection: varchar("student_class_section", { length: 20 }),
  studentParentEmail: varchar("student_parent_email", { length: 255 }),
  studentParentPhone: varchar("student_parent_phone", { length: 30 }),
  attachments: text("attachments").array(),
  escalated: boolean("escalated").default(false),
  escalatedAt: timestamp("escalated_at"),
  closedAt: timestamp("closed_at"),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCaseSchema = createInsertSchema(cases).omit({
  id: true,
  ticketId: true,
  createdAt: true,
  updatedAt: true,
  escalated: true,
  escalatedAt: true,
  closedAt: true,
});
export type InsertCase = z.infer<typeof insertCaseSchema>;
export type Case = typeof cases.$inferSelect;

export const caseActions = pgTable("case_actions", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull().references(() => cases.id),
  actionBy: varchar("action_by").notNull().references(() => users.id),
  actionType: varchar("action_type", { length: 50 }).notNull(),
  notes: text("notes").notNull(),
  recommendations: text("recommendations"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCaseActionSchema = createInsertSchema(caseActions).omit({
  id: true,
  createdAt: true,
});
export type InsertCaseAction = z.infer<typeof insertCaseActionSchema>;
export type CaseAction = typeof caseActions.$inferSelect;

export const meetings = pgTable("meetings", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull().references(() => cases.id),
  schoolId: integer("school_id").notNull().references(() => schools.id),
  scheduledBy: varchar("scheduled_by").notNull().references(() => users.id),
  meetingType: varchar("meeting_type", { length: 30 }).default("parent_meeting"),
  meetingDate: timestamp("meeting_date").notNull(),
  location: varchar("location", { length: 255 }),
  participants: text("participants").array(),
  staffParticipantIds: text("staff_participant_ids").array(),
  parentEmail: varchar("parent_email", { length: 255 }),
  agenda: text("agenda"),
  minutes: text("minutes"),
  minutesSubmitted: boolean("minutes_submitted").default(false),
  status: varchar("status", { length: 30 }).default("scheduled"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMeetingSchema = createInsertSchema(meetings).omit({
  id: true,
  createdAt: true,
  minutesSubmitted: true,
});
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type Meeting = typeof meetings.$inferSelect;

export const counselorAssignments = pgTable("counselor_assignments", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").notNull().references(() => schools.id),
  counselorUserId: varchar("counselor_user_id").notNull().references(() => users.id),
  grade: varchar("grade", { length: 20 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCounselorAssignmentSchema = createInsertSchema(counselorAssignments).omit({
  id: true,
  createdAt: true,
});
export type InsertCounselorAssignment = z.infer<typeof insertCounselorAssignmentSchema>;
export type CounselorAssignment = typeof counselorAssignments.$inferSelect;

export const approvals = pgTable("approvals", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull().references(() => cases.id),
  approvedBy: varchar("approved_by").notNull().references(() => users.id),
  decision: varchar("decision", { length: 20 }).notNull(),
  comments: text("comments"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertApprovalSchema = createInsertSchema(approvals).omit({
  id: true,
  createdAt: true,
});
export type InsertApproval = z.infer<typeof insertApprovalSchema>;
export type Approval = typeof approvals.$inferSelect;

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  schoolId: integer("school_id").references(() => schools.id),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }).notNull(),
  entityId: varchar("entity_id", { length: 100 }),
  details: jsonb("details"),
  ipAddress: varchar("ip_address", { length: 45 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

export const escalationRules = pgTable("escalation_rules", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").notNull().references(() => schools.id),
  severity: severityEnum("severity").notNull(),
  hoursThreshold: integer("hours_threshold").notNull(),
  notifyRoles: text("notify_roles").array(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEscalationRuleSchema = createInsertSchema(escalationRules).omit({
  id: true,
  createdAt: true,
});
export type InsertEscalationRule = z.infer<typeof insertEscalationRuleSchema>;
export type EscalationRule = typeof escalationRules.$inferSelect;

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id),
  recipientId: varchar("recipient_id").references(() => users.id),
  recipientEmail: varchar("recipient_email", { length: 255 }),
  subject: varchar("subject", { length: 255 }).notNull(),
  body: text("body").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  relatedCaseId: integer("related_case_id").references(() => cases.id),
  isRead: boolean("is_read").default(false),
  sentAt: timestamp("sent_at").defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  sentAt: true,
  isRead: true,
});
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

export const customRoles = pgTable("custom_roles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  schoolId: integer("school_id").references(() => schools.id),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomRoleSchema = createInsertSchema(customRoles).omit({
  id: true,
  createdAt: true,
});
export type InsertCustomRole = z.infer<typeof insertCustomRoleSchema>;
export type CustomRole = typeof customRoles.$inferSelect;

export const rolePermissions = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  roleName: varchar("role_name", { length: 100 }).notNull(),
  pageKey: varchar("page_key", { length: 100 }).notNull(),
  allowed: boolean("allowed").default(true),
  schoolId: integer("school_id").references(() => schools.id),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRolePermissionSchema = createInsertSchema(rolePermissions).omit({
  id: true,
  updatedAt: true,
});
export type InsertRolePermission = z.infer<typeof insertRolePermissionSchema>;
export type RolePermission = typeof rolePermissions.$inferSelect;

export const interventions = pgTable("interventions", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull().references(() => cases.id),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  interventionType: varchar("intervention_type", { length: 50 }).notNull(),
  description: text("description").notNull(),
  outcome: text("outcome"),
  followUpDate: timestamp("follow_up_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInterventionSchema = createInsertSchema(interventions).omit({
  id: true,
  createdAt: true,
});
export type InsertIntervention = z.infer<typeof insertInterventionSchema>;
export type Intervention = typeof interventions.$inferSelect;

export const usersRelations = relations(users, ({ many }) => ({
  staffProfiles: many(staffProfiles),
  createdCases: many(cases, { relationName: "createdCases" }),
  assignedCases: many(cases, { relationName: "assignedCases" }),
}));

export const schoolsRelations = relations(schools, ({ many }) => ({
  staffProfiles: many(staffProfiles),
  students: many(students),
  cases: many(cases),
  escalationRules: many(escalationRules),
}));

export const staffProfilesRelations = relations(staffProfiles, ({ one }) => ({
  user: one(users, { fields: [staffProfiles.userId], references: [users.id] }),
  school: one(schools, { fields: [staffProfiles.schoolId], references: [schools.id] }),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  school: one(schools, { fields: [students.schoolId], references: [schools.id] }),
  cases: many(cases),
}));

export const casesRelations = relations(cases, ({ one, many }) => ({
  school: one(schools, { fields: [cases.schoolId], references: [schools.id] }),
  student: one(students, { fields: [cases.studentId], references: [students.id] }),
  creator: one(users, { fields: [cases.createdBy], references: [users.id], relationName: "createdCases" }),
  counselor: one(users, { fields: [cases.assignedCounselorId], references: [users.id], relationName: "assignedCases" }),
  actions: many(caseActions),
  meetings: many(meetings),
  approvals: many(approvals),
}));

export const caseActionsRelations = relations(caseActions, ({ one }) => ({
  case: one(cases, { fields: [caseActions.caseId], references: [cases.id] }),
  actor: one(users, { fields: [caseActions.actionBy], references: [users.id] }),
}));

export const meetingsRelations = relations(meetings, ({ one }) => ({
  case: one(cases, { fields: [meetings.caseId], references: [cases.id] }),
  school: one(schools, { fields: [meetings.schoolId], references: [schools.id] }),
  scheduler: one(users, { fields: [meetings.scheduledBy], references: [users.id] }),
}));

export const approvalsRelations = relations(approvals, ({ one }) => ({
  case: one(cases, { fields: [approvals.caseId], references: [cases.id] }),
  approver: one(users, { fields: [approvals.approvedBy], references: [users.id] }),
}));
