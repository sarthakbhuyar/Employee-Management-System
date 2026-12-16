import { useCallback, useEffect, useState } from 'react';
import { Search, Download, RotateCcw, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { EmployeeTable } from '../components/EmployeeTable.tsx';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { EmployeeAvatar } from '../components/EmployeeAvatar.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Department, Employee } from '../types/ems.ts';

export function EmployeeList() {
  const { showToast } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [keyword, setKeyword] = useState('');
  const [departmentId, setDepartmentId] = useState<number>(0);
  const [designation, setDesignation] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [quickViewEmp, setQuickViewEmp] = useState<Employee | null>(null);

  useEffect(() => {
    Promise.all([employeeService.getDepartments(), employeeService.getDesignations()])
      .then(([depts, desigs]) => {
        setDepartments(depts);
        setDesignations(desigs);
      })
      .catch(() => {});
  }, []);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const data = await employeeService.getEmployees({
        page,
        size: 6,
        keyword: keyword.trim() || undefined,
        departmentId: departmentId || undefined,
        designation: designation || undefined,
        status: status || undefined,
      });
      setEmployees(data.items);
      setTotalPages(data.totalPages);
      setTotal(data.total);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to load employees.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, keyword, departmentId, designation, status, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEmployees();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadEmployees]);

  const handleResetFilters = () => {
    setKeyword('');
    setDepartmentId(0);
    setDesignation('');
    setStatus('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await employeeService.deleteEmployee(deleteTarget.id);
      showToast(`${deleteTarget.first_name} ${deleteTarget.last_name} removed from directory.`, 'success');
      setDeleteTarget(null);
      loadEmployees();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete employee.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Employee ID', 'First Name', 'Last Name', 'Email', 'Department', 'Designation', 'Status', 'Salary'];
    const rows = employees.map((e) => [
      `EMP-${String(e.id).padStart(4, '0')}`,
      e.first_name,
      e.last_name,
      e.email,
      e.department_name || '',
      e.designation,
      e.status,
      e.salary ?? '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'employees-export.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout
      title="Employee Directory"
      section="Workforce"
      actionLabel="Add Employee"
      actionTo="/employees/new"
    >
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, or employee ID..."
              aria-label="Search employees"
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Filter by department"
              className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value={0}>All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>

            <select
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by designation"
              className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">All Designations</option>
              {designations.map((desig) => (
                <option key={desig} value={desig}>
                  {desig}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by employment status"
              className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="INACTIVE">Inactive</option>
            </select>

            {(keyword || departmentId > 0 || designation || status) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={employees.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <EmployeeTable
          employees={employees}
          loading={loading}
          onDeleteRequest={(emp) => setDeleteTarget(emp)}
          onQuickView={(emp) => setQuickViewEmp(emp)}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-400 px-1">
          <p className="font-mono-tabular text-xs">
            Showing {employees.length} of {total} employee record{total === 1 ? '' : 's'}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <span className="font-mono-tabular text-xs px-2">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {quickViewEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <EmployeeAvatar
                  src={quickViewEmp.profile_image}
                  firstName={quickViewEmp.first_name}
                  lastName={quickViewEmp.last_name}
                  size="lg"
                />
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {quickViewEmp.first_name} {quickViewEmp.last_name}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {quickViewEmp.designation} · {quickViewEmp.department_name}
                  </p>
                  <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                    EMP-{String(quickViewEmp.id).padStart(4, '0')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewEmp(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Email</dt>
                <dd className="font-medium text-slate-900 dark:text-white break-all">{quickViewEmp.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="font-medium text-slate-900 dark:text-white font-mono-tabular">{quickViewEmp.phone}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Joining Date</dt>
                <dd className="font-medium text-slate-900 dark:text-white font-mono-tabular">{quickViewEmp.joining_date}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Date of Birth</dt>
                <dd className="font-medium text-slate-900 dark:text-white font-mono-tabular">{quickViewEmp.date_of_birth}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Gender</dt>
                <dd className="font-medium text-slate-900 dark:text-white">{quickViewEmp.gender}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Annual Salary</dt>
                <dd className="font-medium text-slate-900 dark:text-white font-mono-tabular">
                  {quickViewEmp.salary !== null ? `$${quickViewEmp.salary.toLocaleString()}` : 'Restricted'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Address</dt>
                <dd className="font-medium text-slate-900 dark:text-white">{quickViewEmp.address}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Employee Record"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove ${deleteTarget.first_name} ${deleteTarget.last_name} and their associated attendance, salary, and login records?`
            : ''
        }
        confirmLabel="Delete Employee"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </Layout>
  );
}
