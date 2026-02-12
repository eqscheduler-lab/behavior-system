# BehaviorTrack - Student Behavior Management System

## Overview
Enterprise-grade, multi-tenant Student Behavior Management System with comprehensive RBAC, automated case workflows, parent meeting scheduling, PDF reports, analytics dashboards, and audit logging. Features custom username/password authentication with bcrypt hashing and multi-campus isolation with a directorate role for cross-campus oversight.

## Tech Stack
- **Frontend**: React 18, Vite, TailwindCSS, shadcn/ui, Recharts, wouter, TanStack Query
- **Backend**: Express.js, Drizzle ORM, PostgreSQL (Neon)
- **Auth**: Custom username/password authentication (bcrypt + express-session, httpOnly cookies)
- **Storage**: Replit Object Storage

## Architecture
- `shared/schema.ts` - Drizzle schema with all entity types
- `shared/models/auth.ts` - Auth-related tables (users with username/passwordHash/fullName, sessions)
- `server/routes.ts` - All API endpoints (directorate-aware)
- `server/storage.ts` - DatabaseStorage class with directorate cross-campus methods
- `server/seed.ts` - Seed data (3 schools, 12 students, 8 users, 6 escalation rules)
- `server/replit_integrations/auth/` - Custom auth module (login, logout, session, middleware)
- `client/src/App.tsx` - Root with routing, sidebar, theme provider
- `client/src/components/app-sidebar.tsx` - Role-based navigation with logout
- `client/src/components/dashboards/` - Role-specific dashboard views
- `client/src/pages/` - All page components including directorate and student-history

## Database Entities
- schools, users, sessions, staff_profiles, students
- cases, case_actions, meetings, approvals
- audit_logs, escalation_rules, notifications

## RBAC Roles
- super_admin, principal, vp_academic, vp_operations, school_coordinator, teacher, counselor, directorate
- Directorate has null schoolId and cross-campus access to all data
- School Coordinator acts as school-level admin: manages staff, students, settings, approvals, and analytics for their assigned school

## Multi-Campus Architecture
- 3 Schools: Greenfield International Academy, Riverside Campus, Hilltop Preparatory School
- Each school operates independently with its own students, staff, and cases
- Directorate role has system-wide access with per-school and overall analytics

## Case Workflow
Open -> Counselor Review (with optional meeting scheduling) -> VP Operations Review -> Approved -> Closed
- Counselors can optionally schedule parent meetings when adding actions
- Meeting minutes must be recorded before submitting for VP Operations review
- VP Operations reviews counselor actions, meeting info, and minutes before approving/rejecting
- PDF reports include QR code for document verification

## API Endpoints
- POST /api/auth/login, POST /api/auth/logout, GET /api/auth/user, POST /api/auth/change-password
- GET/POST /api/cases, GET /api/cases/:id, POST /api/cases/:id/actions
- POST /api/cases/:id/submit-for-approval, /api/cases/:id/approve, /api/cases/:id/close
- GET /api/cases/:id/report (HTML/PDF report)
- GET /api/students/history/:studentId (case history search)
- GET/POST /api/meetings, POST /api/meetings/:id/minutes
- GET /api/notifications, POST /api/notifications/:id/read
- GET /api/staff/me, GET /api/schools/current
- GET /api/students/lookup/:studentId
- GET/POST /api/admin/staff, /api/admin/students, /api/admin/schools
- GET/POST /api/admin/escalation-rules
- GET /api/analytics, /api/cases/stats, /api/management/stats, /api/admin/stats
- GET /api/directorate/per-school-analytics

## Seed Data / Demo Credentials
- admin / Man@4546161 (super_admin at Greenfield)
- teacher / teacher123 (teacher at Greenfield)
- counselor / counselor123 (counselor at Greenfield)
- principal / principal123 (principal at Greenfield)
- coordinator / coordinator123 (school_coordinator at Greenfield)
- directorate / directorate123 (directorate - cross-campus)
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
