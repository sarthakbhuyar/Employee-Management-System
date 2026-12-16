import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'ems_database.sqlite');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      department_name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      department_head TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      gender TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      address TEXT NOT NULL,
      department_id INTEGER NOT NULL,
      designation TEXT NOT NULL,
      joining_date TEXT NOT NULL,
      salary REAL NOT NULL CHECK (salary >= 0),
      salary_visible INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'ON_LEAVE')),
      profile_image TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'EMPLOYEE')),
      employee_id INTEGER NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      check_in TEXT NOT NULL DEFAULT '',
      check_out TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE')),
      UNIQUE (employee_id, attendance_date),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS salaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      basic_salary REAL NOT NULL CHECK (basic_salary >= 0),
      allowances REAL NOT NULL DEFAULT 0 CHECK (allowances >= 0),
      deductions REAL NOT NULL DEFAULT 0 CHECK (deductions >= 0),
      net_salary REAL NOT NULL CHECK (net_salary >= 0),
      payment_date TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      leave_type TEXT NOT NULL CHECK (leave_type IN ('ANNUAL', 'SICK', 'CASUAL', 'UNPAID')),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days_count INTEGER NOT NULL CHECK (days_count > 0),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      reviewed_by TEXT NOT NULL DEFAULT '',
      review_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS performance_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      reviewer_name TEXT NOT NULL,
      review_period TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      goals_completed INTEGER NOT NULL DEFAULT 0 CHECK (goals_completed >= 0),
      goals_total INTEGER NOT NULL DEFAULT 1 CHECK (goals_total > 0),
      strengths TEXT NOT NULL DEFAULT '',
      feedback TEXT NOT NULL DEFAULT '',
      review_date TEXT NOT NULL,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Policy',
      content TEXT NOT NULL,
      author_name TEXT NOT NULL,
      published_at TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS employee_bank_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL UNIQUE,
      account_holder_name TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      account_type TEXT NOT NULL CHECK (account_type IN ('CHECKING', 'SAVINGS')),
      account_number_masked TEXT NOT NULL,
      routing_code TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('ACH_DIRECT_DEPOSIT', 'WIRE_TRANSFER', 'CHECK')),
      tax_id_masked TEXT NOT NULL DEFAULT '***-**-0000',
      verification_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('VERIFIED', 'PENDING')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS salary_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_ref TEXT NOT NULL UNIQUE,
      employee_id INTEGER NOT NULL,
      bank_name TEXT NOT NULL,
      account_number_masked TEXT NOT NULL,
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('MONTHLY_PAYROLL', 'BONUS', 'REIMBURSEMENT', 'ADJUSTMENT')),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('ACH_DIRECT_DEPOSIT', 'WIRE_TRANSFER', 'CHECK')),
      amount REAL NOT NULL CHECK (amount > 0),
      status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'PROCESSING', 'FAILED')),
      transaction_date TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS onboarding_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      task_title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('IT_SETUP', 'HR_COMPLIANCE', 'PAYROLL_TAX', 'TEAM_ORIENTATION')),
      due_date TEXT NOT NULL,
      assigned_to TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      completed_at TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
    CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
    CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance(employee_id, attendance_date);
    CREATE INDEX IF NOT EXISTS idx_salaries_emp ON salaries(employee_id);
    CREATE INDEX IF NOT EXISTS idx_leaves_status ON leave_requests(status);
    CREATE INDEX IF NOT EXISTS idx_reviews_emp ON performance_reviews(employee_id);
    CREATE INDEX IF NOT EXISTS idx_txn_emp ON salary_transactions(employee_id);
    CREATE INDEX IF NOT EXISTS idx_txn_status ON salary_transactions(status);
    CREATE INDEX IF NOT EXISTS idx_onboarding_emp ON onboarding_tasks(employee_id);
  `);

  const deptCount = db.prepare('SELECT COUNT(*) as count FROM departments').get() as { count: number };
  if (deptCount.count === 0) {
    seedInitialData();
  }

  seedExtendedModulesIfEmpty();

  // If ADMIN_INITIAL_PASSWORD is configured in environment variables, ensure admin account exists
  const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  if (envAdminPass) {
    const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get() as { id: number } | undefined;
    const hash = bcrypt.hashSync(envAdminPass, 10);
    if (!existingAdmin) {
      db.prepare(
        'INSERT INTO users (username, email, password, role, employee_id) VALUES (?, ?, ?, ?, ?)'
      ).run('System Administrator', 'admin@peoplecore.io', hash, 'ADMIN', null);
    } else {
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, existingAdmin.id);
    }
  }
}

export function recordAuditLog(actorName: string, action: string, targetType: string, summary: string): void {
  db.prepare(
    'INSERT INTO audit_logs (actor_name, action, target_type, summary) VALUES (?, ?, ?, ?)'
  ).run(actorName, action, targetType, summary);
}

function seedExtendedModulesIfEmpty(): void {
  const employees = db.prepare('SELECT id, first_name, last_name FROM employees ORDER BY id ASC').all() as Array<{
    id: number;
    first_name: string;
    last_name: string;
  }>;
  if (employees.length === 0) return;

  const leaveCount = (db.prepare('SELECT COUNT(*) as count FROM leave_requests').get() as { count: number }).count;
  if (leaveCount === 0) {
    const insertLeave = db.prepare(`
      INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status, reviewed_by, review_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const today = new Date();
    const fmt = (offset: number) => {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      return d.toISOString().split('T')[0];
    };

    if (employees[4]) {
      insertLeave.run(employees[4].id, 'ANNUAL', fmt(5), fmt(8), 4, 'Family wedding travel out of state.', 'PENDING', '', '');
    }
    if (employees[5]) {
      insertLeave.run(employees[5].id, 'CASUAL', fmt(3), fmt(4), 2, 'Personal errands and home maintenance.', 'PENDING', '', '');
    }
    if (employees[6]) {
      insertLeave.run(employees[6].id, 'SICK', fmt(-2), fmt(1), 4, 'Recovery from seasonal flu.', 'APPROVED', 'Ananya Sharma', 'Approved — take full rest.');
    }
    if (employees[2]) {
      insertLeave.run(employees[2].id, 'ANNUAL', fmt(-15), fmt(-13), 3, 'Short coastal break.', 'APPROVED', 'Ananya Sharma', 'Approved.');
    }
  }

  const reviewCount = (db.prepare('SELECT COUNT(*) as count FROM performance_reviews').get() as { count: number }).count;
  if (reviewCount === 0) {
    const insertReview = db.prepare(`
      INSERT INTO performance_reviews (employee_id, reviewer_name, review_period, rating, goals_completed, goals_total, strengths, feedback, review_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const todayStr = new Date().toISOString().split('T')[0];
    if (employees[1]) {
      insertReview.run(employees[1].id, 'Ananya Sharma', 'Q4 2026', 5, 6, 6, 'Distributed architecture leadership and mentoring.', 'Delivered core microservices migration ahead of schedule.', todayStr);
    }
    if (employees[2]) {
      insertReview.run(employees[2].id, 'Ananya Sharma', 'Q4 2026', 5, 5, 5, 'Design system consistency and accessibility rigor.', 'Elevated enterprise UI standards across all modules.', todayStr);
    }
    if (employees[4]) {
      insertReview.run(employees[4].id, 'Daniel Mercer', 'Q4 2026', 4, 4, 5, 'REST API performance tuning and Spring Security.', 'Strong velocity; focus next quarter on automated integration tests.', todayStr);
    }
    if (employees[5]) {
      insertReview.run(employees[5].id, 'Daniel Mercer', 'Q4 2026', 4, 4, 5, 'Responsive React component engineering.', 'Great ownership of employee directory filters and tables.', todayStr);
    }
  }

  const annCount = (db.prepare('SELECT COUNT(*) as count FROM announcements').get() as { count: number }).count;
  if (annCount === 0) {
    const insertAnn = db.prepare(`
      INSERT INTO announcements (title, category, content, author_name, published_at, pinned)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const todayStr = new Date().toISOString().split('T')[0];
    insertAnn.run(
      'Year-End Payroll & Holiday Schedule',
      'Payroll',
      'December payroll disbursements will process on schedule. Please submit any pending leave requests before Friday 5:00 PM.',
      'Marcus Vance',
      todayStr,
      1
    );
    insertAnn.run(
      'Q4 Performance Appraisal Cycle Open',
      'HR Policy',
      'Department heads have finalized Q4 goal reviews. Employees can inspect their evaluation feedback directly inside their portal profile.',
      'Ananya Sharma',
      todayStr,
      0
    );
  }

  const auditCount = (db.prepare('SELECT COUNT(*) as count FROM audit_logs').get() as { count: number }).count;
  if (auditCount === 0) {
    recordAuditLog('Ananya Sharma', 'PAYROLL_SYNC', 'Salaries', 'Processed monthly payroll ledger for active workforce.');
    recordAuditLog('Daniel Mercer', 'REVIEW_PUBLISHED', 'Performance', 'Published Q4 2026 engineering performance evaluations.');
    recordAuditLog('Ananya Sharma', 'LEAVE_APPROVED', 'LeaveRequest', 'Approved medical leave request for Hannah Brooks.');
  }

  const bankCount = (db.prepare('SELECT COUNT(*) as count FROM employee_bank_accounts').get() as { count: number }).count;
  if (bankCount === 0) {
    const empRows = db.prepare('SELECT id, first_name, last_name, salary FROM employees ORDER BY id ASC').all() as Array<{
      id: number;
      first_name: string;
      last_name: string;
      salary: number;
    }>;

    const banks = [
      { bank: 'JPMorgan Chase', routing: '021000021', type: 'CHECKING', method: 'ACH_DIRECT_DEPOSIT', last4: '4829', tax4: '9104', verified: 'VERIFIED' },
      { bank: 'Bank of America', routing: '026009593', type: 'CHECKING', method: 'ACH_DIRECT_DEPOSIT', last4: '7310', tax4: '5521', verified: 'VERIFIED' },
      { bank: 'Wells Fargo', routing: '121000248', type: 'SAVINGS', method: 'ACH_DIRECT_DEPOSIT', last4: '6194', tax4: '3382', verified: 'VERIFIED' },
      { bank: 'Citibank', routing: '021000089', type: 'CHECKING', method: 'WIRE_TRANSFER', last4: '9042', tax4: '7740', verified: 'VERIFIED' },
      { bank: 'First Republic', routing: '321081669', type: 'CHECKING', method: 'ACH_DIRECT_DEPOSIT', last4: '2258', tax4: '1987', verified: 'VERIFIED' },
      { bank: 'Silicon Valley Commercial', routing: '121140399', type: 'CHECKING', method: 'ACH_DIRECT_DEPOSIT', last4: '8413', tax4: '6420', verified: 'PENDING' },
      { bank: 'US Bank', routing: '122105155', type: 'SAVINGS', method: 'ACH_DIRECT_DEPOSIT', last4: '3507', tax4: '2819', verified: 'VERIFIED' },
      { bank: 'Capital One', routing: '051405515', type: 'CHECKING', method: 'CHECK', last4: '1190', tax4: '4321', verified: 'PENDING' },
    ];

    const insertBank = db.prepare(`
      INSERT INTO employee_bank_accounts (
        employee_id, account_holder_name, bank_name, account_type,
        account_number_masked, routing_code, payment_method, tax_id_masked, verification_status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const todayStr = new Date().toISOString().split('T')[0];
    empRows.forEach((emp, idx) => {
      const b = banks[idx % banks.length];
      insertBank.run(
        emp.id,
        `${emp.first_name} ${emp.last_name}`,
        b.bank,
        b.type,
        `**** ${b.last4}`,
        b.routing,
        b.method,
        `***-**-${b.tax4}`,
        b.verified,
        todayStr
      );
    });
  }

  const txnCount = (db.prepare('SELECT COUNT(*) as count FROM salary_transactions').get() as { count: number }).count;
  if (txnCount === 0) {
    const empWithBanks = db
      .prepare(
        `SELECT e.id, e.salary, b.bank_name, b.account_number_masked, b.payment_method
         FROM employees e
         JOIN employee_bank_accounts b ON b.employee_id = e.id
         ORDER BY e.id ASC`
      )
      .all() as Array<{
      id: number;
      salary: number;
      bank_name: string;
      account_number_masked: string;
      payment_method: string;
    }>;

    const insertTxn = db.prepare(`
      INSERT INTO salary_transactions (
        transaction_ref, employee_id, bank_name, account_number_masked,
        transaction_type, payment_method, amount, status, transaction_date, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const today = new Date();
    const fmt = (offset: number) => {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      return d.toISOString().split('T')[0];
    };

    empWithBanks.slice(0, 6).forEach((row, idx) => {
      const monthlyNet = Math.round((row.salary / 12) * 0.94);
      insertTxn.run(
        `TXN-2026-410${idx + 1}`,
        row.id,
        row.bank_name,
        row.account_number_masked,
        'MONTHLY_PAYROLL',
        row.payment_method,
        monthlyNet,
        idx === 5 ? 'PROCESSING' : 'COMPLETED',
        fmt(-idx),
        'Monthly regular payroll disbursement'
      );
    });

    if (empWithBanks[1]) {
      insertTxn.run(
        'TXN-2026-4107',
        empWithBanks[1].id,
        empWithBanks[1].bank_name,
        empWithBanks[1].account_number_masked,
        'BONUS',
        empWithBanks[1].payment_method,
        4500,
        'COMPLETED',
        fmt(-3),
        'Q4 Architecture milestone bonus'
      );
    }
    if (empWithBanks[4]) {
      insertTxn.run(
        'TXN-2026-4108',
        empWithBanks[4].id,
        empWithBanks[4].bank_name,
        empWithBanks[4].account_number_masked,
        'REIMBURSEMENT',
        empWithBanks[4].payment_method,
        640,
        'COMPLETED',
        fmt(-2),
        'Home office workstation equipment reimbursement'
      );
    }
    if (empWithBanks[3]) {
      insertTxn.run(
        'TXN-2026-4109',
        empWithBanks[3].id,
        empWithBanks[3].bank_name,
        empWithBanks[3].account_number_masked,
        'BONUS',
        empWithBanks[3].payment_method,
        2800,
        'PROCESSING',
        fmt(0),
        'Year-end audit closing incentive'
      );
    }
  }

  const onboardingCount = (db.prepare('SELECT COUNT(*) as count FROM onboarding_tasks').get() as { count: number }).count;
  if (onboardingCount === 0) {
    const empRows = db.prepare('SELECT id FROM employees ORDER BY id ASC').all() as Array<{ id: number }>;
    const insertTask = db.prepare(`
      INSERT INTO onboarding_tasks (
        employee_id, task_title, category, due_date, assigned_to, completed, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const today = new Date();
    const fmt = (offset: number) => {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      return d.toISOString().split('T')[0];
    };

    const seedTasks: Array<[number, string, string, number, string, number]> = [
      [5, 'Provision MacBook Pro & GitHub Enterprise SSO', 'IT_SETUP', -5, 'IT Security Team', 1],
      [5, 'Submit W-4 Tax Withholding & Direct Deposit Form', 'PAYROLL_TAX', -2, 'Marcus Vance', 1],
      [5, 'Complete SOC-2 Security & Acceptable Use Policy', 'HR_COMPLIANCE', 2, 'Ananya Sharma', 0],
      [5, 'Attend Engineering Codebase Walkthrough', 'TEAM_ORIENTATION', 4, 'Daniel Mercer', 0],
      [4, 'Verify Multi-Factor Hardware Token (YubiKey)', 'IT_SETUP', -8, 'IT Security Team', 1],
      [4, 'Sign Mutual NDA & Intellectual Property Agreement', 'HR_COMPLIANCE', -6, 'Ananya Sharma', 1],
      [4, 'Enroll in Corporate Health & 401(k) Plan', 'PAYROLL_TAX', 3, 'Marcus Vance', 0],
      [6, 'Complete Annual Benefits Re-Certification', 'HR_COMPLIANCE', 5, 'Ananya Sharma', 0],
      [2, 'Conduct Design System Accessibility Review', 'TEAM_ORIENTATION', -3, 'Claire Sato', 1],
      [0, 'Approve Q4 New-Hire Compliance Audit Bundle', 'HR_COMPLIANCE', 1, 'Ananya Sharma', 0],
    ];

    seedTasks.forEach(([empIdx, title, category, offset, owner, done]) => {
      const emp = empRows[empIdx];
      if (emp) {
        insertTask.run(emp.id, title, category, fmt(offset), owner, done, done ? fmt(-1) : '');
      }
    });
  }
}

function seedInitialData(): void {
  const insertDept = db.prepare(
    'INSERT INTO departments (department_name, description, department_head) VALUES (?, ?, ?)'
  );

  const departments = [
    ['Engineering', 'Core platform architecture, backend services, and reliability engineering.', 'Daniel Mercer'],
    ['Product Design', 'UX research, design systems, and enterprise product interfaces.', 'Claire Sato'],
    ['Human Resources', 'Talent acquisition, employee relations, and people operations.', 'Ananya Sharma'],
    ['Finance & Operations', 'Payroll governance, FP&A, compliance, and corporate operations.', 'Marcus Vance'],
    ['Customer Success', 'Enterprise onboarding, technical account management, and support.', 'Hannah Brooks'],
  ];

  const deptIds: number[] = [];
  for (const [name, desc, head] of departments) {
    const res = insertDept.run(name, desc, head);
    deptIds.push(Number(res.lastInsertRowid));
  }

  const insertEmp = db.prepare(`
    INSERT INTO employees (
      first_name, last_name, email, phone, gender, date_of_birth, address,
      department_id, designation, joining_date, salary, salary_visible, status, profile_image
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const employees = [
    [
      'Ananya', 'Sharma', 'ananya.sharma@peoplecore.io', '+1 (415) 890-2411', 'Female',
      '1990-04-18', '742 Evergreen Terrace, Suite 4B, San Francisco, CA',
      deptIds[2], 'Director of People Operations', '2022-03-14', 128000, 1, 'ACTIVE',
      '/src/assets/images/avatar_hr_director_1797429234417.jpg'
    ],
    [
      'Daniel', 'Mercer', 'daniel.mercer@peoplecore.io', '+1 (415) 732-9104', 'Male',
      '1987-09-22', '1280 Howard St, Apt 902, San Francisco, CA',
      deptIds[0], 'Principal Java Architect', '2021-06-01', 156000, 1, 'ACTIVE',
      '/src/assets/images/avatar_eng_lead_1797429234717.jpg'
    ],
    [
      'Claire', 'Sato', 'claire.sato@peoplecore.io', '+1 (415) 614-3882', 'Female',
      '1992-11-05', '450 Mission St, Unit 14, San Francisco, CA',
      deptIds[1], 'Lead Product Designer', '2022-08-20', 132000, 1, 'ACTIVE',
      '/src/assets/images/avatar_design_lead_1797429232293.jpg'
    ],
    [
      'Marcus', 'Vance', 'marcus.vance@peoplecore.io', '+1 (415) 508-7749', 'Male',
      '1989-02-11', '910 Battery St, Suite 310, San Francisco, CA',
      deptIds[3], 'Finance Operations Manager', '2023-01-09', 118000, 1, 'ACTIVE',
      '/src/assets/images/avatar_finance_lead_1797429232592.jpg'
    ],
    [
      'Priya', 'Nair', 'priya.nair@peoplecore.io', '+1 (408) 442-1987', 'Female',
      '1995-07-30', '2210 Elm Ave, San Jose, CA',
      deptIds[0], 'Senior Spring Boot Engineer', '2023-05-15', 138000, 1, 'ACTIVE', ''
    ],
    [
      'Liam', 'OConnor', 'liam.oconnor@peoplecore.io', '+1 (650) 391-5520', 'Male',
      '1994-01-25', '88 University Ave, Palo Alto, CA',
      deptIds[0], 'Full Stack React Developer', '2024-02-01', 115000, 1, 'ACTIVE', ''
    ],
    [
      'Hannah', 'Brooks', 'hannah.brooks@peoplecore.io', '+1 (415) 289-6634', 'Female',
      '1991-06-12', '305 Brannan St, San Francisco, CA',
      deptIds[4], 'Customer Success Lead', '2023-09-11', 98000, 0, 'ON_LEAVE', ''
    ],
    [
      'Victor', 'Kowalski', 'victor.kowalski@peoplecore.io', '+1 (510) 901-4321', 'Male',
      '1988-12-03', '1940 Broadway, Oakland, CA',
      deptIds[3], 'Payroll Specialist', '2022-11-18', 86000, 1, 'INACTIVE', ''
    ]
  ];

  const empIds: number[] = [];
  for (const emp of employees) {
    const res = insertEmp.run(...emp);
    empIds.push(Number(res.lastInsertRowid));
  }

  // Seed recent 5 working days of attendance
  const insertAttendance = db.prepare(`
    INSERT INTO attendance (employee_id, attendance_date, check_in, check_out, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  const today = new Date();
  const dates: string[] = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }

  const statuses: Array<'PRESENT' | 'PRESENT' | 'PRESENT' | 'HALF_DAY' | 'LEAVE' | 'ABSENT'> = [
    'PRESENT', 'PRESENT', 'PRESENT', 'HALF_DAY', 'LEAVE', 'ABSENT'
  ];

  empIds.forEach((empId, idx) => {
    dates.forEach((dateStr, dIdx) => {
      const status = idx === 6 && dIdx >= 3 ? 'LEAVE' : idx === 7 ? 'ABSENT' : statuses[(idx + dIdx) % 4];
      const checkIn = status === 'PRESENT' || status === 'HALF_DAY' ? '09:05' : '';
      const checkOut = status === 'PRESENT' ? '18:02' : status === 'HALF_DAY' ? '13:15' : '';
      insertAttendance.run(empId, dateStr, checkIn, checkOut, status);
    });
  });

  // Seed monthly salary ledger records
  const insertSalary = db.prepare(`
    INSERT INTO salaries (employee_id, basic_salary, allowances, deductions, net_salary, payment_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const paymentMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
  employees.forEach((emp, idx) => {
    const annual = Number(emp[10]);
    const monthlyBasic = Math.round(annual / 12);
    const allowances = Math.round(monthlyBasic * 0.12);
    const deductions = Math.round(monthlyBasic * 0.18);
    const net = monthlyBasic + allowances - deductions;
    insertSalary.run(empIds[idx], monthlyBasic, allowances, deductions, net, paymentMonth);
  });
}
