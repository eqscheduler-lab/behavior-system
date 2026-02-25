# BehaviorTrack - Student Behavior Management System

## Overview
Enterprise-grade, multi-tenant Student Behavior Management System with comprehensive RBAC, automated case workflows, parent meeting scheduling, PDF reports, analytics dashboards, and audit logging. Features custom username/password authentication with bcrypt hashing and multi-campus isolation with super_admin cross-campus oversight (null schoolId = cross-campus access).

## Tech Stack
- **Frontend**: React 18, Vite, TailwindCSS, shadcn/ui, Recharts, wouter, TanStack Query
- **Backend**: Express.js, Drizzle ORM, PostgreSQL (Neon)
- **Auth**: Custom username/password authentication (bcrypt + express-session, httpOnly cookies)
- **Storage**: Replit Object Storage

## Architecture
- `shared/schema.ts` - Drizzle schema with all entity types
- `shared/models/auth.ts` - Auth-related tables (users with username/passwordHash/fullName, sessions)
- `server/routes.ts` - All API endpoints (cross-campus aware via null schoolId)
- `server/storage.ts` - DatabaseStorage class with cross-campus methods
- `server/seed.ts` - Seed data (3 schools, 12 students, 10 users, 6 escalation rules)
- `server/replit_integrations/auth/` - Custom auth module (login, logout, session, middleware)
- `client/src/App.tsx` - Root with routing, sidebar, theme provider
- `client/src/components/app-sidebar.tsx` - Role-based navigation with logout
- `client/src/components/dashboards/` - Role-specific dashboard views
- `client/src/pages/` - All page components including cross-campus overview and student-history

## Database Entities
- schools, users, sessions, staff_profiles, students
- cases, case_actions, meetings, approvals
- audit_logs, escalation_rules, notifications

## RBAC Roles
- super_admin, principal, vp_academic, vp_operations, school_coordinator, teacher, counselor
- super_admin with null schoolId = cross-campus access to all data (the "directorate" account)
- super_admin with a schoolId = school-level super admin
- School Coordinator acts as school-level admin: manages staff, students, settings, approvals, and analytics for their assigned school

## Multi-Campus Architecture
- 3 Schools: Greenfield International Academy, Riverside Campus, Hilltop Preparatory School
- Each school operates independently with its own students, staff, and cases
- Cross-campus super_admin (null schoolId) has system-wide access with per-school and overall analytics

## Case Workflow
Open -> Counselor Review (with optional meeting scheduling) -> VP Operations Review -> Approved -> Closed
- Counselors can optionally schedule parent meetings when adding actions
- Meeting minutes must be recorded before submitting for VP Operations review
- VP Operations reviews counselor actions, meeting info, and minutes before approving/rejecting
- PDF reports include QR code for document verification (encodes verification URL)
- Email notifications sent to counselors when new case is created (via SendGrid)
- Email notifications sent to reviewers when case is submitted for VP Operations review (via SendGrid)
- Case reassignment: counselors, VP operations, principals, and super admins can reassign cases to any counselor at the same school
- Auto data sync: queries refetch every 30 seconds and on window focus (staleTime: 15s)
- Reminder emails: automated scheduler (every 6 hours) sends reminders to counselors (open/counselor_review cases) and VP Operations (pending_academic_approval cases)
- Manual reminder trigger: POST /api/admin/send-reminders (super_admin, principal, school_coordinator only) with "Send Reminders" button on admin dashboard

## API Endpoints
- POST /api/auth/login, POST /api/auth/logout, GET /api/auth/user, POST /api/auth/change-password
- GET/POST /api/cases, GET /api/cases/:id, POST /api/cases/:id/actions
- POST /api/cases/:id/submit-for-approval, /api/cases/:id/approve, /api/cases/:id/close
- GET /api/cases/:id/report (HTML/PDF report)
- GET /api/public/verify/:ticketId (public QR verification)
- GET /api/students/history/:studentId (case history search)
- GET/POST /api/meetings, POST /api/meetings/:id/minutes
- GET /api/notifications, POST /api/notifications/:id/read
- GET /api/staff/me, GET /api/schools/current
- GET /api/students/lookup/:studentId
- GET/POST /api/admin/staff, /api/admin/students, /api/admin/schools
- GET/POST /api/admin/escalation-rules
- GET /api/analytics, /api/cases/stats, /api/management/stats, /api/admin/stats
- GET /api/cross-campus/per-school-analytics
- POST /api/admin/send-reminders (manual trigger for pending action reminders)

## Seed Data / Demo Credentials
- admin / Man@4546161 (super_admin at Greenfield)
- teacher / teacher123 (teacher at Greenfield)
- counselor / counselor123 (counselor at Greenfield)
- principal / principal123 (principal at Greenfield)
- coordinator / coordinator123 (school_coordinator at Greenfield)
- directorate / directorate123 (super_admin - cross-campus, null schoolId)
- teacher2 / teacher123 (teacher at Riverside)
- counselor2 / counselor123 (counselor at Riverside)
- principal2 / principal123 (principal at Riverside)
- coordinator2 / coordinator123 (school_coordinator at Riverside)

## User Preferences
- Dark mode toggle with localStorage persistence
- Role-based sidebar navigation
- Landing page is the login page directly

## Running
- `npm run dev` starts Express + Vite on port 5000
- `npm run db:push` pushes schema to PostgreSQL
