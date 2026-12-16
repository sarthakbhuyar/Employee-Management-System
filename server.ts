import express from 'express';
import path from 'path';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import { db, initializeDatabase, recordAuditLog } from './server/db.ts';
import {
  authenticateToken,
  requireAdmin,
  signToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import type { AttendanceStatus, EmploymentStatus, UserRole } from './src/types/ems.ts';

initializeDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Strict CORS allowlist when APP_URL is configured; same-origin requests need no wildcard
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const appUrl = process.env.APP_URL?.trim();
  if (origin && appUrl && origin === appUrl) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeString(val: unknown, maxLen = 250): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// ==================== AUTHENTICATION ROUTES ====================

app.get('/api/auth/bootstrap-status', (_req, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'ADMIN'").get() as { count: number }
  ).count;

  const claimableEmployees = db
    .prepare(
      `SELECT e.id, e.first_name, e.last_name, e.email, e.designation
       FROM employees e
       LEFT JOIN users u ON u.employee_id = e.id
       WHERE u.id IS NULL
       ORDER BY e.id ASC`
    )
    .all();

  res.json({
    needsAdminSetup: adminCount === 0,
    claimableEmployees,
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'ADMIN'").get() as { count: number }
  ).count;

  if (adminCount > 0) {
    res.status(403).json({ error: 'Administrator account is already initialized.' });
    return;
  }

  const username = sanitizeString(req.body?.username, 80) || 'System Administrator';
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingEmail) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const hashed = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, email, password, role, employee_id) VALUES (?, ?, ?, ?, ?)')
    .run(username, email, hashed, 'ADMIN', null);

  const user = {
    id: Number(result.lastInsertRowid),
    username,
    email,
    role: 'ADMIN' as UserRole,
    employee_id: null,
  };

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user });
});

app.post('/api/auth/register', (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please provide a valid employee email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingUser) {
    res.status(409).json({ error: 'An account with this email is already registered. Please sign in.' });
    return;
  }

  const employee = db
    .prepare('SELECT id, first_name, last_name, email FROM employees WHERE LOWER(email) = ?')
    .get(email) as { id: number; first_name: string; last_name: string; email: string } | undefined;

  if (!employee) {
    res.status(404).json({
      error: 'No matching employee record found for this email. Ask HR to add you to the employee directory first.',
    });
    return;
  }

  const username = `${employee.first_name} ${employee.last_name}`;
  const hashed = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, email, password, role, employee_id) VALUES (?, ?, ?, ?, ?)')
    .run(username, employee.email.toLowerCase(), hashed, 'EMPLOYEE', employee.id);

  const user = {
    id: Number(result.lastInsertRowid),
    username,
    email: employee.email.toLowerCase(),
    role: 'EMPLOYEE' as UserRole,
    employee_id: employee.id,
  };

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare('SELECT id, username, email, password, role, employee_id FROM users WHERE LOWER(email) = ?')
    .get(email) as
    | {
        id: number;
        username: string;
        email: string;
        password: string;
        role: UserRole;
        employee_id: number | null;
      }
    | undefined;

  if (!row || !bcrypt.compareSync(password, row.password)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    employee_id: row.employee_id,
  };
  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.json({ token, user });
});

app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// ==================== EMPLOYEE PROFILE (SELF-SERVICE) ====================

app.get('/api/profile', authenticateToken, (req: AuthenticatedRequest, res) => {
  if (!req.user?.employee_id) {
    res.json({ user: req.user, employee: null });
    return;
  }

  const employee = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`
    )
    .get(req.user.employee_id) as Record<string, unknown> | undefined;

  if (!employee) {
    res.status(404).json({ error: 'Employee profile not found.' });
    return;
  }

  // Hide salary if employee is not authorized to view salary information
  if (req.user.role !== 'ADMIN' && employee.salary_visible !== 1) {
    employee.salary = null;
  }

  res.json({ user: req.user, employee });
});

app.put('/api/profile', authenticateToken, (req: AuthenticatedRequest, res) => {
  if (!req.user?.employee_id) {
    res.status(400).json({ error: 'No linked employee record found for this account.' });
    return;
  }

  const phone = sanitizeString(req.body?.phone, 40);
  const address = sanitizeString(req.body?.address, 250);

  if (!phone || !address) {
    res.status(400).json({ error: 'Phone number and address are required.' });
    return;
  }

  db.prepare('UPDATE employees SET phone = ?, address = ? WHERE id = ?').run(
    phone,
    address,
    req.user.employee_id
  );

  const updated = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`
    )
    .get(req.user.employee_id);

  res.json(updated);
});

// ==================== EMPLOYEES CRUD & SEARCH ====================

function redactEmployeeForRole(emp: Record<string, unknown>, req: AuthenticatedRequest) {
  if (req.user?.role === 'ADMIN') return emp;
  const isSelf = req.user?.employee_id === emp.id;
  if (!isSelf || emp.salary_visible !== 1) {
    return { ...emp, salary: null };
  }
  return emp;
}

app.get('/api/employees/meta/designations', authenticateToken, (_req, res) => {
  const rows = db
    .prepare('SELECT DISTINCT designation FROM employees ORDER BY designation ASC')
    .all() as Array<{ designation: string }>;
  res.json(rows.map((r) => r.designation));
});

app.get('/api/employees/search', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const keyword = sanitizeString(req.query.keyword, 100);
  const like = `%${keyword}%`;
  const rows = db
    .prepare(
      `SELECT e.*, d.department_name,
              CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS has_account
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.employee_id = e.id
       WHERE e.first_name LIKE ? OR e.last_name LIKE ? OR e.email LIKE ? OR CAST(e.id AS TEXT) = ?
       ORDER BY e.id DESC`
    )
    .all(like, like, like, keyword) as Array<Record<string, unknown>>;

  res.json(rows.map((r) => ({ ...redactEmployeeForRole(r, req), has_account: Boolean(r.has_account) })));
});

