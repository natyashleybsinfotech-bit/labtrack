# LabTrack — Production Deployment & Presentation Guide

## 1. System Overview

LabTrack is a centralized computer laboratory asset and maintenance management system built for university administration and IT operations.

- **Frontend**: React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend API**: Node.js, Express, TypeScript, tsx
- **Active Relational Database**: MySQL 8.0+ / MariaDB (InnoDB, `utf8mb4_unicode_ci`, ACID transactions, foreign keys)
- **Automatic Fallback**: Persistent SQLite (`data/labtrack.sqlite`) if MySQL is offline

---

## 2. Quick Start for Presentation & Production

### Prerequisite: Start MySQL (XAMPP)
Make sure MySQL / MariaDB is started in XAMPP:
- Open **XAMPP Control Panel** and click **Start** beside MySQL (Port 3306).
- Or run in terminal:
  ```powershell
  Start-Process "C:\xampp\mysql\bin\mysqld.exe" -ArgumentList "--defaults-file=C:\xampp\mysql\bin\my.ini --standalone"
  ```

### Step 1: Start the Application
```bash
npm run dev
# or for production mode:
npm run build
npm start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 3. Pre-Seeded Accounts

| Role | Username | Password | Access Scope |
|------|----------|----------|--------------|
| **System Administrator** | `admin` | `admin123` | Full governance: Dashboard, Assets, Maintenance, User Management, Audit Logs, Database Backups & Sandbox Restore |
| **Laboratory Technician** | `ash.tech` | `ash123` | Operational queue: View assets, report faults, record diagnostic notes, and complete repairs |

---

## 4. Key Management Commands

- **Reset Data to Zero (Clean Presentation State)**:
  ```bash
  npm run reset
  ```
  *Keeps user accounts intact, wipes all test assets, tickets, and backups back to zero.*

- **Run Automated 17-Step Verification Suite**:
  ```bash
  npm run test:e2e
  ```
  *Executes full end-to-end scenario covering asset registration, duplicate checks, ticket filing, auto-transitions, diagnostic notes, repair completion, audit logs, backup generation, and isolated sandbox restore test.*

- **Compile Production Build**:
  ```bash
  npm run build
  ```

- **Type Check**:
  ```bash
  npm run lint
  ```

---

## 5. Database Configuration (`.env`)

```env
# Switch between 'mysql' and 'sqlite'
DB_TYPE="mysql"
MYSQL_HOST="localhost"
MYSQL_PORT="3306"
MYSQL_USER="root"
MYSQL_PASSWORD=""
MYSQL_DATABASE="labtrack_db"

PORT="3000"
```

