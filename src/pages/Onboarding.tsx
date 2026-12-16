import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Laptop,
  Receipt,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Employee, OnboardingCategory, OnboardingTask } from '../types/ems.ts';

const CATEGORY_META: Record<
  OnboardingCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  IT_SETUP: { label: 'IT Setup', icon: Laptop },
  HR_COMPLIANCE: { label: 'HR Compliance', icon: ShieldCheck },
  PAYROLL_TAX: { label: 'Payroll & Tax', icon: Receipt },
  TEAM_ORIENTATION: { label: 'Orientation', icon: Users },
};

export function Onboarding() {
  const { isAdmin, showToast } = useAuth();
  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [employeeFilter, setEmployeeFilter] = useState<number>(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<{
    employee_id: string;
    task_title: string;
    category: OnboardingCategory;
    due_date: string;
    assigned_to: string;
  }>({
    employee_id: '',
    task_title: '',
    category: 'HR_COMPLIANCE',
    due_date: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
    assigned_to: 'Ananya Sharma',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRows, empRows] = await Promise.all([
        employeeService.getOnboardingTasks(),
        isAdmin ? employeeService.getEmployees({ page: 1, size: 100 }).then((r) => r.items) : Promise.resolve([]),
      ]);
      setTasks(taskRows);
      setEmployees(empRows);
      if (isAdmin && empRows.length > 0 && !form.employee_id) {
        setForm((prev) => ({ ...prev, employee_id: String(empRows[0].id) }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load onboarding checklist.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, form.employee_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (isAdmin && employeeFilter && t.employee_id !== employeeFilter) return false;
      return true;
    });
  }, [tasks, categoryFilter, employeeFilter, isAdmin]);

  const summary = useMemo(() => {
    const total = filteredTasks.length;
    const completed = filteredTasks.filter((t) => t.completed === 1).length;
    const open = total - completed;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, open, rate };
  }, [filteredTasks]);

  const handleToggleTask = async (task: OnboardingTask) => {
    try {
      const updated = await employeeService.toggleOnboardingTask(task.id);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(
        updated.completed === 1 ? 'Checklist task marked complete.' : 'Checklist task reopened.',
        'success'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update task.'), 'error');
    }
  };

  const handleDeleteTask = async (id: number) => {
    try {
      await employeeService.deleteOnboardingTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Onboarding task removed.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete onboarding task.'), 'error');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.task_title.trim()) return;
    setSubmitting(true);
    try {
      await employeeService.createOnboardingTask({
        employee_id: Number(form.employee_id),
        task_title: form.task_title.trim(),
        category: form.category,
        due_date: form.due_date,
        assigned_to: form.assigned_to.trim() || 'HR Operations',
      });
      showToast('Onboarding task assigned.', 'success');
      setModalOpen(false);
      setForm((prev) => ({ ...prev, task_title: '' }));
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create onboarding task.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      title={isAdmin ? 'Onboarding & Compliance' : 'My Onboarding Checklist'}
      section="People Operations"
      actionLabel={isAdmin ? 'Assign Task' : undefined}
      onActionClick={isAdmin ? () => setModalOpen(true) : undefined}
    >
      <div className="space-y-6">
        {/* Progress & Summary Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion Progress</p>
              <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                {loading ? '—' : `${summary.rate}%`}
              </span>
            </div>
            <div className="mt-3 h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${summary.rate}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {summary.completed} of {summary.total} compliance items completed
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Items</p>
            <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
              {loading ? '—' : summary.completed}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Verified & signed off</p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Action Items</p>
            <p className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-400 font-mono-tabular">
              {loading ? '—' : summary.open}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Pending completion</p>
          </div>
        </section>

        {/* Filter Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: '', label: 'All Categories' },
              { value: 'IT_SETUP', label: 'IT Setup' },
              { value: 'HR_COMPLIANCE', label: 'HR Compliance' },
              { value: 'PAYROLL_TAX', label: 'Payroll & Tax' },
              { value: 'TEAM_ORIENTATION', label: 'Orientation' },
            ].map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => setCategoryFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  categoryFilter === tab.value
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isAdmin && (
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(Number(e.target.value))}
              aria-label="Filter checklist by employee"
              className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value={0}>All Employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.first_name} {e.last_name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Checklist Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-12">Done</th>
                  <th className="py-3 px-4">Task</th>
                  {isAdmin && <th className="py-3 px-4 whitespace-nowrap">Employee</th>}
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Owner</th>
                  <th className="py-3 px-4 whitespace-nowrap">Due Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  {isAdmin && <th className="py-3 px-4 text-right whitespace-nowrap">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Loading onboarding tasks...
                    </td>
                  </tr>
                ) : filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No onboarding tasks found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((task) => {
                    const meta = CATEGORY_META[task.category];
                    const CatIcon = meta.icon;
                    const isDone = task.completed === 1;
                    return (
                      <tr key={task.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task)}
                            className={`p-1 rounded transition-colors ${
                              isDone
                                ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                                : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                            aria-label={isDone ? `Mark "${task.task_title}" pending` : `Mark "${task.task_title}" complete`}
                          >
                            {isDone ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <p
                            className={`font-medium ${
                              isDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.task_title}
                          </p>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-800 dark:text-slate-200">{task.employee_name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{task.department_name}</p>
                          </td>
                        )}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                            <CatIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span>{meta.label}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {task.assigned_to}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {task.due_date}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isDone ? (
                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                              Completed · {task.completed_at}
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                              Pending
                            </span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                              aria-label={`Delete ${task.task_title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Assign Onboarding Task Modal (Admin) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Assign Onboarding Task</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Employee *
                </label>
                <select
                  required
                  value={form.employee_id}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name} ({emp.department_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.task_title}
                  onChange={(e) => setForm({ ...form, task_title: e.target.value })}
                  placeholder="e.g., Complete Annual Security Compliance Training"
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as OnboardingCategory })}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="IT_SETUP">IT Setup</option>
                    <option value="HR_COMPLIANCE">HR Compliance</option>
                    <option value="PAYROLL_TAX">Payroll & Tax</option>
                    <option value="TEAM_ORIENTATION">Team Orientation</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Assigned Owner *
                </label>
                <input
                  type="text"
                  required
                  value={form.assigned_to}
                  onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                  placeholder="e.g., IT Security Team"
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Assigning...' : 'Assign Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