app.get('/api/employees/department/:departmentId', authenticateToken, requireAdmin, (req, res) => {
  const deptId = Number(req.params.departmentId);
  if (!Number.isInteger(deptId) || deptId <= 0) {
    res.status(400).json({ error: 'Invalid department ID.' });
    return;
  }

  const rows = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.department_id = ?
       ORDER BY e.id DESC`
    )
    .all(deptId);
  res.json(rows);
});

app.get('/api/employees', authenticateToken, requireAdmin, (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const keyword = sanitizeString(req.query.keyword, 100);
  const departmentId = Number(req.query.departmentId) || 0;
  const designation = sanitizeString(req.query.designation, 100);
  const status = sanitizeString(req.query.status, 30);

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (keyword) {
    const cleanId = keyword.toUpperCase().replace(/^EMP-/, '');
    conditions.push(
      '(e.first_name LIKE ? OR e.last_name LIKE ? OR (e.first_name || " " || e.last_name) LIKE ? OR e.email LIKE ? OR CAST(e.id AS TEXT) = ?)'
    );
    const like = `%${keyword}%`;
    params.push(like, like, like, like, cleanId);
  }
  if (departmentId > 0) {
    conditions.push('e.department_id = ?');
    params.push(departmentId);
  }
  if (designation) {
    conditions.push('e.designation = ?');
    params.push(designation);
  }
  if (status && ['ACTIVE', 'INACTIVE', 'ON_LEAVE'].includes(status)) {
    conditions.push('e.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = db
    .prepare(`SELECT COUNT(*) as count FROM employees e ${whereClause}`)
    .get(...params) as { count: number };

  const total = totalRow.count;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * size;

  const items = db
    .prepare(
      `SELECT e.*, d.department_name,
              CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS has_account
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.employee_id = e.id
       ${whereClause}
       ORDER BY e.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, size, offset) as Array<Record<string, unknown>>;

  res.json({
    items: items.map((r) => ({ ...r, has_account: Boolean(r.has_account) })),
    total,
    page: safePage,
    size,
    totalPages,
  });
});

app.get('/api/employees/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.id);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  if (req.user?.role !== 'ADMIN' && req.user?.employee_id !== empId) {
    res.status(403).json({ error: 'Access denied. You may only view your own employee record.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT e.*, d.department_name,
              CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS has_account
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.employee_id = e.id
       WHERE e.id = ?`
    )
    .get(empId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  res.json({
    ...redactEmployeeForRole(row, req),
    has_account: Boolean(row.has_account),
  });
});

app.post('/api/employees', authenticateToken, requireAdmin, (req, res) => {
  const first_name = sanitizeString(req.body?.first_name, 80);
  const last_name = sanitizeString(req.body?.last_name, 80);
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 40);
  const gender = sanitizeString(req.body?.gender, 30);
  const date_of_birth = sanitizeString(req.body?.date_of_birth, 20);
  const address = sanitizeString(req.body?.address, 250);
  const department_id = Number(req.body?.department_id);
  const designation = sanitizeString(req.body?.designation, 100);
  const joining_date = sanitizeString(req.body?.joining_date, 20);
  const salary = Number(req.body?.salary);
  const salary_visible = req.body?.salary_visible === false || req.body?.salary_visible === 0 ? 0 : 1;
  const status = (sanitizeString(req.body?.status, 20) || 'ACTIVE') as EmploymentStatus;
  const profile_image = sanitizeString(req.body?.profile_image, 300);
  const accountPassword = typeof req.body?.account_password === 'string' ? req.body.account_password : '';

  if (
    !first_name ||
    !last_name ||
    !EMAIL_RE.test(email) ||
    !phone ||
    !gender ||
    !date_of_birth ||
    !address ||
    !Number.isInteger(department_id) ||
    !designation ||
    !joining_date ||
    !Number.isFinite(salary) ||
    salary < 0 ||
    !['ACTIVE', 'INACTIVE', 'ON_LEAVE'].includes(status)
  ) {
    res.status(400).json({ error: 'Please complete all required employee fields with valid values.' });
    return;
  }

  if (profile_image && !profile_image.startsWith('/src/assets/')) {
    res.status(400).json({ error: 'Invalid profile image reference.' });
    return;
  }

  const dept = db.prepare('SELECT id FROM departments WHERE id = ?').get(department_id);
  if (!dept) {
    res.status(404).json({ error: 'Selected department does not exist.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM employees WHERE LOWER(email) = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An employee with this email address already exists.' });
    return;
  }

  if (accountPassword && accountPassword.length < 8) {
    res.status(400).json({ error: 'Employee portal password must be at least 8 characters.' });
    return;
  }

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO employees (
          first_name, last_name, email, phone, gender, date_of_birth, address,
          department_id, designation, joining_date, salary, salary_visible, status, profile_image
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        first_name,
        last_name,
        email,
        phone,
        gender,
        date_of_birth,
        address,
        department_id,
        designation,
        joining_date,
        salary,
        salary_visible,
        status,
        profile_image
      );

    const employeeId = Number(result.lastInsertRowid);

    if (accountPassword) {
      const hashed = bcrypt.hashSync(accountPassword, 10);
      db.prepare('INSERT INTO users (username, email, password, role, employee_id) VALUES (?, ?, ?, ?, ?)').run(
        `${first_name} ${last_name}`,
        email,
        hashed,
        'EMPLOYEE',
        employeeId
      );
    }

    return employeeId;
  });

  const newId = tx();
  const created = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`
    )
    .get(newId);

  res.status(201).json(created);
});

app.put('/api/employees/:id', authenticateToken, requireAdmin, (req, res) => {
  const empId = Number(req.params.id);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(empId) as
    | { id: number; email: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const first_name = sanitizeString(req.body?.first_name, 80);
  const last_name = sanitizeString(req.body?.last_name, 80);
  const email = sanitizeString(req.body?.email, 120).toLowerCase();
  const phone = sanitizeString(req.body?.phone, 40);
  const gender = sanitizeString(req.body?.gender, 30);
  const date_of_birth = sanitizeString(req.body?.date_of_birth, 20);
  const address = sanitizeString(req.body?.address, 250);
  const department_id = Number(req.body?.department_id);
  const designation = sanitizeString(req.body?.designation, 100);
  const joining_date = sanitizeString(req.body?.joining_date, 20);
  const salary = Number(req.body?.salary);
  const salary_visible = req.body?.salary_visible === false || req.body?.salary_visible === 0 ? 0 : 1;
  const status = sanitizeString(req.body?.status, 20) as EmploymentStatus;

  if (
    !first_name ||
    !last_name ||
    !EMAIL_RE.test(email) ||
    !phone ||
    !gender ||
    !date_of_birth ||
    !address ||
    !Number.isInteger(department_id) ||
    !designation ||
    !joining_date ||
    !Number.isFinite(salary) ||
    salary < 0 ||
    !['ACTIVE', 'INACTIVE', 'ON_LEAVE'].includes(status)
  ) {
    res.status(400).json({ error: 'Please complete all required employee fields with valid values.' });
    return;
  }

  const emailConflict = db
    .prepare('SELECT id FROM employees WHERE LOWER(email) = ? AND id != ?')
    .get(email, empId);
  if (emailConflict) {
    res.status(409).json({ error: 'Another employee already uses this email address.' });
    return;
  }

  db.prepare(
    `UPDATE employees SET
      first_name = ?, last_name = ?, email = ?, phone = ?, gender = ?,
      date_of_birth = ?, address = ?, department_id = ?, designation = ?,
      joining_date = ?, salary = ?, salary_visible = ?, status = ?
     WHERE id = ?`
  ).run(
    first_name,
    last_name,
    email,
    phone,
    gender,
    date_of_birth,
    address,
    department_id,
    designation,
    joining_date,
    salary,
    salary_visible,
    status,
    empId
  );

  db.prepare('UPDATE users SET username = ?, email = ? WHERE employee_id = ?').run(
    `${first_name} ${last_name}`,
    email,
    empId
  );

  const updated = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.id = ?`
    )
    .get(empId);

  res.json(updated);
});

app.post('/api/employees/:id/account', authenticateToken, requireAdmin, (req, res) => {
  const empId = Number(req.params.id);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const employee = db
    .prepare('SELECT id, first_name, last_name, email FROM employees WHERE id = ?')
    .get(empId) as { id: number; first_name: string; last_name: string; email: string } | undefined;

  if (!employee) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const hashed = bcrypt.hashSync(password, 10);
  const existingUser = db.prepare('SELECT id FROM users WHERE employee_id = ?').get(empId) as
    | { id: number }
    | undefined;

  if (existingUser) {
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, existingUser.id);
  } else {
    db.prepare('INSERT INTO users (username, email, password, role, employee_id) VALUES (?, ?, ?, ?, ?)').run(
      `${employee.first_name} ${employee.last_name}`,
      employee.email.toLowerCase(),
      hashed,
      'EMPLOYEE',
      employee.id
    );
  }

  res.json({ message: 'Employee portal credentials saved successfully.' });
});

app.delete('/api/employees/:id', authenticateToken, requireAdmin, (req, res) => {
  const empId = Number(req.params.id);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM employees WHERE id = ?').get(empId);
  if (!existing) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  db.prepare('DELETE FROM users WHERE employee_id = ?').run(empId);
  db.prepare('DELETE FROM employees WHERE id = ?').run(empId);
  res.json({ message: 'Employee record deleted successfully.' });
});

// ==================== DEPARTMENTS CRUD ====================

app.get('/api/departments', authenticateToken, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.*, COUNT(e.id) AS employee_count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id
       GROUP BY d.id
       ORDER BY d.department_name ASC`
    )
    .all();
  res.json(rows);
});

