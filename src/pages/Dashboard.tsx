import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Megaphone, Trash2, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { EmployeeAvatar } from '../components/EmployeeAvatar.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  Announcement,
  DashboardStatistics,
  DepartmentDistributionItem,
  EmployeeStatusItem,
} from '../types/ems.ts';

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: '#16a34a',
  ON_LEAVE: '#d97706',
  INACTIVE: '#dc2626',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  ON_LEAVE: 'On Leave',
  INACTIVE: 'Inactive',
};

export function Dashboard() {
  const { user, showToast } = useAuth();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [deptDist, setDeptDist] = useState<DepartmentDistributionItem[]>([]);
  const [statusDist, setStatusDist] = useState<EmployeeStatusItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    category: 'HR Policy',
    content: '',
    pinned: false,
  });
  const [postingNotice, setPostingNotice] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [s, d, st, ann] = await Promise.all([
        employeeService.getDashboardStatistics(),
        employeeService.getDepartmentDistribution(),
        employeeService.getEmployeeStatusDistribution(),
        employeeService.getAnnouncements(),
      ]);
      setStats(s);
      setDeptDist(d);
      setStatusDist(st);
      setAnnouncements(ann);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load dashboard metrics.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickLeaveDecision = async (leaveId: number, action: 'APPROVED' | 'REJECTED') => {
    try {
      await employeeService.decideLeaveRequest(
        leaveId,
        action,
        action === 'APPROVED' ? 'Approved from executive dashboard.' : 'Declined from dashboard.'
      );
      showToast(`Leave request ${action.toLowerCase()}.`, 'success');
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to process leave decision.'), 'error');
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.content.trim()) return;
    setPostingNotice(true);
    try {
      await employeeService.createAnnouncement(noticeForm);
      showToast('Announcement published to workforce.', 'success');
      setNoticeModalOpen(false);
      setNoticeForm({ title: '', category: 'HR Policy', content: '', pinned: false });
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to publish announcement.'), 'error');
    } finally {
      setPostingNotice(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      await employeeService.deleteAnnouncement(id);
      showToast('Announcement removed.', 'success');
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to remove announcement.'), 'error');
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val || 0);

  return (
    <Layout
      title="Executive Overview"
      section="Admin Console"
      actionLabel="Add Employee"
      actionTo="/employees/new"
    >
      <div className="space-y-6">
        {/* Welcome Banner */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Workforce Command Center
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Welcome back, {user?.username}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Monitor headcount, review pending leave approvals, and track department payroll distribution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/leaves"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Review Leaves ({stats?.pendingLeaves ?? 0})
            </Link>
            <Link
              to="/accounts"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Salary Transactions
            </Link>
            <Link
              to="/onboarding"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Onboarding
            </Link>
            <Link
              to="/org-chart"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Org Chart
            </Link>
            <button
              type="button"
              onClick={() => setNoticeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Post Notice</span>
            </button>
          </div>
        </section>

        {/* 6-Column KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { label: 'Total Employees', value: stats?.totalEmployees ?? 0, note: 'Directory roster' },
            { label: 'Active Roster', value: stats?.activeEmployees ?? 0, note: 'Currently active' },
            { label: 'Pending Leaves', value: stats?.pendingLeaves ?? 0, note: 'Awaiting decision' },
            { label: 'Departments', value: stats?.totalDepartments ?? 0, note: 'Operational units' },
            {
              label: 'Average Salary',
              value: stats ? formatCurrency(stats.averageSalary) : '$0',
              note: 'Annual base avg',
            },
            {
              label: 'Avg Appraisal',
              value: stats?.averageRating ? `${stats.averageRating} / 5` : '—',
              note: 'Q4 review score',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                {loading ? '—' : kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{kpi.note}</p>
            </div>
          ))}
        </section>

        {/* Primary Analytics Row */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Attendance Pulse</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily present vs leave/absent count
                </p>
              </div>
              <Link
                to="/attendance"
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Attendance Log
              </Link>
            </div>
            <div className="h-64 w-full">
              {loading ? (
                <div className="h-full bg-slate-50 dark:bg-slate-800 rounded-lg animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats?.attendanceTrend || []} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.3} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="present"
                      name="Present"
                      stroke="#2563eb"
                      fill="#3b82f6"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="absentOrLeave"
                      name="Leave / Absent"
                      stroke="#d97706"
                      fill="#f59e0b"
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Department Headcount</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Distribution by unit</p>
              </div>
              <Link
                to="/departments"
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Manage
              </Link>
            </div>

            <div className="h-64 w-full">
              {loading ? (
                <div className="h-full bg-slate-50 dark:bg-slate-800 rounded-lg animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptDist} margin={{ top: 10, right: 10, left: -18, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.3} vertical={false} />
                    <XAxis dataKey="departmentName" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" name="Employees" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Roster Status</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Active vs leave split</p>
            </div>

            <div className="h-44 w-full mt-2">
              {loading ? (
                <div className="h-full bg-slate-50 dark:bg-slate-800 rounded-lg animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDist}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {statusDist.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#64748b'} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [value, STATUS_LABELS[String(name)] || String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {statusDist.map((item) => (
                <div key={item.status} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[item.status] || '#64748b' }}
                    />
                    <span>{STATUS_LABELS[item.status] || item.status}</span>
                  </div>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Actionable Workflows Row: Pending Leave Approvals + HR Announcements */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Pending Leave Approvals
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quick-approve or decline incoming requests
                </p>
              </div>
              <Link to="/leaves" className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
                View All
              </Link>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(stats?.pendingLeaveRequests || []).map((req) => (
                <div key={req.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {req.employee_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {req.leave_type} · {req.days_count} day(s) · {req.start_date} → {req.end_date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickLeaveDecision(req.id, 'APPROVED')}
                      className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickLeaveDecision(req.id, 'REJECTED')}
                      className="px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
              {!loading && (!stats?.pendingLeaveRequests || stats.pendingLeaveRequests.length === 0) && (
                <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                  All leave requests have been reviewed.
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  HR Announcements
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Company-wide policy notices visible to all staff
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoticeModalOpen(true)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                New Notice
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {announcements.slice(0, 4).map((ann) => (
                <div key={ann.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {ann.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {ann.content}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {ann.category} · {ann.author_name} · {ann.published_at}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(ann.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded shrink-0"
                    aria-label={`Remove ${ann.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {!loading && announcements.length === 0 && (
                <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                  No announcements posted yet.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Bottom Activity Row: Recent Hires & Audit Trail */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recently Added Employees</h2>
              <Link to="/employees" className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
                View Directory
              </Link>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(stats?.recentEmployees || []).map((emp) => (
                <div key={emp.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <EmployeeAvatar
                      src={emp.profile_image}
                      firstName={emp.first_name}
                      lastName={emp.last_name}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {emp.first_name} {emp.last_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {emp.designation} · {emp.department_name}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {emp.joining_date}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">HR Activity Audit Trail</h2>
              <span className="text-xs text-slate-400">Latest actions</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(stats?.recentAuditLogs || []).map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 dark:text-slate-200">{log.summary}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {log.actor_name} · {log.target_type}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                    {log.created_at.split(' ')[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Publish Announcement Modal */}
      {noticeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Publish HR Notice</h3>
              <button
                type="button"
                onClick={() => setNoticeModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePostAnnouncement} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Title *</label>
                <input
                  type="text"
                  required
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                  placeholder="e.g., Q1 Benefits Enrollment Deadline"
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Category</label>
                <select
                  value={noticeForm.category}
                  onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  <option value="HR Policy">HR Policy</option>
                  <option value="Payroll">Payroll</option>
                  <option value="Holiday">Holiday</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Message *</label>
                <textarea
                  rows={3}
                  required
                  value={noticeForm.content}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
                  placeholder="Details visible to all employees..."
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setNoticeModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={postingNotice}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {postingNotice ? 'Publishing...' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
