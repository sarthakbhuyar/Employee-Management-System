import { api } from './api.ts';
import type {
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  BankAccountType,
  BankVerificationStatus,
  DashboardStatistics,
  Department,
  DepartmentDistributionItem,
  Employee,
  EmployeeAttendanceResponse,
  EmployeeBankAccount,
  EmployeeStatusItem,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  OnboardingCategory,
  OnboardingTask,
  OrgChartDepartment,
  PaginatedEmployees,
  PayoutPaymentMethod,
  PerformanceReview,
  SalaryRecord,
  SalaryTransaction,
  SalaryTransactionStatus,
  SalaryTransactionType,
} from '../types/ems.ts';

export interface EmployeeQueryParams {
  page?: number;
  size?: number;
  keyword?: string;
  departmentId?: number;
  designation?: string;
  status?: string;
}

export interface EmployeePayload {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  gender: string;
  date_of_birth: string;
  address: string;
  department_id: number;
  designation: string;
  joining_date: string;
  salary: number;
  salary_visible: boolean;
  status: string;
  profile_image?: string;
  account_password?: string;
}

export const employeeService = {
  async getEmployees(params: EmployeeQueryParams): Promise<PaginatedEmployees> {
    const { data } = await api.get<PaginatedEmployees>('/employees', { params });
    return data;
  },

  async getEmployeeById(id: number): Promise<Employee> {
    const { data } = await api.get<Employee>(`/employees/${id}`);
    return data;
  },

  async createEmployee(payload: EmployeePayload): Promise<Employee> {
    const { data } = await api.post<Employee>('/employees', payload);
    return data;
  },

  async updateEmployee(id: number, payload: EmployeePayload): Promise<Employee> {
    const { data } = await api.put<Employee>(`/employees/${id}`, payload);
    return data;
  },

  async setEmployeeAccountPassword(id: number, password: string): Promise<void> {
    await api.post(`/employees/${id}/account`, { password });
  },

  async deleteEmployee(id: number): Promise<void> {
    await api.delete(`/employees/${id}`);
  },

  async getDesignations(): Promise<string[]> {
    const { data } = await api.get<string[]>('/employees/meta/designations');
    return data;
  },

  async getDepartments(): Promise<Department[]> {
    const { data } = await api.get<Department[]>('/departments');
    return data;
  },

  async createDepartment(payload: {
    department_name: string;
    description: string;
    department_head: string;
  }): Promise<Department> {
    const { data } = await api.post<Department>('/departments', payload);
    return data;
  },

  async updateDepartment(
    id: number,
    payload: { department_name: string; description: string; department_head: string }
  ): Promise<Department> {
    const { data } = await api.put<Department>(`/departments/${id}`, payload);
    return data;
  },

  async deleteDepartment(id: number): Promise<void> {
    await api.delete(`/departments/${id}`);
  },

  async getAttendance(params?: { date?: string; employeeId?: number }): Promise<AttendanceRecord[]> {
    const { data } = await api.get<AttendanceRecord[]>('/attendance', { params });
    return data;
  },

  async getEmployeeAttendance(employeeId: number): Promise<EmployeeAttendanceResponse> {
    const { data } = await api.get<EmployeeAttendanceResponse>(`/attendance/employee/${employeeId}`);
    return data;
  },

  async markAttendance(payload: {
    employee_id: number;
    attendance_date: string;
    check_in: string;
    check_out: string;
    status: AttendanceStatus;
  }): Promise<AttendanceRecord> {
    const { data } = await api.post<AttendanceRecord>('/attendance', payload);
    return data;
  },

  async getSalaries(): Promise<SalaryRecord[]> {
    const { data } = await api.get<SalaryRecord[]>('/salaries');
    return data;
  },

  async getEmployeeSalaries(employeeId: number): Promise<SalaryRecord[]> {
    const { data } = await api.get<SalaryRecord[]>(`/salaries/employee/${employeeId}`);
    return data;
  },

  async createSalary(payload: {
    employee_id: number;
    basic_salary: number;
    allowances: number;
    deductions: number;
    payment_date: string;
  }): Promise<SalaryRecord> {
    const { data } = await api.post<SalaryRecord>('/salaries', payload);
    return data;
  },

  async getDashboardStatistics(): Promise<DashboardStatistics> {
    const { data } = await api.get<DashboardStatistics>('/dashboard/statistics');
    return data;
  },

  async getDepartmentDistribution(): Promise<DepartmentDistributionItem[]> {
    const { data } = await api.get<DepartmentDistributionItem[]>('/dashboard/department-distribution');
    return data;
  },

  async getEmployeeStatusDistribution(): Promise<EmployeeStatusItem[]> {
    const { data } = await api.get<EmployeeStatusItem[]>('/dashboard/employee-status');
    return data;
  },

  // Leaves
  async getLeaveRequests(status?: string): Promise<LeaveRequest[]> {
    const { data } = await api.get<LeaveRequest[]>('/leaves', { params: status ? { status } : undefined });
    return data;
  },

  async submitLeaveRequest(payload: {
    employee_id?: number;
    leave_type: LeaveType;
    start_date: string;
    end_date: string;
    reason: string;
  }): Promise<LeaveRequest> {
    const { data } = await api.post<LeaveRequest>('/leaves', payload);
    return data;
  },

  async decideLeaveRequest(id: number, status: Extract<LeaveStatus, 'APPROVED' | 'REJECTED'>, review_note: string): Promise<LeaveRequest> {
    const { data } = await api.put<LeaveRequest>(`/leaves/${id}/decision`, { status, review_note });
    return data;
  },

  // Performance Reviews
  async getPerformanceReviews(): Promise<PerformanceReview[]> {
    const { data } = await api.get<PerformanceReview[]>('/reviews');
    return data;
  },

  async createPerformanceReview(payload: {
    employee_id: number;
    review_period: string;
    rating: number;
    goals_completed: number;
    goals_total: number;
    strengths: string;
    feedback: string;
    review_date: string;
  }): Promise<PerformanceReview> {
    const { data } = await api.post<PerformanceReview>('/reviews', payload);
    return data;
  },

  // Announcements & Org Chart & Audit Logs
  async getAnnouncements(): Promise<Announcement[]> {
    const { data } = await api.get<Announcement[]>('/announcements');
    return data;
  },

  async createAnnouncement(payload: {
    title: string;
    category: string;
    content: string;
    pinned: boolean;
  }): Promise<Announcement> {
    const { data } = await api.post<Announcement>('/announcements', payload);
    return data;
  },

  async deleteAnnouncement(id: number): Promise<void> {
    await api.delete(`/announcements/${id}`);
  },

  async getOrgChart(): Promise<OrgChartDepartment[]> {
    const { data } = await api.get<OrgChartDepartment[]>('/org-chart');
    return data;
  },

  async getAuditLogs(): Promise<AuditLog[]> {
    const { data } = await api.get<AuditLog[]>('/audit-logs');
    return data;
  },

  // Bank Accounts & Salary Transactions
  async getBankAccounts(): Promise<EmployeeBankAccount[]> {
    const { data } = await api.get<EmployeeBankAccount[]>('/bank-accounts');
    return data;
  },

  async saveBankAccount(
    employeeId: number,
    payload: {
      account_holder_name: string;
      bank_name: string;
      account_type: BankAccountType;
      account_number: string;
      routing_code: string;
      payment_method: PayoutPaymentMethod;
      tax_id?: string;
      verification_status?: BankVerificationStatus;
    }
  ): Promise<EmployeeBankAccount> {
    const { data } = await api.put<EmployeeBankAccount>(`/bank-accounts/${employeeId}`, payload);
    return data;
  },

  async verifyBankAccount(id: number, verification_status: BankVerificationStatus): Promise<EmployeeBankAccount> {
    const { data } = await api.patch<EmployeeBankAccount>(`/bank-accounts/${id}/verify`, { verification_status });
    return data;
  },

  async getSalaryTransactions(params?: {
    status?: string;
    type?: string;
    keyword?: string;
  }): Promise<SalaryTransaction[]> {
    const { data } = await api.get<SalaryTransaction[]>('/salary-transactions', { params });
    return data;
  },

  async createSalaryTransaction(payload: {
    employee_id: number;
    transaction_type: SalaryTransactionType;
    amount: number;
    status: SalaryTransactionStatus;
    transaction_date: string;
    remarks: string;
  }): Promise<SalaryTransaction> {
    const { data } = await api.post<SalaryTransaction>('/salary-transactions', payload);
    return data;
  },

  async updateSalaryTransactionStatus(
    id: number,
    status: SalaryTransactionStatus
  ): Promise<SalaryTransaction> {
    const { data } = await api.patch<SalaryTransaction>(`/salary-transactions/${id}/status`, { status });
    return data;
  },

  // Employee Onboarding & Compliance Checklist
  async getOnboardingTasks(params?: { employeeId?: number; category?: string }): Promise<OnboardingTask[]> {
    const { data } = await api.get<OnboardingTask[]>('/onboarding', { params });
    return data;
  },

  async createOnboardingTask(payload: {
    employee_id: number;
    task_title: string;
    category: OnboardingCategory;
    due_date: string;
    assigned_to: string;
  }): Promise<OnboardingTask> {
    const { data } = await api.post<OnboardingTask>('/onboarding', payload);
    return data;
  },

  async toggleOnboardingTask(id: number): Promise<OnboardingTask> {
    const { data } = await api.patch<OnboardingTask>(`/onboarding/${id}/toggle`);
    return data;
  },

  async deleteOnboardingTask(id: number): Promise<void> {
    await api.delete(`/onboarding/${id}`);
  },
};