app.get('/api/departments/:id', authenticateToken, (req, res) => {
  const deptId = Number(req.params.id);
  if (!Number.isInteger(deptId) || deptId <= 0) {
    res.status(400).json({ error: 'Invalid department ID.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT d.*, COUNT(e.id) AS employee_count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id
       WHERE d.id = ?
       GROUP BY d.id`
    )
    .get(deptId);

  if (!row) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  res.json(row);
});

app.post('/api/departments', authenticateToken, requireAdmin, (req, res) => {
  const department_name = sanitizeString(req.body?.department_name, 100);
  const description = sanitizeString(req.body?.description, 300);
  const department_head = sanitizeString(req.body?.department_head, 100);

  if (!department_name || !department_head) {
    res.status(400).json({ error: 'Department name and department head are required.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM departments WHERE LOWER(department_name) = ?')
    .get(department_name.toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'A department with this name already exists.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO departments (department_name, description, department_head) VALUES (?, ?, ?)')
    .run(department_name, description, department_head);

  const created = db
    .prepare('SELECT *, 0 as employee_count FROM departments WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

app.put('/api/departments/:id', authenticateToken, requireAdmin, (req, res) => {
  const deptId = Number(req.params.id);
  const department_name = sanitizeString(req.body?.department_name, 100);
  const description = sanitizeString(req.body?.description, 300);
  const department_head = sanitizeString(req.body?.department_head, 100);

  if (!Number.isInteger(deptId) || deptId <= 0) {
    res.status(400).json({ error: 'Invalid department ID.' });
    return;
  }
  if (!department_name || !department_head) {
    res.status(400).json({ error: 'Department name and department head are required.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM departments WHERE id = ?').get(deptId);
  if (!existing) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }

  db.prepare(
    'UPDATE departments SET department_name = ?, description = ?, department_head = ? WHERE id = ?'
  ).run(department_name, description, department_head, deptId);

  const updated = db
    .prepare(
      `SELECT d.*, COUNT(e.id) AS employee_count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id
       WHERE d.id = ?
       GROUP BY d.id`
    )
    .get(deptId);

  res.json(updated);
});

app.delete('/api/departments/:id', authenticateToken, requireAdmin, (req, res) => {
  const deptId = Number(req.params.id);
  if (!Number.isInteger(deptId) || deptId <= 0) {
    res.status(400).json({ error: 'Invalid department ID.' });
    return;
  }

  const empCount = (
    db.prepare('SELECT COUNT(*) as count FROM employees WHERE department_id = ?').get(deptId) as {
      count: number;
    }
  ).count;

  if (empCount > 0) {
    res.status(409).json({
      error: `Cannot delete department with ${empCount} assigned employee(s). Reassign employees first.`,
    });
    return;
  }

  const result = db.prepare('DELETE FROM departments WHERE id = ?').run(deptId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  res.json({ message: 'Department deleted successfully.' });
});

// ==================== ATTENDANCE MANAGEMENT ====================

app.post('/api/attendance', authenticateToken, (req: AuthenticatedRequest, res) => {
  const employee_id = Number(req.body?.employee_id || req.user?.employee_id);
  const attendance_date = sanitizeString(req.body?.attendance_date, 20);
  const check_in = sanitizeString(req.body?.check_in, 20);
  const check_out = sanitizeString(req.body?.check_out, 20);
  const status = sanitizeString(req.body?.status, 20) as AttendanceStatus;

  if (req.user?.role !== 'ADMIN' && req.user?.employee_id !== employee_id) {
    res.status(403).json({ error: 'Employees may only record attendance for themselves.' });
    return;
  }

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !attendance_date ||
    !['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE'].includes(status)
  ) {
    res.status(400).json({ error: 'Valid employee ID, date, and attendance status are required.' });
    return;
  }

  const empExists = db.prepare('SELECT id FROM employees WHERE id = ?').get(employee_id);
  if (!empExists) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  db.prepare(
    `INSERT INTO attendance (employee_id, attendance_date, check_in, check_out, status)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(employee_id, attendance_date)
     DO UPDATE SET check_in = excluded.check_in, check_out = excluded.check_out, status = excluded.status`
  ).run(employee_id, attendance_date, check_in, check_out, status);

  const saved = db
    .prepare(
      `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE a.employee_id = ? AND a.attendance_date = ?`
    )
    .get(employee_id, attendance_date);

  res.status(201).json(saved);
});

app.get('/api/attendance', authenticateToken, (req: AuthenticatedRequest, res) => {
  const dateFilter = sanitizeString(req.query.date, 20);
  const empFilter = Number(req.query.employeeId) || 0;

  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    const rows = db
      .prepare(
        `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
         FROM attendance a
         JOIN employees e ON e.id = a.employee_id
         JOIN departments d ON d.id = e.department_id
         WHERE a.employee_id = ?
         ${dateFilter ? 'AND a.attendance_date = ?' : ''}
         ORDER BY a.attendance_date DESC`
      )
      .all(...(dateFilter ? [req.user.employee_id, dateFilter] : [req.user.employee_id]));
    res.json(rows);
    return;
  }

  const conditions: string[] = [];
  const params: Array<string | number> = [];
  if (dateFilter) {
    conditions.push('a.attendance_date = ?');
    params.push(dateFilter);
  }
  if (empFilter > 0) {
    conditions.push('a.employee_id = ?');
    params.push(empFilter);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY a.attendance_date DESC, a.employee_id ASC`
    )
    .all(...params);

  res.json(rows);
});

app.get('/api/attendance/date/:date', authenticateToken, requireAdmin, (req, res) => {
  const dateStr = sanitizeString(req.params.date, 20);
  const rows = db
    .prepare(
      `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE a.attendance_date = ?
       ORDER BY e.first_name ASC`
    )
    .all(dateStr);
  res.json(rows);
});

app.get('/api/attendance/employee/:employeeId', authenticateToken, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.employeeId);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  if (req.user?.role !== 'ADMIN' && req.user?.employee_id !== empId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  const records = db
    .prepare(
      `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE a.employee_id = ?
       ORDER BY a.attendance_date DESC`
    )
    .all(empId) as Array<{ status: AttendanceStatus }>;

  const totalDays = records.length;
  const presentDays = records.filter((r) => r.status === 'PRESENT').length;
  const halfDays = records.filter((r) => r.status === 'HALF_DAY').length;
  const leaveDays = records.filter((r) => r.status === 'LEAVE').length;
  const absentDays = records.filter((r) => r.status === 'ABSENT').length;
  const weightedScore = presentDays + halfDays * 0.5;
  const attendancePercentage = totalDays > 0 ? Math.round((weightedScore / totalDays) * 1000) / 10 : 0;

  res.json({
    records,
    summary: {
      totalDays,
      presentDays,
      halfDays,
      leaveDays,
      absentDays,
      attendancePercentage,
    },
  });
});

// ==================== SALARY MANAGEMENT ====================

app.post('/api/salaries', authenticateToken, requireAdmin, (req, res) => {
  const employee_id = Number(req.body?.employee_id);
  const basic_salary = Number(req.body?.basic_salary);
  const allowances = Number(req.body?.allowances ?? 0);
  const deductions = Number(req.body?.deductions ?? 0);
  const payment_date = sanitizeString(req.body?.payment_date, 20);

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !Number.isFinite(basic_salary) ||
    basic_salary < 0 ||
    !Number.isFinite(allowances) ||
    allowances < 0 ||
    !Number.isFinite(deductions) ||
    deductions < 0 ||
    !payment_date
  ) {
    res.status(400).json({ error: 'Valid employee, salary components, and payment date are required.' });
    return;
  }

  const net_salary = Math.max(0, Math.round((basic_salary + allowances - deductions) * 100) / 100);
  const empExists = db.prepare('SELECT id FROM employees WHERE id = ?').get(employee_id);
  if (!empExists) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO salaries (employee_id, basic_salary, allowances, deductions, net_salary, payment_date)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(employee_id, basic_salary, allowances, deductions, net_salary, payment_date);

  const created = db
    .prepare(
      `SELECT s.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM salaries s
       JOIN employees e ON e.id = s.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE s.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json(created);
});

app.get('/api/salaries', authenticateToken, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM salaries s
       JOIN employees e ON e.id = s.employee_id
       JOIN departments d ON d.id = e.department_id
       ORDER BY s.payment_date DESC, s.id DESC`
    )
    .all();
  res.json(rows);
});

