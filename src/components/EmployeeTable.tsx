import { Eye, Pencil, Trash2, CheckCircle2, PauseCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmployeeAvatar } from './EmployeeAvatar.tsx';
import type { Employee, EmploymentStatus } from '../types/ems.ts';

interface EmployeeTableProps {
  employees: Employee[];
  loading: boolean;
  onDeleteRequest: (employee: Employee) => void;
  onQuickView?: (employee: Employee) => void;
}

function formatCurrency(amount: number | null): string {
  if (amount === null || amount === undefined) return 'Restricted';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function StatusLabel({ status }: { status: EmploymentStatus }) {
  if (status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Active</span>
      </span>
    );
  }
  if (status === 'ON_LEAVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <PauseCircle className="w-3.5 h-3.5 shrink-0" />
        <span>On Leave</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      <span>Inactive</span>
    </span>
  );
}

export function EmployeeTable({
  employees,
  loading,
  onDeleteRequest,
  onQuickView,
}: EmployeeTableProps) {
  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-14 px-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="space-y-1.5">
                  <div className="w-32 h-3.5 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="w-44 h-2.5 bg-slate-100 dark:bg-slate-800/60 rounded" />
                </div>
              </div>
              <div className="w-24 h-3 bg-slate-100 dark:bg-slate-800/60 rounded hidden md:block" />
              <div className="w-20 h-3 bg-slate-100 dark:bg-slate-800/60 rounded hidden sm:block" />
              <div className="w-16 h-3 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
        <p className="text-base font-semibold text-slate-900 dark:text-white">No employees match your filters</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Try clearing your search keyword or adjusting department and status filters.
        </p>
        <Link
          to="/employees/new"
          className="mt-5 inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Add New Employee
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4 whitespace-nowrap">Employee ID</th>
              <th className="py-3 px-4 whitespace-nowrap">Employee</th>
              <th className="py-3 px-4 whitespace-nowrap">Department</th>
              <th className="py-3 px-4 whitespace-nowrap">Designation</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">Annual Salary</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  EMP-{String(emp.id).padStart(4, '0')}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <EmployeeAvatar
                      src={emp.profile_image}
                      firstName={emp.first_name}
                      lastName={emp.last_name}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">
                        {emp.first_name} {emp.last_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{emp.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {emp.department_name || 'Unassigned'}
                </td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{emp.designation}</td>
                <td className="py-3 px-4 font-mono-tabular text-right font-medium text-slate-900 dark:text-white whitespace-nowrap">
                  {formatCurrency(emp.salary)}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <StatusLabel status={emp.status} />
                </td>
                <td className="py-3 px-4 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-1">
                    {onQuickView && (
                      <button
                        type="button"
                        onClick={() => onQuickView(emp)}
                        className="p-2 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg transition-colors"
                        title="View Profile"
                        aria-label={`View ${emp.first_name} ${emp.last_name}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    <Link
                      to={`/employees/${emp.id}/edit`}
                      className="p-2 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition-colors"
                      title="Edit Employee"
                      aria-label={`Edit ${emp.first_name} ${emp.last_name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest(emp)}
                      className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                      title="Delete Employee"
                      aria-label={`Delete ${emp.first_name} ${emp.last_name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
