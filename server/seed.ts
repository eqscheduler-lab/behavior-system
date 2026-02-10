import { db } from "./db";
import { schools, students, escalationRules } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function seedDatabase() {
  const existingSchools = await db.select().from(schools);
  if (existingSchools.length > 0) {
    console.log("Database already seeded, skipping...");
    return;
  }

  console.log("Seeding database...");

  const [school] = await db
    .insert(schools)
    .values({
      name: "Greenfield International Academy",
      location: "1200 Education Avenue, Suite 300",
    })
    .returning();

  const studentData = [
    { studentId: "STU-001", firstName: "Sarah", lastName: "Johnson", grade: "9", classSection: "A", academicYear: "2025-2026", parentEmail: "m.johnson@email.com", parentPhone: "+1-555-0101", status: "active" },
    { studentId: "STU-002", firstName: "Michael", lastName: "Chen", grade: "10", classSection: "B", academicYear: "2025-2026", parentEmail: "l.chen@email.com", parentPhone: "+1-555-0102", status: "active" },
    { studentId: "STU-003", firstName: "Amira", lastName: "Patel", grade: "9", classSection: "A", academicYear: "2025-2026", parentEmail: "r.patel@email.com", parentPhone: "+1-555-0103", status: "active" },
    { studentId: "STU-004", firstName: "James", lastName: "Williams", grade: "11", classSection: "C", academicYear: "2025-2026", parentEmail: "d.williams@email.com", parentPhone: "+1-555-0104", status: "active" },
    { studentId: "STU-005", firstName: "Emma", lastName: "Rodriguez", grade: "10", classSection: "A", academicYear: "2025-2026", parentEmail: "c.rodriguez@email.com", parentPhone: "+1-555-0105", status: "active" },
    { studentId: "STU-006", firstName: "David", lastName: "Kim", grade: "12", classSection: "B", academicYear: "2025-2026", parentEmail: "h.kim@email.com", parentPhone: "+1-555-0106", status: "active" },
    { studentId: "STU-007", firstName: "Olivia", lastName: "Brown", grade: "9", classSection: "B", academicYear: "2025-2026", parentEmail: "j.brown@email.com", parentPhone: "+1-555-0107", status: "active" },
    { studentId: "STU-008", firstName: "Noah", lastName: "Martinez", grade: "11", classSection: "A", academicYear: "2025-2026", parentEmail: "a.martinez@email.com", parentPhone: "+1-555-0108", status: "active" },
    { studentId: "STU-009", firstName: "Sophia", lastName: "Lee", grade: "10", classSection: "C", academicYear: "2025-2026", parentEmail: "p.lee@email.com", parentPhone: "+1-555-0109", status: "active" },
    { studentId: "STU-010", firstName: "Liam", lastName: "Taylor", grade: "12", classSection: "A", academicYear: "2025-2026", parentEmail: "s.taylor@email.com", parentPhone: "+1-555-0110", status: "active" },
    { studentId: "STU-011", firstName: "Isabella", lastName: "Anderson", grade: "9", classSection: "C", academicYear: "2025-2026", parentEmail: "k.anderson@email.com", parentPhone: "+1-555-0111", status: "active" },
    { studentId: "STU-012", firstName: "Ethan", lastName: "Thomas", grade: "11", classSection: "B", academicYear: "2025-2026", parentEmail: "m.thomas@email.com", parentPhone: "+1-555-0112", status: "active" },
  ];

  await db.insert(students).values(
    studentData.map((s) => ({ ...s, schoolId: school.id }))
  );

  await db.insert(escalationRules).values([
    { schoolId: school.id, severity: "critical", hoursThreshold: 24, notifyRoles: ["principal", "vp_academic"], isActive: true },
    { schoolId: school.id, severity: "high", hoursThreshold: 48, notifyRoles: ["vp_academic"], isActive: true },
    { schoolId: school.id, severity: "medium", hoursThreshold: 72, notifyRoles: ["counselor"], isActive: true },
  ]);

  console.log("Database seeded successfully!");
  console.log(`- 1 school: ${school.name}`);
  console.log(`- ${studentData.length} students`);
  console.log("- 3 escalation rules");
}
