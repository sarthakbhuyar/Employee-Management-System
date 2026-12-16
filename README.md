<div align="center">

# 🏢 PeopleCore EMS — Enterprise Employee Management System

**A modern, full-stack Workforce, Payroll, Treasury & People Operations Platform**

[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](#)
[![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)](#)
[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](#)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](#)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](#)
[![JWT Security](https://img.shields.io/badge/Auth-JWT_%2B_BCrypt-10B981?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](#)

---

*Built with enterprise UI craft, strict Role-Based Access Control (RBAC), masked financial data handling, and a complete 12-table normalized relational schema.*

</div>

---

## 📖 Table of Contents

- [✨ Project Overview](#-project-overview)
- [🎯 Core Modules & Features](#-core-modules--features)
- [👥 User Roles & Access Matrix](#-user-roles--access-matrix)
- [🛠️ Technology Stack](#️-technology-stack)
- [🗂️ Repository Structure](#️-repository-structure)
- [🗄️ Database Schema (12 Tables)](#️-database-schema-12-tables)
- [🚀 Local Setup & Installation](#-local-setup--installation)
- [🔌 REST API Reference](#-rest-api-reference)
- [🔐 Security Architecture](#-security-architecture)
- [🧪 Postman & Verification Checklist](#-postman--verification-checklist)

---

## ✨ Project Overview

**PeopleCore EMS** is an end-to-end **Employee Management System** engineered to digitize HR operations, payroll governance, treasury transactions, attendance tracking, and employee self-service inside a unified web platform.

It ships with **two synchronized backend implementations** sharing the same normalized relational schema and RESTful API contract:

1. **⚡ Live Integrated Runtime (`Node.js + Express + SQLite`)**: Runs out-of-the-box on port `3000` with Vite + React 19, automatic schema initialization, realistic seeded workforce data, and zero external DB setup required.
2. **☕ Java Full-Stack Reference Backend (`Spring Boot 3.x + Java 21 + MySQL 8.x`)**: Located in `spring-boot-backend/` alongside `database/employee_management_db.sql`—ideal for Java Full Stack academic demonstrations, technical interviews, and enterprise MySQL deployments.

---

## 🎯 Core Modules & Features

### 🔐 1. Authentication & Security
- ✦ **First-Run Admin Bootstrap** — Initialize the primary system administrator securely on initial launch.
- ✦ **Employee Portal Activation** — Employees in the HR directory can claim and activate their login credentials.
- ✦ **JWT + BCrypt Authentication** — Passwords hashed with BCrypt (`bcryptjs` / Spring `BCryptPasswordEncoder`) and stateless Bearer JWT tokens kept strictly in memory.
- ✦ **Password Visibility Toggle & Validation** — Real-time client and server input validation.

### 📊 2. Executive Admin Dashboard
- ✦ **6-Card KPI Strip** — Total Employees, Active Roster, Pending Leaves, Departments, Average Salary, and Q4 Appraisal Score.
- ✦ **Interactive Recharts Analytics**:
  - 📈 *Attendance Pulse* (Area chart: Present vs. Leave/Absent trends)
  - 📊 *Department Headcount* (Bar chart by organizational unit)
  - 🍩 *Roster Status Split* (Donut chart: Active / On Leave / Inactive)
- ✦ **Quick-Action Workflows** — Approve/Reject pending leaves directly from the dashboard, publish HR policy announcements, and inspect the live **HR Audit Trail**.

### 🧑‍💼 3. Employee Directory & Lifecycle CRUD
- ✦ **Full CRUD Lifecycle** — Create, inspect, edit, and safely delete employee records with confirmation modals.
- ✦ **Search, Multi-Filter & Pagination** — Instant filtering by keyword (name, email, ID), department, designation, and employment status (`ACTIVE`, `ON_LEAVE`, `INACTIVE`).
- ✦ **Granular Controls** — Toggle per-employee `salary_visible` privacy flags and provision/reset portal passwords directly from the directory.

### 🏢 4. Departments & Interactive Org Chart
- ✦ **Department Management** — Manage units, department heads, descriptions, and live employee counts.
- ✦ **Visual Organization Chart** — Hierarchical department-to-member cards displaying headcount and total departmental salary budgets.

### 📅 5. Attendance Management
- ✦ **Daily Attendance Marking** — Log check-in/check-out times and statuses (`PRESENT`, `ABSENT`, `HALF_DAY`, `LEAVE`).
- ✦ **Personal & Company History** — Filter by date or employee with automatic attendance percentage calculation.

### 🌴 6. Leave Requests & Approval Workflow
- ✦ **Self-Service Leave Filing** — Employees submit `ANNUAL`, `SICK`, `CASUAL`, or `UNPAID` requests with automatic day-count computation.
- ✦ **Admin Review Queue** — Approve or decline requests with reviewer notes and audit log recording.

### 🏆 7. Performance Reviews & Appraisals
- ✦ **Structured Evaluations** — Track review periods (e.g., `Q4 2026`), `1–5` star ratings, goal completion (`goals_completed / goals_total`), strengths, and qualitative feedback.

### 💵 8. Payroll & Printable Payslips
- ✦ **Automated Pay Breakdown** — Calculate net salary from `Basic + Allowances - Deductions`.
- ✦ **Print-Ready Payslip Modal** — Clean `@media print` styled payslip preview ready for PDF export or printing.

### 🏦 9. Company Salary Transactions & Employee Bank Accounts
- ✦ **Company Payout Transaction Ledger** — Track `MONTHLY_PAYROLL`, `BONUS`, `REIMBURSEMENT`, and `ADJUSTMENT` disbursements with unique `TXN-YYYY-XXXX` references, settlement controls (`Completed`, `Processing`, `Failed`), search/filters, and **One-Click CSV Export**.
- ✦ **Employee Bank & Account Directory** — Store bank name, account holder, routing/IFSC code, account type (`CHECKING` / `SAVINGS`), payout method (`ACH Direct Deposit`, `Wire Transfer`, `Corporate Check`), and verification workflow (`Verified` / `Pending`).
- ✦ **Privacy-First Masking** — Full bank account numbers and Tax IDs are **masked server-side** (`**** 4829`, `***-**-9104`) prior to database persistence.

### ✅ 10. Employee Onboarding & Compliance Checklist
- ✦ **Cross-Functional Task Tracking** — Organize onboarding & compliance items across `IT Setup`, `HR Compliance`, `Payroll & Tax`, and `Team Orientation`.
- ✦ **Interactive Completion Progress** — Live progress bar, completion percentage, category filter tabs, due dates, assigned owners, and self-service task completion toggles.

### ⚡ 11. Workspace Productivity & Theme System
- ✦ **🌓 Light & Dark Mode** — Persistent theme switcher across all pages, charts, tables, and modals.
- ✦ **⌘K Global Command Palette** — Press `Ctrl+K` / `Cmd+K` from anywhere to jump instantly to any module, employee record, or department.
- ✦ **📢 Company Announcements** — Pin HR policy, payroll, and holiday notices visible across the employee portal.

---

## 👥 User Roles & Access Matrix

| Capability | 🛡️ `ADMIN` | 👤 `EMPLOYEE` |
| :--- | :---: | :---: |
| Executive Dashboard & Charts | ✅ Full Access | ❌ Restricted |
| Employee Directory CRUD & Pagination | ✅ Full Access | ❌ Restricted |
| Departments & Org Chart | ✅ Full Access | 👁️ Read Departments |
| Attendance Tracking | ✅ All Staff | 👤 Own History |
| Leave Requests | ✅ Approve / Reject All | 👤 Submit & View Own |
| Performance Reviews | ✅ Publish & View All | 👤 View Own Reviews |
| Payroll & Payslips | ✅ Manage All | 👤 Own Payslips *(if `salary_visible`)* |
| Salary Transactions Ledger | ✅ Issue, Settle & Export All | 👤 Own Payouts *(if `salary_visible`)* |
| Bank / Payout Account Details | ✅ View, Edit & Verify All | 👤 View & Update Own *(sets `PENDING`)* |
| Onboarding & Compliance Checklist | ✅ Assign, Toggle & Delete All | 👤 View & Toggle Own Tasks |

---

## 🛠️ Technology Stack

| Layer | Live Web Runtime | Java Full-Stack Reference |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 | React + Axios + React Router |
| **Data Visualization** | Recharts 3, Lucide React Icons | Recharts / Chart.js |
| **Backend Framework** | Node.js + Express 4 (`server.ts`) | Java 21 + Spring Boot 3.3 + Spring Web |
| **ORM / Data Access** | `better-sqlite3` (Parameterized SQL, WAL Mode) | Spring Data JPA + Hibernate ORM |
| **Database** | SQLite (`ems_database.sqlite`) | MySQL 8.x (`employee_management_db`) |
| **Security & Auth** | `jsonwebtoken` + `bcryptjs` | Spring Security 6 + JJWT + BCrypt |

---

## 🗂️ Repository Structure

```text
peoplecore-ems/
├── 📄 server.ts                        # Express REST API server + Vite dev middleware (Port 3000)
├── 📁 server/
│   ├── db.ts                           # SQLite schema initialization & realistic data seeding
│   └── auth.ts                         # JWT signing, token verification & RBAC middleware
├── 📁 database/
│   └── employee_management_db.sql      # Complete MySQL 8.x DDL (12 tables) & seed script
├── 📁 spring-boot-backend/             # Java 21 + Spring Boot 3.3 Maven reference project
│   ├── pom.xml
│   └── src/main/java/com/peoplecore/ems/
│       ├── EmsApplication.java
│       ├── entity/                     # JPA entities (Department, Employee, User, Attendance, Salary)
│       ├── repository/                 # Spring Data JPA repositories
│       ├── security/                   # JWT filter, SecurityConfig, UserDetailsService
│       ├── controller/                 # REST controllers
│       └── exception/                  # GlobalExceptionHandler & ResourceNotFoundException
└── 📁 src/
    ├── App.tsx                         # Protected routes & application router
    ├── index.css                       # Tailwind CSS v4 + dark mode & print payslip rules
    ├── types/ems.ts                    # Shared TypeScript domain interfaces
    ├── context/AuthContext.tsx         # In-memory JWT auth state, toasts & theme provider
    ├── services/
    │   ├── api.ts                      # Axios instance with memory-bound Bearer interceptor
    │   ├── authService.ts
    │   └── employeeService.ts
    ├── components/
    │   ├── Layout.tsx, Sidebar.tsx, Navbar.tsx
    │   ├── CommandPalette.tsx          # Ctrl+K / Cmd+K quick navigation
    │   ├── EmployeeTable.tsx, EmployeeAvatar.tsx
    │   ├── PayslipModal.tsx            # Printable salary slip
    │   ├── ConfirmModal.tsx, ProtectedRoute.tsx, ToastContainer.tsx
    └── pages/
        ├── Login.tsx, Dashboard.tsx, EmployeeList.tsx, AddEmployee.tsx, EditEmployee.tsx
        ├── Department.tsx, OrgChart.tsx, Attendance.tsx, Leaves.tsx
        ├── PerformanceReviews.tsx, Salary.tsx, PayrollAccounts.tsx
        └── Onboarding.tsx, EmployeeProfile.tsx, NotFound.tsx
```

---

## 🗄️ Database Schema (12 Tables)

Both SQLite (`server/db.ts`) and MySQL (`database/employee_management_db.sql`) implement a normalized relational schema with foreign keys and query indexes:

| # | Table | Purpose |
| :-: | :--- | :--- |
| `1` | `departments` | Organizational units, descriptions, and department heads |
| `2` | `employees` | Master employee profiles, salary, visibility flag, and status |
| `3` | `users` | Login credentials, BCrypt password hashes, `role`, and `employee_id` link |
| `4` | `attendance` | Daily check-in/check-out records with unique `(employee_id, attendance_date)` constraint |
| `5` | `salaries` | Monthly salary runs (`basic_salary`, `allowances`, `deductions`, `net_salary`) |
| `6` | `leave_requests` | Leave applications, date ranges, approval status, and reviewer notes |
| `7` | `performance_reviews` | Quarterly appraisals, ratings (`1–5`), goal metrics, and feedback |
| `8` | `announcements` | Company-wide pinned and active HR notices |
| `9` | `audit_logs` | Immutable action trail for HR, payroll, banking, and onboarding events |
| `10` | `employee_bank_accounts` | Masked bank accounts (`**** XXXX`), routing codes, payment methods & verification status |
| `11` | `salary_transactions` | Company payroll/bonus/reimbursement payout ledger (`TXN-YYYY-XXXX`) |
| `12` | `onboarding_tasks` | Employee IT, HR compliance, payroll/tax, and orientation checklist tasks |

---

## 🚀 Local Setup & Installation

### Option A: Live Full-Stack Web App (Node.js + Express + React)

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start the development server**
   ```bash
   npm run dev
   ```
3. **Open the application**
   - Visit **`http://localhost:3000`**
   - On first launch, complete the **Initialize System Administrator** step directly in the UI *(or pre-configure `ADMIN_INITIAL_PASSWORD` in your environment)*.
4. **Build & Type-Check for Production**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

### Option B: Java 21 + Spring Boot 3.x + MySQL 8.x Backend

1. **Create & Seed the MySQL Database**
   ```bash
   mysql -u root -p < database/employee_management_db.sql
   ```
2. **Configure Environment Variables & Run Maven**
   ```bash
   cd spring-boot-backend
   export DB_USERNAME=root
   export DB_PASSWORD=your_mysql_password
   export JWT_SECRET=your_256_bit_random_jwt_secret_key_here
   mvn spring-boot:run
   ```
   - Spring Boot API listens on **`http://localhost:8080`**.

---

## 🔌 REST API Reference

| Module | Endpoint | Methods | Access Control |
| :--- | :--- | :--- | :--- |
| **Auth** | `/api/auth/bootstrap-status`, `/api/auth/bootstrap-admin` | `GET`, `POST` | First-run setup only |
| **Auth** | `/api/auth/register`, `/api/auth/login`, `/api/auth/me` | `POST`, `GET` | Public / Authenticated |
| **Profile** | `/api/profile` | `GET`, `PUT` | Authenticated |
| **Employees** | `/api/employees`, `/api/employees/search`, `/api/employees/:id` | `GET`, `POST`, `PUT`, `DELETE` | `ADMIN` |
| **Accounts** | `/api/employees/:id/account` | `POST` | `ADMIN` |
| **Departments** | `/api/departments`, `/api/departments/:id` | `GET`, `POST`, `PUT`, `DELETE` | `GET` Auth / Mutations `ADMIN` |
| **Org Chart** | `/api/org-chart` | `GET` | `ADMIN` |
| **Attendance** | `/api/attendance`, `/api/attendance/employee/:id` | `GET`, `POST` | `ADMIN` / Owner |
| **Leaves** | `/api/leaves`, `/api/leaves/:id/decision` | `GET`, `POST`, `PUT` | Authenticated / `ADMIN` |
| **Reviews** | `/api/reviews` | `GET`, `POST` | `ADMIN` / Owner |
| **Payroll** | `/api/salaries`, `/api/salaries/employee/:id` | `GET`, `POST` | `ADMIN` / Owner *(if visible)* |
| **Bank Accounts** | `/api/bank-accounts`, `/api/bank-accounts/:employeeId`, `/api/bank-accounts/:id/verify` | `GET`, `PUT`, `PATCH` | `ADMIN` / Owner *(verify `ADMIN`)* |
| **Transactions** | `/api/salary-transactions`, `/api/salary-transactions/:id/status` | `GET`, `POST`, `PATCH` | `ADMIN` / Owner *(if visible)* |
| **Onboarding** | `/api/onboarding`, `/api/onboarding/:id/toggle`, `/api/onboarding/:id` | `GET`, `POST`, `PATCH`, `DELETE` | `ADMIN` / Owner toggle |
| **Analytics** | `/api/dashboard/statistics`, `/api/dashboard/department-distribution`, `/api/dashboard/employee-status` | `GET` | `ADMIN` |
| **Notices & Audit** | `/api/announcements`, `/api/audit-logs` | `GET`, `POST`, `DELETE` | Auth read / `ADMIN` |

---

## 🔐 Security Architecture

- 🔑 **In-Memory JWT Handling**: Tokens are stored in React/JS memory (`api.ts`) rather than `localStorage` or `sessionStorage`, mitigating XSS token exfiltration.
- 🏦 **Server-Side Financial Masking**: Raw bank account numbers and Tax IDs are truncated to last-4 masked tokens (`**** XXXX`, `***-**-XXXX`) on the server before database writes.
- 🛡️ **Strict RBAC & Ownership Enforcement**: Every protected route verifies the signed JWT and validates either `ADMIN` role or matching `employee_id` ownership plus `salary_visible` policy checks.
- 🧱 **SQL Injection Defense**: All SQLite queries use parameterized `?` placeholders and Spring Boot repositories use JPA bindings.
- 📜 **Audit Logging**: Sensitive operations (payroll disbursements, bank updates, leave approvals, employee mutations, and onboarding state changes) are recorded in `audit_logs`.

---

## 🧪 Postman & Verification Checklist

1. **🛡️ Initialize Admin**: `POST /api/auth/bootstrap-admin` with `{ "username": "Admin", "email": "admin@peoplecore.io", "password": "StrongPassword123" }` → copy returned JWT `token`.
2. **🔑 Admin Login**: `POST /api/auth/login` → confirm `200 OK` and role `ADMIN`.
3. **👥 Employee CRUD**: Attach `Authorization: Bearer <token>`, call `POST /api/employees`, then `GET /api/employees?page=1&size=6`.
4. **🏦 Bank & Transaction Security**: Call `PUT /api/bank-accounts/1` with an account number → confirm response returns masked `**** XXXX`; call `POST /api/salary-transactions` → confirm unique `TXN-YYYY-XXXX` generated.
5. **🚫 RBAC Enforcement**: Register/login as an `EMPLOYEE` via `POST /api/auth/register` → confirm `GET /api/employees` returns `403 Forbidden`, `GET /api/salary-transactions` returns only own payouts, and invalid tokens return `401 Unauthorized`.

---

<div align="center">

**⭐ Built with clean architecture, strong security defaults, and modern full-stack craft — PeopleCore EMS**

</div>
