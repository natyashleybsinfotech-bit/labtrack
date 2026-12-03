# LabTrack — Computer Laboratory Asset & Maintenance Management System

A centralized, database-driven web application built for university System Administration and Maintenance operations.

---

## 1. System Overview

LabTrack centralizes laboratory equipment inventory, tracks hardware conditions, records complete diagnostic and service histories, enforces role-based access control (Administrator & Technician), maintains immutable audit trails, and provides automated SQL database backup with isolated sandbox restoration testing.

### Key Capabilities

- **Role-Based Workstations**:
  - **System Administrator**: Full inventory governance, user account management, append-only security audit trail, and database backup & isolated restoration testing.
  - **Laboratory Technician**: Focused work queue, hardware fault reporting, diagnostic notes logging, service progress updates, and verified repair completion.
- **Relational Integrity & Business Logic**:
  - Creating an active maintenance report automatically transitions the affected hardware condition to **Under Maintenance**.
  - Maintenance tickets include a due date and are marked **Overdue** when still open after that date.
  - Completing a repair requires diagnosis, actions taken, and resolution notes, and automatically recalculates the asset's condition back to **Operational** only if no other active unresolved issues remain.
  - Assets with historical maintenance records are protected against permanent accidental deletion and are instead formally decommissioned as **Retired**.
  - Deactivating an account preserves all historical tickets and audit records while immediately terminating authentication sessions.
  - The sole active Administrator account cannot be deactivated.
- **Inventory & Reporting**:
  - Search, filter, and sort assets; review each asset's maintenance history and last-updated date.
  - Review dashboard totals and asset condition summaries by laboratory room.
  - Print asset and maintenance lists or export them as CSV.
  - Administrators can import up to 500 assets at a time from CSV. Required columns are `Asset Code`, `Equipment Name`, `Category`, and `Laboratory Location`. Optional columns are `Brand`, `Model`, `Serial Number`, `Workstation`, `Status`, `Acquisition Date` (YYYY-MM-DD), and `Specifications`. Duplicate asset codes or serial numbers reject the entire import.
- **Disaster Recovery & Safe Verification**:
  - Generates timestamped SQL backup dumps with SHA-256 cryptographic checksums.
  - Features an **Isolated Restoration Sandbox** that tests backup dumps inside an isolated database, verifying table row counts and foreign-key integrity without modifying the active production database.

---

## 2. Default Test Credentials

For evaluation and testing, LabTrack comes pre-seeded with sample laboratories and accounts:

| Role | Username | Email | Password | Access Scope |
|------|----------|-------|----------|--------------|
| **System Administrator** | `admin` | `admin` | `admin123` | All modules, Users, Audit, Backups |
| **Laboratory Technician** | `ash.tech` | `ash.tech` | `ash123` | Assets, Assigned Tasks, Maintenance |

*These are weak demo credentials for local testing only. Change them before exposing the app to a network or using real data.*

New accounts created by an Administrator start with the temporary password `default123` and must set a new password of at least 8 characters before they can use the system.

---

## 3. Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide React, Recharts (Doughnut charts, Bar charts)
- **Backend API**: Node.js, Express, TypeScript, tsx
- **Session Security**: HTTP-only secure cookie sessions, bcrypt password hashing, login rate limiting
- **Development Database**: Persistent SQLite database stored at `data/labtrack.sqlite` with active foreign-key constraints, indexes, and ACID transactions.
- **Production Database**: MySQL 8.0+ / MariaDB 10.5+ schema provided at `database/schema.mysql.sql` with migration guide at `database/MIGRATION_GUIDE.md`.

---

## 4. Database Architecture (5 Core Tables)

1. `users`: System administrative and technician accounts, role permissions, bcrypt password hashes, and session tracking.
2. `assets`: Hardware inventory with asset codes, category, brand, model, serial number, lab room, workstation ID, specs, and operational status.
3. `maintenance_records`: Maintenance tickets, priority, diagnostic notes, actions taken, resolution details, and timestamps.
4. `audit_logs`: Immutable security audit trail recording user logins, state changes, and JSON diffs of previous/new values.
5. `backup_records`: Archive of timestamped SQL backups, storage paths, file sizes, SHA-256 checksums, and sandbox restore test results.

---

## 5. Development & Running Tests

```bash
# Start development server on port 3000
npm run dev

# Run TypeScript linter
npm run lint

# Compile production build
npm run build

# Run automated 17-step end-to-end verification scenario
npx tsx test_e2e_scenario.ts
```
