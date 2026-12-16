-- ============================================================================
-- Employee Management System (EMS) - MySQL 8.x Database Schema & Seed Script
-- ============================================================================

CREATE DATABASE IF NOT EXISTS employee_management_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE employee_management_db;

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS departments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  department_name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(300) NOT NULL DEFAULT '',
  department_head VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

-- 2. Employees Table
CREATE TABLE IF NOT EXISTS employees (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(40) NOT NULL,
  gender VARCHAR(30) NOT NULL,
  date_of_birth DATE NOT NULL,
  address VARCHAR(255) NOT NULL,
  department_id BIGINT NOT NULL,
  designation VARCHAR(100) NOT NULL,
  joining_date DATE NOT NULL,
  salary DECIMAL(12, 2) NOT NULL CHECK (salary >= 0),
  salary_visible BOOLEAN NOT NULL DEFAULT TRUE,
  status ENUM('ACTIVE', 'INACTIVE', 'ON_LEAVE') NOT NULL DEFAULT 'ACTIVE',
  profile_image VARCHAR(300) NOT NULL DEFAULT '',
  CONSTRAINT fk_employee_department
    FOREIGN KEY (department_id) REFERENCES departments(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. Users Table (Authentication & RBAC)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE',
  employee_id BIGINT NULL,
  CONSTRAINT fk_user_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  attendance_date DATE NOT NULL,
  check_in VARCHAR(20) NOT NULL DEFAULT '',
  check_out VARCHAR(20) NOT NULL DEFAULT '',
  status ENUM('PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE') NOT NULL,
  CONSTRAINT uq_attendance_emp_date UNIQUE (employee_id, attendance_date),
  CONSTRAINT fk_attendance_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. Salaries Table
CREATE TABLE IF NOT EXISTS salaries (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  basic_salary DECIMAL(12, 2) NOT NULL CHECK (basic_salary >= 0),
  allowances DECIMAL(12, 2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
  deductions DECIMAL(12, 2) NOT NULL DEFAULT 0.00 CHECK (deductions >= 0),
  net_salary DECIMAL(12, 2) NOT NULL CHECK (net_salary >= 0),
  payment_date DATE NOT NULL,
  CONSTRAINT fk_salary_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Leave Requests Table
CREATE TABLE IF NOT EXISTS leave_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  leave_type ENUM('ANNUAL', 'SICK', 'CASUAL', 'UNPAID') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_count INT NOT NULL CHECK (days_count > 0),
  reason VARCHAR(300) NOT NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by VARCHAR(100) NOT NULL DEFAULT '',
  review_note VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Performance Reviews Table
CREATE TABLE IF NOT EXISTS performance_reviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  reviewer_name VARCHAR(100) NOT NULL,
  review_period VARCHAR(50) NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  goals_completed INT NOT NULL DEFAULT 0,
  goals_total INT NOT NULL DEFAULT 1,
  strengths VARCHAR(300) NOT NULL DEFAULT '',
  feedback VARCHAR(400) NOT NULL DEFAULT '',
  review_date DATE NOT NULL,
  CONSTRAINT fk_review_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. HR Announcements Table
CREATE TABLE IF NOT EXISTS announcements (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'General',
  content TEXT NOT NULL,
  author_name VARCHAR(100) NOT NULL,
  published_at DATE NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

-- 9. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_name VARCHAR(100) NOT NULL,
  action VARCHAR(60) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 10. Employee Bank & Payout Accounts Table (Masked storage)
CREATE TABLE IF NOT EXISTS employee_bank_accounts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL UNIQUE,
  account_holder_name VARCHAR(120) NOT NULL,
  bank_name VARCHAR(120) NOT NULL,
  account_type ENUM('CHECKING', 'SAVINGS') NOT NULL DEFAULT 'CHECKING',
  account_number_masked VARCHAR(32) NOT NULL,
  routing_code VARCHAR(32) NOT NULL,
  payment_method ENUM('ACH_DIRECT_DEPOSIT', 'WIRE_TRANSFER', 'CHECK') NOT NULL DEFAULT 'ACH_DIRECT_DEPOSIT',
  tax_id_masked VARCHAR(32) NOT NULL DEFAULT '***-**-0000',
  verification_status ENUM('VERIFIED', 'PENDING') NOT NULL DEFAULT 'PENDING',
  updated_at DATE NOT NULL,
  CONSTRAINT fk_bank_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Company Salary Transactions Table
CREATE TABLE IF NOT EXISTS salary_transactions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  transaction_ref VARCHAR(40) NOT NULL UNIQUE,
  employee_id BIGINT NOT NULL,
  bank_name VARCHAR(120) NOT NULL,
  account_number_masked VARCHAR(32) NOT NULL,
  transaction_type ENUM('MONTHLY_PAYROLL', 'BONUS', 'REIMBURSEMENT', 'ADJUSTMENT') NOT NULL,
  payment_method ENUM('ACH_DIRECT_DEPOSIT', 'WIRE_TRANSFER', 'CHECK') NOT NULL,
  amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
  status ENUM('COMPLETED', 'PROCESSING', 'FAILED') NOT NULL DEFAULT 'COMPLETED',
  transaction_date DATE NOT NULL,
  remarks VARCHAR(255) NOT NULL DEFAULT '',
  CONSTRAINT fk_txn_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Employee Onboarding & Compliance Checklist Table
CREATE TABLE IF NOT EXISTS onboarding_tasks (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id BIGINT NOT NULL,
  task_title VARCHAR(180) NOT NULL,
  category ENUM('IT_SETUP', 'HR_COMPLIANCE', 'PAYROLL_TAX', 'TEAM_ORIENTATION') NOT NULL,
  due_date DATE NOT NULL,
  assigned_to VARCHAR(100) NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at VARCHAR(30) NOT NULL DEFAULT '',
  CONSTRAINT fk_onboarding_employee
    FOREIGN KEY (employee_id) REFERENCES employees(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Indexes for fast filtering & reporting
CREATE INDEX idx_employees_department ON employees(department_id);
CREATE INDEX idx_employees_status ON employees(status);
CREATE INDEX idx_attendance_date ON attendance(attendance_date);
CREATE INDEX idx_salaries_payment_date ON salaries(payment_date);
CREATE INDEX idx_leaves_status ON leave_requests(status);
CREATE INDEX idx_reviews_employee ON performance_reviews(employee_id);
CREATE INDEX idx_txn_employee ON salary_transactions(employee_id);
CREATE INDEX idx_txn_status ON salary_transactions(status);
CREATE INDEX idx_onboarding_employee ON onboarding_tasks(employee_id);

-- ============================================================================
-- Sample Seed Data (Departments, Employees, Attendance, Salaries)
-- Note: Create admin/employee user accounts via /api/auth/bootstrap-admin or /api/auth/register
-- ============================================================================

INSERT INTO departments (department_name, description, department_head) VALUES
  ('Engineering', 'Core platform architecture, backend services, and reliability engineering.', 'Daniel Mercer'),
  ('Product Design', 'UX research, design systems, and enterprise product interfaces.', 'Claire Sato'),
  ('Human Resources', 'Talent acquisition, employee relations, and people operations.', 'Ananya Sharma'),
  ('Finance & Operations', 'Payroll governance, FP&A, compliance, and corporate operations.', 'Marcus Vance'),
  ('Customer Success', 'Enterprise onboarding, technical account management, and support.', 'Hannah Brooks');

INSERT INTO employees (
  first_name, last_name, email, phone, gender, date_of_birth, address,
  department_id, designation, joining_date, salary, salary_visible, status, profile_image
) VALUES
  ('Ananya', 'Sharma', 'ananya.sharma@peoplecore.io', '+1 (415) 890-2411', 'Female', '1990-04-18', '742 Evergreen Terrace, San Francisco, CA', 3, 'Director of People Operations', '2022-03-14', 128000.00, TRUE, 'ACTIVE', ''),
  ('Daniel', 'Mercer', 'daniel.mercer@peoplecore.io', '+1 (415) 732-9104', 'Male', '1987-09-22', '1280 Howard St, San Francisco, CA', 1, 'Principal Java Architect', '2021-06-01', 156000.00, TRUE, 'ACTIVE', ''),
  ('Claire', 'Sato', 'claire.sato@peoplecore.io', '+1 (415) 614-3882', 'Female', '1992-11-05', '450 Mission St, San Francisco, CA', 2, 'Lead Product Designer', '2022-08-20', 132000.00, TRUE, 'ACTIVE', ''),
  ('Marcus', 'Vance', 'marcus.vance@peoplecore.io', '+1 (415) 508-7749', 'Male', '1989-02-11', '910 Battery St, San Francisco, CA', 4, 'Finance Operations Manager', '2023-01-09', 118000.00, TRUE, 'ACTIVE', ''),
  ('Priya', 'Nair', 'priya.nair@peoplecore.io', '+1 (408) 442-1987', 'Female', '1995-07-30', '2210 Elm Ave, San Jose, CA', 1, 'Senior Spring Boot Engineer', '2023-05-15', 138000.00, TRUE, 'ACTIVE', '');