app.get('/api/salaries/employee/:employeeId', authenticateToken, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.employeeId);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  if (req.user?.role !== 'ADMIN') {
    if (req.user?.employee_id !== empId) {
      res.status(403).json({ error: 'Access denied. Salary records are restricted.' });
      return;
    }
    const empRow = db.prepare('SELECT salary_visible FROM employees WHERE id = ?').get(empId) as
      | { salary_visible: number }
      | undefined;
    if (!empRow || empRow.salary_visible !== 1) {
      res.status(403).json({ error: 'Salary disclosure is not enabled for your profile.' });
      return;
    }
  }

  const rows = db
    .prepare(
      `SELECT s.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM salaries s
       JOIN employees e ON e.id = s.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE s.employee_id = ?
       ORDER BY s.payment_date DESC, s.id DESC`
    )
    .all(empId);
  res.json(rows);
});

// ==================== DASHBOARD ANALYTICS ====================

app.get('/api/dashboard/statistics', authenticateToken, requireAdmin, (_req, res) => {
  const stats = db
    .prepare(
      `SELECT
         COUNT(*) AS totalEmployees,
         SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeEmployees,
         SUM(CASE WHEN status != 'ACTIVE' THEN 1 ELSE 0 END) AS inactiveEmployees,
         ROUND(AVG(salary), 2) AS averageSalary
       FROM employees`
    )
    .get() as {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    averageSalary: number;
  };

  const deptCount = (db.prepare('SELECT COUNT(*) AS count FROM departments').get() as { count: number }).count;

  const recentEmployees = db
    .prepare(
      `SELECT e.*, d.department_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       ORDER BY e.id DESC
       LIMIT 5`
    )
    .all();

  const recentAttendance = db
    .prepare(
      `SELECT a.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       JOIN departments d ON d.id = e.department_id
       ORDER BY a.attendance_date DESC, a.id DESC
       LIMIT 6`
    )
    .all();

  const pendingLeavesRow = db
    .prepare("SELECT COUNT(*) AS count FROM leave_requests WHERE status = 'PENDING'")
    .get() as { count: number };

  const avgRatingRow = db
    .prepare('SELECT ROUND(COALESCE(AVG(rating), 0), 1) AS avgRating FROM performance_reviews')
    .get() as { avgRating: number };

  const pendingLeaveRequests = db
    .prepare(
      `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE l.status = 'PENDING'
       ORDER BY l.id DESC
       LIMIT 5`
    )
    .all();

  const recentAuditLogs = db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 6')
    .all();

  const attendanceTrend = db
    .prepare(
      `SELECT attendance_date AS date,
              SUM(CASE WHEN status IN ('PRESENT', 'HALF_DAY') THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN status IN ('ABSENT', 'LEAVE') THEN 1 ELSE 0 END) AS absentOrLeave
       FROM attendance
       GROUP BY attendance_date
       ORDER BY attendance_date ASC
       LIMIT 10`
    )
    .all();

  res.json({
    totalEmployees: stats.totalEmployees || 0,
    activeEmployees: stats.activeEmployees || 0,
    inactiveEmployees: stats.inactiveEmployees || 0,
    totalDepartments: deptCount || 0,
    averageSalary: stats.averageSalary || 0,
    pendingLeaves: pendingLeavesRow.count || 0,
    averageRating: avgRatingRow.avgRating || 0,
    recentEmployees,
    recentAttendance,
    pendingLeaveRequests,
    recentAuditLogs,
    attendanceTrend,
  });
});

