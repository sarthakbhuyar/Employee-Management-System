export type UserRole = 'ADMIN' | 'EMPLOYEE';

export type EmploymentStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE';

export type LeaveType = 'ANNUAL' | 'SICK' | 'CASUAL' | 'UNPAID';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  employee_id: number | null;
}

export interface BootstrapStatus {
  needsAdminSetup: boolean;
  claimableEmployees: Array<{
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    designation: string;
  }>;
}

export interface Department {
  id: number;
  department_name: string;
  description: string;
  department_head: string;
  employee_count: number;
}

export interface Employee {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  gender: string;
  date_of_birth: string;
  address: string;
  department_id: number;
  department_name?: string;
  designation: string;
  joining_date: string;
  salary: number | null;
  salary_visible: number;
  status: EmploymentStatus;
  profile_image: string;
  has_account?: boolean;
}

export interface PaginatedEmployees {
  items: Employee[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  attendance_date: string;
  check_in: string;
  check_out: string;
  status: AttendanceStatus;
}

export interface EmployeeAttendanceResponse {
  records: AttendanceRecord[];
  summary: {
    totalDays: number;
    presentDays: number;
    halfDays: number;
    leaveDays: number;
    absentDays: number;
    attendancePercentage: number;
  };
}

export interface SalaryRecord {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  payment_date: string;
}

export interface LeaveRequest {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by: string;
  review_note: string;
  created_at: string;
}

export interface PerformanceReview {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  reviewer_name: string;
  review_period: string;
  rating: number;
  goals_completed: number;
  goals_total: number;
  strengths: string;
  feedback: string;
  review_date: string;
}

export interface Announcement {
  id: number;
  title: string;
  category: string;
  content: string;
  author_name: string;
  published_at: string;
  pinned: number;
}

export interface AuditLog {
  id: number;
  actor_name: string;
  action: string;
  target_type: string;
  summary: string;
  created_at: string;
}

export interface OrgChartDepartment {
  id: number;
  department_name: string;
  description: string;
  department_head: string;
  total_salary_budget: number;
  members: Array<{
    id: number;
    first_name: string;
    last_name: string;
    designation: string;
    email: string;
    status: EmploymentStatus;
    profile_image: string;
  }>;
}

export interface DashboardStatistics {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  totalDepartments: number;
  averageSalary: number;
  pendingLeaves: number;
  averageRating: number;
  recentEmployees: Employee[];
  recentAttendance: AttendanceRecord[];
  pendingLeaveRequests: LeaveRequest[];
  recentAuditLogs: AuditLog[];
  attendanceTrend: Array<{
    date: string;
    present: number;
    absentOrLeave: number;
  }>;
}

export interface DepartmentDistributionItem {
  departmentName: string;
  count: number;
  avgSalary: number;
}

export interface EmployeeStatusItem {
  status: string;
  count: number;
}

export type BankAccountType = 'CHECKING' | 'SAVINGS';

export type PayoutPaymentMethod = 'ACH_DIRECT_DEPOSIT' | 'WIRE_TRANSFER' | 'CHECK';

export type BankVerificationStatus = 'VERIFIED' | 'PENDING';

export interface EmployeeBankAccount {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  account_holder_name: string;
  bank_name: string;
  account_type: BankAccountType;
  account_number_masked: string;
  routing_code: string;
  payment_method: PayoutPaymentMethod;
  tax_id_masked: string;
  verification_status: BankVerificationStatus;
  updated_at: string;
}

export type SalaryTransactionType = 'MONTHLY_PAYROLL' | 'BONUS' | 'REIMBURSEMENT' | 'ADJUSTMENT';

export type SalaryTransactionStatus = 'COMPLETED' | 'PROCESSING' | 'FAILED';

export interface SalaryTransaction {
  id: number;
  transaction_ref: string;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  bank_name: string;
  account_number_masked: string;
  transaction_type: SalaryTransactionType;
  payment_method: PayoutPaymentMethod;
  amount: number;
  status: SalaryTransactionStatus;
  transaction_date: string;
  remarks: string;
}

export type OnboardingCategory = 'IT_SETUP' | 'HR_COMPLIANCE' | 'PAYROLL_TAX' | 'TEAM_ORIENTATION';

export interface OnboardingTask {
  id: number;
  employee_id: number;
  employee_name?: string;
  department_name?: string;
  designation?: string;
  task_title: string;
  category: OnboardingCategory;
  due_date: string;
  assigned_to: string;
  completed: number;
  completed_at: string;
}

