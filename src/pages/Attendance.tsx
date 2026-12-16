import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, CalendarOff, XCircle, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { AttendanceRecord, AttendanceStatus, Employee } from '../types/ems.ts';

function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  if (status === 'PRESENT') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Present</span>
      </span>
    );
  }
  if (status === 'HALF_DAY') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock className="w-3.5 h-3.5" />
        <span>Half Day</span>
      </span>
    );
  }
  if (status === 'LEAVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
        <CalendarOff className="w-3.5 h-3.5" />
        <span>Leave</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
      <XCircle className="w-3.5 h-3.5" />
      <span>Absent</span>
    </span>
  );
}

export function Attendance() {
  const { user, isAdmin, showToast } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const [dateFilter, setDateFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState<number>(0);
  const [attendancePct, setAttendancePct] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employee_id: '',
    attendance_date: new Date().toISOString().split('T')[0],
    check_in: '09:00',
    check_out: '18:00',
    status: 'PRESENT' as AttendanceStatus,
  });

  useEffect(() => {
    if (isAdmin) {
      employeeService
        .getEmployees({ page: 1, size: 50 })
        .then((res) => {
          setEmployees(res.items);
          if (res.items.length > 0) {
            setForm((prev) => ({ ...prev, employee_id: String(res.items[0].id) }));
          }
        })
        .catch(() => {});
    } else if (user?.employee_id) {
      setForm((prev) => ({ ...prev, employee_id: String(user.employee_id) }));
    }
  }, [isAdmin, user]);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const list = await employeeService.getAttendance({
        date: dateFilter || undefined,
        employeeId: employeeFilter || undefined,
      });
      setRecords(list);

      const targetEmpId = isAdmin ? employeeFilter : user?.employee_id || 0;
      if (targetEmpId > 0) {
        const empStats = await employeeService.getEmployeeAttendance(targetEmpId);
        setAttendancePct(empStats.summary.attendancePercentage);
      } else if (list.length > 0) {
        const present = list.filter((r) => r.status === 'PRESENT').length;
        const half = list.filter((r) => r.status === 'HALF_DAY').length;
        setAttendancePct(Math.round(((present + half * 0.5) / list.length) * 1000) / 10);
      } else {
        setAttendancePct(null);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load attendance records.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, employeeFilter, isAdmin, user, showToast]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = isAdmin ? Number(form.employee_id) : user?.employee_id || 0;
    if (!targetId) {
      showToast('Please select an employee.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await employeeService.markAttendance({
        employee_id: targetId,
        attendance_date: form.attendance_date,
        check_in: form.status === 'ABSENT' || form.status === 'LEAVE' ? '' : form.check_in,
        check_out: form.status === 'ABSENT' || form.status === 'LEAVE' ? '' : form.check_out,
        status: form.status,
      });
      showToast('Attendance log saved.', 'success');
      setModalOpen(false);
      loadAttendance();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save attendance.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      title="Attendance Tracking"
      section={isAdmin ? 'Workforce' : 'My Portal'}
      actionLabel={isAdmin || user?.employee_id ? 'Mark Attendance' : undefined}
      onActionClick={() => setModalOpen(true)}
    >
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              id="att-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            {isAdmin && (
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(Number(e.target.value))}
                aria-label="Filter by employee"
                className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value={0}>All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.first_name} {emp.last_name}
                  </option>
                ))}
              </select>
            )}

            {(dateFilter || employeeFilter > 0) && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setEmployeeFilter(0);
                }}
                className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Clear Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-6 text-sm border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Attendance Rate</span>
              <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                {attendancePct !== null ? `${attendancePct}%` : '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Logged Entries</span>
              <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">{records.length}</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                  <th className="py-3 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3 px-4 whitespace-nowrap">Check In</th>
                  <th className="py-3 px-4 whitespace-nowrap">Check Out</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Loading attendance records...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No attendance records found for the selected criteria.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.attendance_date}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.employee_name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.department_name}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.check_in || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.check_out || '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <AttendanceStatusBadge status={rec.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Record Attendance</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md" aria-label="Close modal">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMarkAttendance} className="mt-5 space-y-4">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
                  <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white">
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.first_name} {emp.last_name} ({emp.department_name})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Date *</label>
                  <input type="date" required value={form.attendance_date} onChange={(e) => setForm({ ...form, attendance_date: e.target.value })} className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Status *</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceStatus })} className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white">
                    <option value="PRESENT">Present</option>
                    <option value="HALF_DAY">Half Day</option>
                    <option value="LEAVE">Leave</option>
                    <option value="ABSENT">Absent</option>
                  </select>
                </div>
              </div>

              {(form.status === 'PRESENT' || form.status === 'HALF_DAY') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Check In</label>
                    <input type="time" value={form.check_in} onChange={(e) => setForm({ ...form, check_in: e.target.value })} className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Check Out</label>
                    <input type="time" value={form.check_out} onChange={(e) => setForm({ ...form, check_out: e.target.value })} className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60">
                  {submitting ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