app.get('/api/dashboard/department-distribution', authenticateToken, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.department_name AS departmentName,
              COUNT(e.id) AS count,
              ROUND(COALESCE(AVG(e.salary), 0), 0) AS avgSalary
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id
       GROUP BY d.id
       ORDER BY count DESC, d.department_name ASC`
    )
    .all();
  res.json(rows);
});

app.get('/api/dashboard/employee-status', authenticateToken, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT status, COUNT(*) AS count
       FROM employees
       GROUP BY status
       ORDER BY count DESC`
    )
    .all();
  res.json(rows);
});

// ==================== LEAVE REQUESTS & APPROVALS ====================

app.get('/api/leaves', authenticateToken, (req: AuthenticatedRequest, res) => {
  const statusFilter = sanitizeString(req.query.status, 20);
  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    const rows = db
      .prepare(
        `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
         FROM leave_requests l
         JOIN employees e ON e.id = l.employee_id
         JOIN departments d ON d.id = e.department_id
         WHERE l.employee_id = ?
         ORDER BY l.id DESC`
      )
      .all(req.user.employee_id);
    res.json(rows);
    return;
  }

  const validStatus = ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter);
  const rows = db
    .prepare(
      `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       JOIN departments d ON d.id = e.department_id
       ${validStatus ? 'WHERE l.status = ?' : ''}
       ORDER BY CASE l.status WHEN 'PENDING' THEN 0 ELSE 1 END, l.id DESC`
    )
    .all(...(validStatus ? [statusFilter] : []));
  res.json(rows);
});

app.post('/api/leaves', authenticateToken, (req: AuthenticatedRequest, res) => {
  const employee_id =
    req.user?.role === 'ADMIN' && req.body?.employee_id
      ? Number(req.body.employee_id)
      : Number(req.user?.employee_id);
  const leave_type = sanitizeString(req.body?.leave_type, 20);
  const start_date = sanitizeString(req.body?.start_date, 20);
  const end_date = sanitizeString(req.body?.end_date, 20);
  const reason = sanitizeString(req.body?.reason, 300);

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !['ANNUAL', 'SICK', 'CASUAL', 'UNPAID'].includes(leave_type) ||
    !start_date ||
    !end_date ||
    !reason
  ) {
    res.status(400).json({ error: 'Valid employee, leave type, dates, and reason are required.' });
    return;
  }

  const startMs = Date.parse(start_date);
  const endMs = Date.parse(end_date);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    res.status(400).json({ error: 'End date must be on or after start date.' });
    return;
  }

  const days_count = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
  const emp = db.prepare('SELECT id, first_name, last_name FROM employees WHERE id = ?').get(employee_id) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!emp) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`
    )
    .run(employee_id, leave_type, start_date, end_date, days_count, reason);

  recordAuditLog(
    req.user?.username || 'User',
    'LEAVE_SUBMITTED',
    'LeaveRequest',
    `${emp.first_name} ${emp.last_name} requested ${days_count} day(s) of ${leave_type} leave.`
  );

  const created = db
    .prepare(
      `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE l.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json(created);
});

app.put('/api/leaves/:id/decision', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const leaveId = Number(req.params.id);
  const status = sanitizeString(req.body?.status, 20);
  const review_note = sanitizeString(req.body?.review_note, 250);

  if (!Number.isInteger(leaveId) || leaveId <= 0 || !['APPROVED', 'REJECTED'].includes(status)) {
    res.status(400).json({ error: 'Valid leave ID and decision (APPROVED/REJECTED) required.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       WHERE l.id = ?`
    )
    .get(leaveId) as { id: number; employee_id: number; employee_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }

  const reviewer = req.user?.username || 'Administrator';
  db.prepare(
    'UPDATE leave_requests SET status = ?, reviewed_by = ?, review_note = ? WHERE id = ?'
  ).run(status, reviewer, review_note, leaveId);

  recordAuditLog(
    reviewer,
    status === 'APPROVED' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
    'LeaveRequest',
    `${status === 'APPROVED' ? 'Approved' : 'Rejected'} leave request for ${existing.employee_name}.`
  );

  const updated = db
    .prepare(
      `SELECT l.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM leave_requests l
       JOIN employees e ON e.id = l.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE l.id = ?`
    )
    .get(leaveId);
  res.json(updated);
});

// ==================== PERFORMANCE REVIEWS ====================

app.get('/api/reviews', authenticateToken, (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    const rows = db
      .prepare(
        `SELECT r.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
         FROM performance_reviews r
         JOIN employees e ON e.id = r.employee_id
         JOIN departments d ON d.id = e.department_id
         WHERE r.employee_id = ?
         ORDER BY r.review_date DESC, r.id DESC`
      )
      .all(req.user.employee_id);
    res.json(rows);
    return;
  }

  const rows = db
    .prepare(
      `SELECT r.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM performance_reviews r
       JOIN employees e ON e.id = r.employee_id
       JOIN departments d ON d.id = e.department_id
       ORDER BY r.review_date DESC, r.id DESC`
    )
    .all();
  res.json(rows);
});

