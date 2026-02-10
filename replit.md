# BehaviorTrack - Student Behavior Management System

## Overview
Enterprise-grade, multi-tenant Student Behavior Management System with comprehensive RBAC, automated case workflows, parent meeting scheduling, PDF reports, analytics dashboards, and audit logging.

## Tech Stack
- **Frontend**: React 18, Vite, TailwindCSS, shadcn/ui, Recharts, wouter, TanStack Query
- **Backend**: Express.js, Drizzle ORM, PostgreSQL (Neon)
- **Auth**: Replit Auth (OpenID Connect)
- **Storage**: Replit Object Storage

## Architecture
- `shared/schema.ts` - Drizzle schema with all entity types
- `shared/models/auth.ts` - Auth-related tables (users, sessions)
- `server/routes.ts` - All API endpoints
- `server/storage.ts` - DatabaseStorage class (Drizzle ORM)
- `server/seed.ts` - Seed data (1 school, 12 students, 3 escalation rules)
- `server/replit_integrations/` - Auth and Object Storage integrations
- `client/src/App.tsx` - Root with routing, sidebar, theme provider
- `client/src/components/app-sidebar.tsx` - Role-based navigation
- `client/src/components/dashboards/` - Role-specific dashboard views
- `client/src/pages/` - All page components

## Database Entities
- schools, users, sessions, staff_profiles, students
- cases, case_actions, meetings, approvals
- audit_logs, escalation_rules, notifications

## RBAC Roles
- super_admin, principal, vp_academic, vp_operations, teacher, counselor

## Case Workflow
Open -> Counselor Review -> Pending Academic Approval -> Approved -> Closed

## API Endpoints
- GET/POST /api/cases, GET /api/cases/:id, POST /api/cases/:id/actions
- POST /api/cases/:id/submit-for-approval, /api/cases/:id/approve, /api/cases/:id/close
- GET /api/cases/:id/report (HTML/PDF report)
- GET/POST /api/meetings, POST /api/meetings/:id/minutes
- GET /api/notifications, POST /api/notifications/:id/read
- GET /api/staff/me, GET /api/schools/current
- GET /api/students/lookup/:studentId
- GET/POST /api/admin/staff, /api/admin/students, /api/admin/schools
- GET/POST /api/admin/escalation-rules
- GET /api/analytics, /api/cases/stats, /api/management/stats, /api/admin/stats

## Seed Data
- School: Greenfield International Academy
- Students: STU-001 through STU-012 (grades 9-12, sections A-C)
- 3 escalation rules (critical/24h, high/48h, medium/72h)
- New users auto-get teacher role and are assigned to first school

## User Preferences
- Dark mode toggle with localStorage persistence
- Role-based sidebar navigation

## Running
- `npm run dev` starts Express + Vite on port 5000
- `npm run db:push` pushes schema to PostgreSQL
