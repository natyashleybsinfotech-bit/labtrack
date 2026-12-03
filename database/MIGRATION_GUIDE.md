# LabTrack Database Architecture & Migration Guide

## Overview

LabTrack is architected with a database-agnostic repository layer following standard enterprise System Administration specifications.

- **Development & Demonstration Mode**: Persistent SQLite database stored at `data/labtrack.sqlite`. Fully relational with active foreign-key enforcement, ACID transactions, index structures, automated SQL backup dumps (`.sql`), and isolated restoration verification sandbox.
- **Production Mode**: MySQL 8.0+ or MariaDB 10.5+ with InnoDB storage engine, `utf8mb4_unicode_ci` charset, foreign-key constraints, and parameterized queries.

---

## 1. Migrating to MySQL / MariaDB

### Step 1: Create Database and Apply Schema

Create the `labtrack_db` database and apply `database/schema.mysql.sql` using a MySQL account with schema privileges. The application verifies all five tables at startup and creates missing tables if permitted.
On startup, it also adds the nullable `due_date` column to an existing `maintenance_records` table when needed.

For remote MySQL servers, use TLS (`MYSQL_SSL="true"`) and a non-empty password. If the server does not support TLS, connect through an encrypted SSH/VPN tunnel and configure the app to use the tunnel's local address.

```bash
mysql -h <host> -P <port> -u <username> -p < database/schema.mysql.sql
```

This creates the database `labtrack_db` and initializes the 5 relational tables:
1. `users`
2. `assets`
3. `maintenance_records`
4. `audit_logs`
5. `backup_records`

### Step 2: Configure Environment Variables

In your production `.env` file, configure the MySQL connection parameters:

```env
# Database Mode: 'mysql' or 'sqlite' (defaults to 'sqlite' if unspecified or during local preview)
DB_TYPE="mysql"
MYSQL_HOST="localhost"
MYSQL_PORT="3306"
MYSQL_USER="labtrack_admin"
MYSQL_PASSWORD="SecureProductionPasswordHere!"
MYSQL_DATABASE="labtrack_db"
# Use true for remote MySQL; false is only appropriate for a local connection.
MYSQL_SSL="false"

# Session Security Secret
SESSION_SECRET="your-high-entropy-64-char-random-secret"
NODE_ENV="production"
PORT="3000"
```

Do not commit `.env` or share database passwords in chat. For remote MySQL, set `MYSQL_SSL="true"` and configure a trusted server certificate as required by the hosting provider. If using a tunnel, point `MYSQL_HOST` and `MYSQL_PORT` to the local tunnel endpoint instead.

### Step 3: Seed Initial Accounts (Optional)

The application seeds the default accounts on startup only when the `users` table is empty. There is no separate `seed:mysql` npm command.

---

## 2. Table Relationship Matrix

| Table | Primary Key | Foreign Keys | Relationship |
|-------|-------------|--------------|--------------|
| `users` | `id` | None | Parent to `assets`, `maintenance_records`, `audit_logs`, `backup_records` |
| `assets` | `id` | `created_by_user_id` -> `users(id)` | 1 Asset has Many `maintenance_records` |
| `maintenance_records` | `id` | `asset_id` -> `assets(id)`<br>`reported_by_user_id` -> `users(id)`<br>`assigned_technician_id` -> `users(id)` | Belongs to 1 Asset; Many records to 1 Technician |
| `audit_logs` | `id` | `actor_user_id` -> `users(id)` | Append-only system audit log |
| `backup_records` | `id` | `created_by_user_id` -> `users(id)` | Backup files & isolated restore testing history |

---

## 3. Database Integrity & Business Rules

1. **Deletion Safety**: `assets` with existing maintenance records are protected via `ON DELETE RESTRICT`. Assets are marked `Retired` rather than permanently dropped to preserve institutional audit trails.
2. **Maintenance Status Cascades**: Creating an active maintenance report shifts the asset's condition to `Under Maintenance`. Completing a repair only shifts the asset to `Operational` if no other unresolved maintenance reports exist for that asset.
3. **Audit Trail**: Every state change (asset edits, technician assignments, repair completion, user deactivations, backup creation, and restore verification tests) is automatically appended to `audit_logs` with actor ID, module, action, and JSON diffs of previous and updated values.