app.post('/api/reviews', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const employee_id = Number(req.body?.employee_id);
  const review_period = sanitizeString(req.body?.review_period, 50);
  const rating = Number(req.body?.rating);
  const goals_completed = Number(req.body?.goals_completed ?? 0);
  const goals_total = Number(req.body?.goals_total ?? 1);
  const strengths = sanitizeString(req.body?.strengths, 300);
  const feedback = sanitizeString(req.body?.feedback, 400);
  const review_date = sanitizeString(req.body?.review_date, 20) || new Date().toISOString().split('T')[0];

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !review_period ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !Number.isInteger(goals_completed) ||
    goals_completed < 0 ||
    !Number.isInteger(goals_total) ||
    goals_total < 1
  ) {
    res.status(400).json({ error: 'Valid employee, review period, rating (1-5), and goals are required.' });
    return;
  }

  const emp = db.prepare('SELECT id, first_name, last_name FROM employees WHERE id = ?').get(employee_id) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!emp) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const reviewer_name = req.user?.username || 'HR Administrator';
  const result = db
    .prepare(
      `INSERT INTO performance_reviews (employee_id, reviewer_name, review_period, rating, goals_completed, goals_total, strengths, feedback, review_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(employee_id, reviewer_name, review_period, rating, goals_completed, goals_total, strengths, feedback, review_date);

  recordAuditLog(
    reviewer_name,
    'REVIEW_PUBLISHED',
    'PerformanceReview',
    `Logged ${review_period} appraisal (${rating}/5) for ${emp.first_name} ${emp.last_name}.`
  );

  const created = db
    .prepare(
      `SELECT r.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM performance_reviews r
       JOIN employees e ON e.id = r.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE r.id = ?`
    )
    .get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

// ==================== HR ANNOUNCEMENTS & ORG CHART ====================

app.get('/api/announcements', authenticateToken, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM announcements ORDER BY pinned DESC, id DESC LIMIT 12')
    .all();
  res.json(rows);
});

app.post('/api/announcements', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const title = sanitizeString(req.body?.title, 120);
  const category = sanitizeString(req.body?.category, 40) || 'General';
  const content = sanitizeString(req.body?.content, 600);
  const pinned = req.body?.pinned ? 1 : 0;

  if (!title || !content) {
    res.status(400).json({ error: 'Announcement title and content are required.' });
    return;
  }

  const author_name = req.user?.username || 'HR Administration';
  const published_at = new Date().toISOString().split('T')[0];
  const result = db
    .prepare(
      'INSERT INTO announcements (title, category, content, author_name, published_at, pinned) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(title, category, content, author_name, published_at, pinned);

  recordAuditLog(author_name, 'ANNOUNCEMENT_POSTED', 'Announcement', `Published notice: "${title}".`);

  const created = db.prepare('SELECT * FROM announcements WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

app.delete('/api/announcements/:id', authenticateToken, requireAdmin, (req, res) => {
  const annId = Number(req.params.id);
  if (!Number.isInteger(annId) || annId <= 0) {
    res.status(400).json({ error: 'Invalid announcement ID.' });
    return;
  }
  db.prepare('DELETE FROM announcements WHERE id = ?').run(annId);
  res.json({ message: 'Announcement removed.' });
});

app.get('/api/org-chart', authenticateToken, requireAdmin, (_req, res) => {
  const depts = db.prepare('SELECT * FROM departments ORDER BY department_name ASC').all() as Array<{
    id: number;
    department_name: string;
    description: string;
    department_head: string;
  }>;

  const employees = db
    .prepare(
      `SELECT id, first_name, last_name, designation, email, status, profile_image, department_id, salary
       FROM employees
       ORDER BY first_name ASC`
    )
    .all() as Array<{
    id: number;
    first_name: string;
    last_name: string;
    designation: string;
    email: string;
    status: string;
    profile_image: string;
    department_id: number;
    salary: number;
  }>;

  const tree = depts.map((d) => {
    const members = employees.filter((e) => e.department_id === d.id);
    const total_salary_budget = members.reduce((sum, m) => sum + (Number(m.salary) || 0), 0);
    return {
      ...d,
      total_salary_budget,
      members: members.map(({ salary: _s, department_id: _d, ...rest }) => rest),
    };
  });

  res.json(tree);
});

app.get('/api/audit-logs', authenticateToken, requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 30').all();
  res.json(rows);
});

// ==================== BANK ACCOUNTS & SALARY TRANSACTIONS ====================

function maskAccountNumber(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length < 4) return '';
  return `**** ${clean.slice(-4).toUpperCase()}`;
}

function maskTaxId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length < 4) return '';
  return `***-**-${clean.slice(-4).toUpperCase()}`;
}

app.get('/api/bank-accounts', authenticateToken, (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    const ownRows = db
      .prepare(
        `SELECT b.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
         FROM employee_bank_accounts b
         JOIN employees e ON e.id = b.employee_id
         JOIN departments d ON d.id = e.department_id
         WHERE b.employee_id = ?`
      )
      .all(req.user.employee_id);
    res.json(ownRows);
    return;
  }

  const rows = db
    .prepare(
      `SELECT b.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM employee_bank_accounts b
       JOIN employees e ON e.id = b.employee_id
       JOIN departments d ON d.id = e.department_id
       ORDER BY e.first_name ASC, e.last_name ASC`
    )
    .all();
  res.json(rows);
});

app.put('/api/bank-accounts/:employeeId', authenticateToken, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.employeeId);
  if (!Number.isInteger(empId) || empId <= 0) {
    res.status(400).json({ error: 'Invalid employee ID.' });
    return;
  }

  const isAdmin = req.user?.role === 'ADMIN';
  if (!isAdmin && req.user?.employee_id !== empId) {
    res.status(403).json({ error: 'You are only permitted to manage your own payout account.' });
    return;
  }

  const emp = db.prepare('SELECT id, first_name, last_name FROM employees WHERE id = ?').get(empId) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!emp) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const account_holder_name = sanitizeString(req.body?.account_holder_name, 120) || `${emp.first_name} ${emp.last_name}`;
  const bank_name = sanitizeString(req.body?.bank_name, 120);
  const account_type = sanitizeString(req.body?.account_type, 20);
  const routing_code = sanitizeString(req.body?.routing_code, 32).replace(/[^a-zA-Z0-9-]/g, '');
  const payment_method = sanitizeString(req.body?.payment_method, 30);
  const rawAccountNumber = sanitizeString(req.body?.account_number, 34);
  const rawTaxId = sanitizeString(req.body?.tax_id, 24);

  if (
    !bank_name ||
    !['CHECKING', 'SAVINGS'].includes(account_type) ||
    routing_code.length < 4 ||
    !['ACH_DIRECT_DEPOSIT', 'WIRE_TRANSFER', 'CHECK'].includes(payment_method)
  ) {
    res.status(400).json({ error: 'Valid bank name, account type, routing/IFSC code, and payment method are required.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM employee_bank_accounts WHERE employee_id = ?')
    .get(empId) as { id: number; account_number_masked: string; tax_id_masked: string } | undefined;

  let account_number_masked = existing?.account_number_masked || '';
  if (rawAccountNumber && !rawAccountNumber.startsWith('****')) {
    const masked = maskAccountNumber(rawAccountNumber);
    if (!masked) {
      res.status(400).json({ error: 'Account number must contain at least 4 alphanumeric characters.' });
      return;
    }
    account_number_masked = masked;
  } else if (!existing) {
    res.status(400).json({ error: 'Account number (minimum 4 digits) is required when creating a payout account.' });
    return;
  }

  let tax_id_masked = existing?.tax_id_masked || '***-**-0000';
  if (rawTaxId && !rawTaxId.startsWith('***-**-')) {
    const maskedTax = maskTaxId(rawTaxId);
    if (maskedTax) {
      tax_id_masked = maskedTax;
    }
  }

  const verification_status = isAdmin
    ? req.body?.verification_status === 'PENDING'
      ? 'PENDING'
      : 'VERIFIED'
    : 'PENDING';
  const updated_at = new Date().toISOString().split('T')[0];

  if (existing) {
    db.prepare(
      `UPDATE employee_bank_accounts
       SET account_holder_name = ?, bank_name = ?, account_type = ?, account_number_masked = ?,
           routing_code = ?, payment_method = ?, tax_id_masked = ?, verification_status = ?, updated_at = ?
       WHERE employee_id = ?`
    ).run(
      account_holder_name,
      bank_name,
      account_type,
      account_number_masked,
      routing_code,
      payment_method,
      tax_id_masked,
      verification_status,
      updated_at,
      empId
    );
  } else {
    db.prepare(
      `INSERT INTO employee_bank_accounts (
         employee_id, account_holder_name, bank_name, account_type, account_number_masked,
         routing_code, payment_method, tax_id_masked, verification_status, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      empId,
      account_holder_name,
      bank_name,
      account_type,
      account_number_masked,
      routing_code,
      payment_method,
      tax_id_masked,
      verification_status,
      updated_at
    );
  }

  recordAuditLog(
    req.user?.username || 'User',
    'BANK_ACCOUNT_UPDATED',
    'BankAccount',
    `Updated payout bank details (${bank_name} ${account_number_masked}) for ${emp.first_name} ${emp.last_name}.`
  );

  const saved = db
    .prepare(
      `SELECT b.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM employee_bank_accounts b
       JOIN employees e ON e.id = b.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE b.employee_id = ?`
    )
    .get(empId);

  res.json(saved);
});

