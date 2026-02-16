import { db } from "./db";
import { users, schools, students, staffProfiles, escalationRules } from "@shared/schema";
import bcrypt from "bcryptjs";

export async function seedDatabase() {
  const existingSchools = await db.select().from(schools);
  if (existingSchools.length > 0) {
    console.log("Database already seeded, skipping...");
    return;
  }

  console.log("Seeding database...");

  const hashPassword = async (pw: string) => bcrypt.hash(pw, 10);

  const [school1] = await db
    .insert(schools)
    .values({
      name: "Greenfield International Academy",
      location: "1200 Education Avenue, Suite 300",
      grades: ["1","2","3","4","5","6","7","8","9","10","11","12"],
      classSections: ["A","B","C","D","E"],
    })
    .returning();

  const [school2] = await db
    .insert(schools)
    .values({
      name: "Riverside Campus",
      location: "450 River Road, Building A",
      grades: ["1","2","3","4","5","6","7","8","9","10","11","12"],
      classSections: ["A","B","C","D","E"],
    })
    .returning();

  const [school3] = await db
    .insert(schools)
    .values({
      name: "Hilltop Preparatory School",
      location: "789 Summit Drive",
      grades: ["1","2","3","4","5","6","7","8","9","10","11","12"],
      classSections: ["A","B","C","D","E"],
    })
    .returning();

  const [adminUser] = await db.insert(users).values({
    id: "admin-001",
    username: "admin",
    passwordHash: await hashPassword("Man@4546161"),
    email: "admin@greenfield.edu",
    fullName: "System Administrator",
  }).returning();

  const [teacherUser] = await db.insert(users).values({
    id: "teacher-001",
    username: "teacher",
    passwordHash: await hashPassword("teacher123"),
    email: "teacher@greenfield.edu",
    fullName: "Sarah Mitchell",
  }).returning();

  const [counselorUser] = await db.insert(users).values({
    id: "counselor-001",
    username: "counselor",
    passwordHash: await hashPassword("counselor123"),
    email: "counselor@greenfield.edu",
    fullName: "James Carter",
  }).returning();

  const [principalUser] = await db.insert(users).values({
    id: "principal-001",
    username: "principal",
    passwordHash: await hashPassword("principal123"),
    email: "principal@greenfield.edu",
    fullName: "Margaret Thompson",
  }).returning();

  const [directorateUser] = await db.insert(users).values({
    id: "directorate-001",
    username: "directorate",
    passwordHash: await hashPassword("directorate123"),
    email: "director@edu.org",
    fullName: "Robert Maxwell",
  }).returning();

  const [teacher2User] = await db.insert(users).values({
    id: "teacher-002",
    username: "teacher2",
    passwordHash: await hashPassword("teacher123"),
    email: "teacher2@riverside.edu",
    fullName: "Emily Davis",
  }).returning();

  const [counselor2User] = await db.insert(users).values({
    id: "counselor-002",
    username: "counselor2",
    passwordHash: await hashPassword("counselor123"),
    email: "counselor2@riverside.edu",
    fullName: "Michael Brown",
  }).returning();

  const [principal2User] = await db.insert(users).values({
    id: "principal-002",
    username: "principal2",
    passwordHash: await hashPassword("principal123"),
    email: "principal2@riverside.edu",
    fullName: "Linda Wilson",
  }).returning();

  const [coordinator1User] = await db.insert(users).values({
    id: "coordinator-001",
    username: "coordinator",
    passwordHash: await hashPassword("coordinator123"),
    email: "coordinator@greenfield.edu",
    fullName: "Patricia Hughes",
  }).returning();

  const [coordinator2User] = await db.insert(users).values({
    id: "coordinator-002",
    username: "coordinator2",
    passwordHash: await hashPassword("coordinator123"),
    email: "coordinator2@riverside.edu",
    fullName: "Daniel Garcia",
  }).returning();

  await db.insert(staffProfiles).values([
    { userId: adminUser.id, schoolId: school1.id, staffId: "STF-ADM-001", role: "super_admin", department: "Administration", isActive: true },
    { userId: teacherUser.id, schoolId: school1.id, staffId: "STF-TCH-001", role: "teacher", department: "Science", isActive: true },
    { userId: counselorUser.id, schoolId: school1.id, staffId: "STF-CNS-001", role: "counselor", department: "Counseling", isActive: true },
    { userId: principalUser.id, schoolId: school1.id, staffId: "STF-PRI-001", role: "principal", department: "Administration", isActive: true },
    { userId: coordinator1User.id, schoolId: school1.id, staffId: "STF-CRD-001", role: "school_coordinator", department: "Administration", isActive: true },
    { userId: directorateUser.id, schoolId: null, staffId: "STF-DIR-001", role: "super_admin", department: "Administration", isActive: true },
    { userId: teacher2User.id, schoolId: school2.id, staffId: "STF-TCH-002", role: "teacher", department: "Mathematics", isActive: true },
    { userId: counselor2User.id, schoolId: school2.id, staffId: "STF-CNS-002", role: "counselor", department: "Counseling", isActive: true },
    { userId: principal2User.id, schoolId: school2.id, staffId: "STF-PRI-002", role: "principal", department: "Administration", isActive: true },
    { userId: coordinator2User.id, schoolId: school2.id, staffId: "STF-CRD-002", role: "school_coordinator", department: "Administration", isActive: true },
  ]);

  const greenfieldStudents = [
    { studentId: "STU-001", fullName: "Sarah Johnson", grade: "9", classSection: "A", academicYear: "2025-2026", parentEmail: "m.johnson@email.com", parentPhone: "+1-555-0101", status: "active" },
    { studentId: "STU-002", fullName: "Michael Chen", grade: "10", classSection: "B", academicYear: "2025-2026", parentEmail: "l.chen@email.com", parentPhone: "+1-555-0102", status: "active" },
    { studentId: "STU-003", fullName: "Amira Patel", grade: "9", classSection: "A", academicYear: "2025-2026", parentEmail: "r.patel@email.com", parentPhone: "+1-555-0103", status: "active" },
    { studentId: "STU-004", fullName: "James Williams", grade: "11", classSection: "C", academicYear: "2025-2026", parentEmail: "d.williams@email.com", parentPhone: "+1-555-0104", status: "active" },
    { studentId: "STU-005", fullName: "Emma Rodriguez", grade: "10", classSection: "A", academicYear: "2025-2026", parentEmail: "c.rodriguez@email.com", parentPhone: "+1-555-0105", status: "active" },
    { studentId: "STU-006", fullName: "David Kim", grade: "12", classSection: "B", academicYear: "2025-2026", parentEmail: "h.kim@email.com", parentPhone: "+1-555-0106", status: "active" },
  ];

  const riversideStudents = [
    { studentId: "RSV-001", fullName: "Olivia Brown", grade: "9", classSection: "B", academicYear: "2025-2026", parentEmail: "j.brown@email.com", parentPhone: "+1-555-0107", status: "active" },
    { studentId: "RSV-002", fullName: "Noah Martinez", grade: "11", classSection: "A", academicYear: "2025-2026", parentEmail: "a.martinez@email.com", parentPhone: "+1-555-0108", status: "active" },
    { studentId: "RSV-003", fullName: "Sophia Lee", grade: "10", classSection: "C", academicYear: "2025-2026", parentEmail: "p.lee@email.com", parentPhone: "+1-555-0109", status: "active" },
    { studentId: "RSV-004", fullName: "Liam Taylor", grade: "12", classSection: "A", academicYear: "2025-2026", parentEmail: "s.taylor@email.com", parentPhone: "+1-555-0110", status: "active" },
  ];

  const hilltopStudents = [
    { studentId: "HTP-001", fullName: "Isabella Anderson", grade: "9", classSection: "C", academicYear: "2025-2026", parentEmail: "k.anderson@email.com", parentPhone: "+1-555-0111", status: "active" },
    { studentId: "HTP-002", fullName: "Ethan Thomas", grade: "11", classSection: "B", academicYear: "2025-2026", parentEmail: "m.thomas@email.com", parentPhone: "+1-555-0112", status: "active" },
  ];

  await db.insert(students).values(
    greenfieldStudents.map((s) => ({ ...s, schoolId: school1.id }))
  );
  await db.insert(students).values(
    riversideStudents.map((s) => ({ ...s, schoolId: school2.id }))
  );
  await db.insert(students).values(
    hilltopStudents.map((s) => ({ ...s, schoolId: school3.id }))
  );

  await db.insert(escalationRules).values([
    { schoolId: school1.id, severity: "critical", hoursThreshold: 24, notifyRoles: ["principal", "vp_academic"], isActive: true },
    { schoolId: school1.id, severity: "high", hoursThreshold: 48, notifyRoles: ["vp_academic"], isActive: true },
    { schoolId: school1.id, severity: "medium", hoursThreshold: 72, notifyRoles: ["counselor"], isActive: true },
    { schoolId: school2.id, severity: "critical", hoursThreshold: 24, notifyRoles: ["principal"], isActive: true },
    { schoolId: school2.id, severity: "high", hoursThreshold: 48, notifyRoles: ["counselor"], isActive: true },
    { schoolId: school3.id, severity: "critical", hoursThreshold: 24, notifyRoles: ["principal"], isActive: true },
  ]);

  console.log("Database seeded successfully!");
  console.log(`- 3 schools: ${school1.name}, ${school2.name}, ${school3.name}`);
  console.log(`- 12 students across all campuses`);
  console.log(`- 10 staff members`);
  console.log(`- 6 escalation rules`);
  console.log("Default login credentials:");
  console.log("  admin/Man@4546161, teacher/teacher123, counselor/counselor123");
  console.log("  principal/principal123, coordinator/coordinator123, directorate/directorate123 (super_admin)");
  console.log("  teacher2/teacher123, counselor2/counselor123, principal2/principal123, coordinator2/coordinator123");
  console.log("  New staff default password: Staff123");
}

export async function createProductionAdmin() {
  const existingUsers = await db.select().from(users);
  if (existingUsers.length > 0) {
    console.log("Production database already has users, skipping admin bootstrap...");
    return;
  }

  console.log("Creating production super admin account...");

  const passwordHash = await bcrypt.hash("Man@4546161", 10);

  const [adminUser] = await db.insert(users).values({
    id: "admin-001",
    username: "admin",
    passwordHash,
    email: "admin@system.edu",
    fullName: "System Administrator",
  }).returning();

  await db.insert(staffProfiles).values({
    userId: adminUser.id,
    schoolId: null,
    staffId: "STF-ADM-001",
    role: "super_admin",
    department: "Administration",
    isActive: true,
  });

  console.log("Production super admin created successfully.");
  console.log("  Username: admin");
  console.log("  Role: super_admin (cross-campus access)");
}
