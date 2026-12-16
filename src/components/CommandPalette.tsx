import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Users, Building2, Compass, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { employeeService } from '../services/employeeService.ts';
import type { Department, Employee } from '../types/ems.ts';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    Promise.all([
      employeeService.getEmployees({ page: 1, size: 50 }),
      employeeService.getDepartments(),
    ])
      .then(([empRes, deptRes]) => {
        setEmployees(empRes.items);
        setDepartments(deptRes);
      })
      .catch(() => {});
  }, [open, isAdmin]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const navItems = isAdmin
    ? [
        { label: 'Executive Dashboard', path: '/dashboard' },
        { label: 'Employee Directory', path: '/employees' },
        { label: 'Add New Employee', path: '/employees/new' },
        { label: 'Departments', path: '/departments' },
        { label: 'Organization Chart', path: '/org-chart' },
        { label: 'Attendance Tracking', path: '/attendance' },
        { label: 'Leave Requests & Approvals', path: '/leaves' },
        { label: 'Performance Reviews', path: '/reviews' },
        { label: 'Payroll & Payslips', path: '/salaries' },
        { label: 'Salary Transactions & Bank Accounts', path: '/accounts' },
        { label: 'Employee Onboarding & Compliance', path: '/onboarding' },
      ]
    : [
        { label: 'My Profile & Portal', path: '/profile' },
        { label: 'My Attendance', path: '/attendance' },
        { label: 'Leave Requests', path: '/leaves' },
        { label: 'Performance Reviews', path: '/reviews' },
        { label: 'My Payouts & Bank Account', path: '/accounts' },
        { label: 'My Onboarding Checklist', path: '/onboarding' },
      ];

  const matchedNav = navItems.filter((item) => !q || item.label.toLowerCase().includes(q));
  const matchedEmployees = isAdmin
    ? employees
        .filter(
          (e) =>
            !q ||
            `${e.first_name} ${e.last_name}`.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q)
        )
        .slice(0, 5)
    : [];
  const matchedDepts = isAdmin
    ? departments.filter((d) => !q || d.department_name.toLowerCase().includes(q)).slice(0, 3)
    : [];

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, employee, or department..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {matchedNav.length > 0 && (
            <div>
              <p className="px-3 py-1 text-xs font-semibold text-slate-400">Navigation</p>
              {matchedNav.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => goTo(item.path)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Compass className="w-4 h-4 text-slate-400" />
                    <span>{item.label}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {matchedEmployees.length > 0 && (
            <div>
              <p className="px-3 py-1 text-xs font-semibold text-slate-400">Employees</p>
              {matchedEmployees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => goTo(`/employees/${emp.id}/edit`)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="truncate font-medium">
                      {emp.first_name} {emp.last_name}
                    </span>
                    <span className="text-xs text-slate-400 truncate">· {emp.designation}</span>
                  </span>
                  <span className="font-mono-tabular text-xs text-slate-400 shrink-0">
                    EMP-{String(emp.id).padStart(4, '0')}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedDepts.length > 0 && (
            <div>
              <p className="px-3 py-1 text-xs font-semibold text-slate-400">Departments</p>
              {matchedDepts.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => goTo('/org-chart')}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span>{dept.department_name}</span>
                  </span>
                  <span className="text-xs text-slate-400">{dept.employee_count} members</span>
                </button>
              ))}
            </div>
          )}

          {matchedNav.length === 0 && matchedEmployees.length === 0 && matchedDepts.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching records or modules found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