app.patch('/api/bank-accounts/:id/verify', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const accountId = Number(req.params.id);
  const status = req.body?.verification_status === 'PENDING' ? 'PENDING' : 'VERIFIED';

  if (!Number.isInteger(accountId) || accountId <= 0) {
    res.status(400).json({ error: 'Invalid bank account ID.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT b.*, (e.first_name || ' ' || e.last_name) AS employee_name
       FROM employee_bank_accounts b
       JOIN employees e ON e.id = b.employee_id
       WHERE b.id = ?`
    )
    .get(accountId) as { id: number; employee_name: string; bank_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Bank account record not found.' });
    return;
  }

  const updated_at = new Date().toISOString().split('T')[0];
  db.prepare('UPDATE employee_bank_accounts SET verification_status = ?, updated_at = ? WHERE id = ?').run(
    status,
    updated_at,
    accountId
  );

  recordAuditLog(
    req.user?.username || 'Administrator',
    'BANK_ACCOUNT_VERIFIED',
    'BankAccount',
    `Marked ${existing.employee_name}'s ${existing.bank_name} account as ${status}.`
  );

  const updated = db
    .prepare(
      `SELECT b.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM employee_bank_accounts b
       JOIN employees e ON e.id = b.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE b.id = ?`
    )
    .get(accountId);
  res.json(updated);
});

app.get('/api/salary-transactions', authenticateToken, (req: AuthenticatedRequest, res) => {
  const statusFilter = sanitizeString(req.query.status, 20);
  const typeFilter = sanitizeString(req.query.type, 30);
  const keyword = sanitizeString(req.query.keyword, 80);

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    const empRow = db
      .prepare('SELECT salary_visible FROM employees WHERE id = ?')
      .get(req.user.employee_id) as { salary_visible: number } | undefined;
    if (!empRow || empRow.salary_visible === 0) {
      res.status(403).json({ error: 'Salary transaction details are currently restricted by HR policy.' });
      return;
    }
    conditions.push('t.employee_id = ?');
    params.push(req.user.employee_id);
  }

  if (statusFilter && ['COMPLETED', 'PROCESSING', 'FAILED'].includes(statusFilter)) {
    conditions.push('t.status = ?');
    params.push(statusFilter);
  }

  if (typeFilter && ['MONTHLY_PAYROLL', 'BONUS', 'REIMBURSEMENT', 'ADJUSTMENT'].includes(typeFilter)) {
    conditions.push('t.transaction_type = ?');
    params.push(typeFilter);
  }

  if (keyword) {
    const like = `%${keyword}%`;
    conditions.push(
      `(t.transaction_ref LIKE ? OR e.first_name LIKE ? OR e.last_name LIKE ? OR t.bank_name LIKE ? OR t.remarks LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT t.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name
       FROM salary_transactions t
       JOIN employees e ON e.id = t.employee_id
       JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY t.transaction_date DESC, t.id DESC`
    )
    .all(...params);

  res.json(rows);
});

app.post('/api/salary-transactions', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const employee_id = Number(req.body?.employee_id);
  const transaction_type = sanitizeString(req.body?.transaction_type, 30);
  const amount = Number(req.body?.amount);
  const status = sanitizeString(req.body?.status, 20) || 'COMPLETED';
  const transaction_date = sanitizeString(req.body?.transaction_date, 20) || new Date().toISOString().split('T')[0];
  const remarks = sanitizeString(req.body?.remarks, 250);

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !['MONTHLY_PAYROLL', 'BONUS', 'REIMBURSEMENT', 'ADJUSTMENT'].includes(transaction_type) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !['COMPLETED', 'PROCESSING', 'FAILED'].includes(status)
  ) {
    res.status(400).json({ error: 'Valid employee, transaction type, positive amount, and status are required.' });
    return;
  }

  const emp = db.prepare('SELECT id, first_name, last_name FROM employees WHERE id = ?').get(employee_id) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!emp) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const bank = db
    .prepare('SELECT bank_name, account_number_masked, payment_method FROM employee_bank_accounts WHERE employee_id = ?')
    .get(employee_id) as { bank_name: string; account_number_masked: string; payment_method: string } | undefined;

  const bank_name = bank?.bank_name || 'Corporate Payroll Check';
  const account_number_masked = bank?.account_number_masked || '**** 0000';
  const payment_method = bank?.payment_method || 'CHECK';

  const year = new Date().getFullYear();
  const maxIdRow = db.prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM salary_transactions').get() as { maxId: number };
  const transaction_ref = `TXN-${year}-${String(4101 + maxIdRow.maxId).padStart(4, '0')}`;

  const result = db
    .prepare(
      `INSERT INTO salary_transactions (
         transaction_ref, employee_id, bank_name, account_number_masked,
         transaction_type, payment_method, amount, status, transaction_date, remarks
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      transaction_ref,
      employee_id,
      bank_name,
      account_number_masked,
      transaction_type,
      payment_method,
      amount,
      status,
      transaction_date,
      remarks
    );

  recordAuditLog(
    req.user?.username || 'Administrator',
    'SALARY_TXN_CREATED',
    'SalaryTransaction',
    `Issued ${transaction_ref} ($${amount.toLocaleString()}) to ${emp.first_name} ${emp.last_name}.`
  );

  const created = db
    .prepare(
      `SELECT t.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name
       FROM salary_transactions t
       JOIN employees e ON e.id = t.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE t.id = ?`
    )
    .get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

app.patch('/api/salary-transactions/:id/status', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const txnId = Number(req.params.id);
  const status = sanitizeString(req.body?.status, 20);

  if (!Number.isInteger(txnId) || txnId <= 0 || !['COMPLETED', 'PROCESSING', 'FAILED'].includes(status)) {
    res.status(400).json({ error: 'Valid transaction ID and status (COMPLETED/PROCESSING/FAILED) are required.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT t.*, (e.first_name || ' ' || e.last_name) AS employee_name
       FROM salary_transactions t
       JOIN employees e ON e.id = t.employee_id
       WHERE t.id = ?`
    )
    .get(txnId) as { id: number; transaction_ref: string; employee_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Salary transaction not found.' });
    return;
  }

  db.prepare('UPDATE salary_transactions SET status = ? WHERE id = ?').run(status, txnId);

  recordAuditLog(
    req.user?.username || 'Administrator',
    'SALARY_TXN_UPDATED',
    'SalaryTransaction',
    `Updated ${existing.transaction_ref} for ${existing.employee_name} to ${status}.`
  );

  const updated = db
    .prepare(
      `SELECT t.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name
       FROM salary_transactions t
       JOIN employees e ON e.id = t.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE t.id = ?`
    )
    .get(txnId);
  res.json(updated);
});

