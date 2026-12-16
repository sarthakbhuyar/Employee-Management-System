# PeopleCore EMS — Employee Management System

A full-stack Employee Management System implementing role-based access control (`ADMIN` and `EMPLOYEE`), department directory, employee CRUD with search/filter/pagination, attendance tracking, and payroll management.

## Architecture Overview

- **Live Preview Runtime**: React 19 + TypeScript + Tailwind CSS + Recharts + Axios frontend served alongside an Express + SQLite (`better-sqlite3`) REST backend with `bcryptjs` and `jsonwebtoken` (JWT) authentication.
- **Java Spring Boot Reference Implementation**: Located in `spring-boot-backend/` with Java 21, Spring Boot 3.3, Spring Data JPA, Spring Security + JWT, and `database/employee_management_db.sql` for MySQL 8.x.

## Database Schema (`employee_management_db`)

1. `departments` — Organizational units (`id`, `department_name`, `description`, `department_head`).
2. `employees` — Core workforce directory (`id`, `first_name`, `last_name`, `email`, `phone`, `gender`, `date_of_birth`, `address`, `department_id`, `designation`, `joining_date`, `salary`, `salary_visible`, `status`, `profile_image`).
3. `users` — Credentials & RBAC (`id`, `username`, `email`, `password` BCrypt hash, `role`, `employee_id`).
4. `attendance` — Daily attendance logs (`id`, `employee_id`, `attendance_date`, `check_in`, `check_out`, `status`).
5. `salaries` — Payroll disbursements (`id`, `employee_id`, `basic_salary`, `allowances`, `deductions`, `net_salary`, `payment_date`).

## Local Setup Instructions

### Running the Integrated Web App (Node/Express + Vite)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. On first visit, initialize your administrator password directly in the UI (or configure `ADMIN_INITIAL_PASSWORD` in your environment).

### Running the Java Spring Boot + MySQL Backend
1. Execute `database/employee_management_db.sql` in MySQL Workbench or CLI:
   ```bash
   mysql -u root -p < database/employee_management_db.sql
   ```
2. Export environment variables and start Maven:
   ```bash
   cd spring-boot-backend
   export DB_USERNAME=root
   export DB_PASSWORD=your_mysql_password
   export JWT_SECRET=your_256_bit_random_jwt_secret_key_here
   mvn spring-boot:run
   ```
   Spring Boot starts on `http://localhost:8080`.

## REST API Endpoints

| Module | Method & Path | Access |
| :--- | :--- | :--- |
| Auth | `POST /api/auth/bootstrap-admin` | First-run only |
| Auth | `POST /api/auth/register` | Public (directory email) |
| Auth | `POST /api/auth/login` | Public |
| Employees | `GET /api/employees` | ADMIN |
| Employees | `GET /api/employees/search?keyword=` | ADMIN |
| Employees | `POST /api/employees` | ADMIN |
| Employees | `PUT /api/employees/{id}` | ADMIN |
| Employees | `DELETE /api/employees/{id}` | ADMIN |
| Profile | `GET /api/profile`, `PUT /api/profile` | Authenticated |
| Departments | `GET /api/departments` | Authenticated |
| Departments | `POST /api/departments`, `PUT`, `DELETE` | ADMIN |
| Attendance | `POST /api/attendance`, `GET /api/attendance` | Authenticated / ADMIN |
| Salaries | `POST /api/salaries`, `GET /api/salaries` | ADMIN |
| Dashboard | `GET /api/dashboard/statistics` | ADMIN |

## Postman Verification Checklist

1. **Initialize Admin**: `POST /api/auth/bootstrap-admin` with `{ "username": "Admin", "email": "admin@peoplecore.io", "password": "StrongPassword123" }` -> copy returned JWT `token`.
2. **Admin Login**: `POST /api/auth/login` -> verify `200 OK` and `token`.
3. **Add & Fetch Employee**: Set `Authorization: Bearer <token>` and call `POST /api/employees` then `GET /api/employees?page=1&size=6`.
4. **Employee Login & RBAC**: Activate an employee account via `POST /api/auth/register`, sign in, and confirm `GET /api/salaries` returns `403 Forbidden` while `GET /api/profile` returns `200 OK`.
5. **Invalid JWT Check**: Call `GET /api/employees` with an invalid token -> verify `401 Unauthorized`.