// ==================== EMPLOYEE ONBOARDING CHECKLIST ====================

app.get('/api/onboarding', authenticateToken, (req: AuthenticatedRequest, res) => {
  const category = sanitizeString(req.query.category, 30);
  const employeeIdParam = Number(req.query.employeeId || 0);

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (req.user?.role !== 'ADMIN') {
    if (!req.user?.employee_id) {
      res.json([]);
      return;
    }
    conditions.push('o.employee_id = ?');
    params.push(req.user.employee_id);
  } else if (Number.isInteger(employeeIdParam) && employeeIdParam > 0) {
    conditions.push('o.employee_id = ?');
    params.push(employeeIdParam);
  }

  if (category && ['IT_SETUP', 'HR_COMPLIANCE', 'PAYROLL_TAX', 'TEAM_ORIENTATION'].includes(category)) {
    conditions.push('o.category = ?');
    params.push(category);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT o.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM onboarding_tasks o
       JOIN employees e ON e.id = o.employee_id
       JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY o.completed ASC, o.due_date ASC, o.id DESC`
    )
    .all(...params);

  res.json(rows);
});

app.post('/api/onboarding', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const employee_id = Number(req.body?.employee_id);
  const task_title = sanitizeString(req.body?.task_title, 180);
  const category = sanitizeString(req.body?.category, 30);
  const due_date = sanitizeString(req.body?.due_date, 20);
  const assigned_to = sanitizeString(req.body?.assigned_to, 100) || (req.user?.username || 'HR Operations');

  if (
    !Number.isInteger(employee_id) ||
    employee_id <= 0 ||
    !task_title ||
    !['IT_SETUP', 'HR_COMPLIANCE', 'PAYROLL_TAX', 'TEAM_ORIENTATION'].includes(category) ||
    !due_date
  ) {
    res.status(400).json({ error: 'Valid employee, task title, category, and due date are required.' });
    return;
  }

  const emp = db.prepare('SELECT id, first_name, last_name FROM employees WHERE id = ?').get(employee_id) as
    | { id: number; first_name: string; last_name: string }
    | undefined;
  if (!emp) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO onboarding_tasks (employee_id, task_title, category, due_date, assigned_to, completed, completed_at)
       VALUES (?, ?, ?, ?, ?, 0, '')`
    )
    .run(employee_id, task_title, category, due_date, assigned_to);

  recordAuditLog(
    req.user?.username || 'Administrator',
    'ONBOARDING_TASK_ADDED',
    'Onboarding',
    `Assigned "${task_title}" to ${emp.first_name} ${emp.last_name}.`
  );

  const created = db
    .prepare(
      `SELECT o.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM onboarding_tasks o
       JOIN employees e ON e.id = o.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE o.id = ?`
    )
    .get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

app.patch('/api/onboarding/:id/toggle', authenticateToken, (req: AuthenticatedRequest, res) => {
  const taskId = Number(req.params.id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    res.status(400).json({ error: 'Invalid onboarding task ID.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT o.*, (e.first_name || ' ' || e.last_name) AS employee_name
       FROM onboarding_tasks o
       JOIN employees e ON e.id = o.employee_id
       WHERE o.id = ?`
    )
    .get(taskId) as { id: number; employee_id: number; task_title: string; completed: number; employee_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Onboarding task not found.' });
    return;
  }

  if (req.user?.role !== 'ADMIN' && req.user?.employee_id !== existing.employee_id) {
    res.status(403).json({ error: 'You are only permitted to update your own onboarding tasks.' });
    return;
  }

  const nextCompleted = existing.completed === 1 ? 0 : 1;
  const completedAt = nextCompleted === 1 ? new Date().toISOString().split('T')[0] : '';

  db.prepare('UPDATE onboarding_tasks SET completed = ?, completed_at = ? WHERE id = ?').run(
    nextCompleted,
    completedAt,
    taskId
  );

  recordAuditLog(
    req.user?.username || 'User',
    nextCompleted === 1 ? 'ONBOARDING_COMPLETED' : 'ONBOARDING_REOPENED',
    'Onboarding',
    `${nextCompleted === 1 ? 'Completed' : 'Reopened'} "${existing.task_title}" (${existing.employee_name}).`
  );

  const updated = db
    .prepare(
      `SELECT o.*, (e.first_name || ' ' || e.last_name) AS employee_name, d.department_name, e.designation
       FROM onboarding_tasks o
       JOIN employees e ON e.id = o.employee_id
       JOIN departments d ON d.id = e.department_id
       WHERE o.id = ?`
    )
    .get(taskId);
  res.json(updated);
});

app.delete('/api/onboarding/:id', authenticateToken, requireAdmin, (req: AuthenticatedRequest, res) => {
  const taskId = Number(req.params.id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    res.status(400).json({ error: 'Invalid onboarding task ID.' });
    return;
  }
  const existing = db.prepare('SELECT task_title FROM onboarding_tasks WHERE id = ?').get(taskId) as
    | { task_title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Onboarding task not found.' });
    return;
  }
  db.prepare('DELETE FROM onboarding_tasks WHERE id = ?').run(taskId);
  recordAuditLog(
    req.user?.username || 'Administrator',
    'ONBOARDING_TASK_DELETED',
    'Onboarding',
    `Removed onboarding task "${existing.task_title}".`
  );
  res.json({ message: 'Onboarding task removed.' });
});

// ==================== START SERVER & VITE ====================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PeopleCore EMS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
