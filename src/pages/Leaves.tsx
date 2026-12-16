import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Employee, LeaveRequest, LeaveStatus, LeaveType } from '../types/ems.ts';

function LeaveStatusText({ status }: { status: LeaveStatus }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
        <XCircle className="w-3.5 h-3.5" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
      <Clock className="w-3.5 h-3.5" />
      <span>Pending</span>
    </span>
  );
}

export function Leaves() {
  const { user, isAdmin, showToast } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [applyOpen, setApplyOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    employee_id: '',
    leave_type: 'ANNUAL' as LeaveType,
    start_date: todayStr,
    end_date: todayStr,
    reason: '',
  });

  const [decisionTarget, setDecisionTarget] = useState<{
    leave: LeaveRequest;
    action: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [deciding, setDeciding] = useState(false);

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

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const list = await employeeService.getLeaveRequests(statusFilter || undefined);
      setLeaves(list);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load leave requests.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.reason.trim()) {
      showToast('Please provide a reason for your leave request.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await employeeService.submitLeaveRequest({
        employee_id: isAdmin ? Number(form.employee_id) : undefined,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        reason: form.reason.trim(),
      });
      showToast('Leave request submitted for review.', 'success');
      setApplyOpen(false);
      setForm((prev) => ({ ...prev, reason: '' }));
      loadLeaves();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to submit leave request.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setDeciding(true);
    try {
      await employeeService.decideLeaveRequest(
        decisionTarget.leave.id,
        decisionTarget.action,
        reviewNote.trim()
      );
      showToast(
        `Leave request ${decisionTarget.action === 'APPROVED' ? 'approved' : 'rejected'}.`,
        'success'
      );
      setDecisionTarget(null);
      setReviewNote('');
      loadLeaves();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update leave decision.'), 'error');
    } finally {
      setDeciding(false);
    }
  };

  const pendingCount = leaves.filter((l) => l.status === 'PENDING').length;
  const approvedCount = leaves.filter((l) => l.status === 'APPROVED').length;
  const totalDaysApproved = leaves
    .filter((l) => l.status === 'APPROVED')
    .reduce((acc, l) => acc + l.days_count, 0);

  return (
    <Layout
      title="Leave Requests"
      section={isAdmin ? 'Workforce' : 'My Portal'}
      actionLabel={isAdmin || user?.employee_id ? 'Request Leave' : undefined}
      onActionClick={() => setApplyOpen(true)}
    >
      <div className="space-y-5">
        {/* Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Review</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {pendingCount}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Approved Requests</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {approvedCount}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Approved Leave Days</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {totalDaysApproved}
            </p>
          </div>
        </section>

        {/* Filter Segmented Control */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {[
              { label: 'All', value: '' },
              { label: 'Pending', value: 'PENDING' },
              { label: 'Approved', value: 'APPROVED' },
              { label: 'Rejected', value: 'REJECTED' },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.value
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Requests Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                  <th className="py-3 px-4 whitespace-nowrap">Type</th>
                  <th className="py-3 px-4 whitespace-nowrap">Dates</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Days</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  {isAdmin && <th className="py-3 px-4 whitespace-nowrap text-right">Decision</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Loading leave requests...
                    </td>
                  </tr>
                ) : leaves.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((leave) => (
                    <tr key={leave.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-900 dark:text-white">{leave.employee_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{leave.department_name}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {leave.leave_type}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {leave.start_date} → {leave.end_date}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {leave.days_count}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">
                        <p className="truncate">{leave.reason}</p>
                        {leave.review_note && (
                          <p className="text-xs text-slate-400 truncate mt-0.5">Note: {leave.review_note}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <LeaveStatusText status={leave.status} />
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          {leave.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setDecisionTarget({ leave, action: 'APPROVED' });
                                  setReviewNote('');
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDecisionTarget({ leave, action: 'REJECTED' });
                                  setReviewNote('');
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/60"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {leave.reviewed_by || 'Reviewed'}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Submit Leave Modal */}
      {applyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Submit Leave Request</h3>
              <button
                type="button"
                onClick={() => setApplyOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="mt-5 space-y-4">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
                  <select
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
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Leave Type *</label>
                <select
                  value={form.leave_type}
                  onChange={(e) => setForm({ ...form, leave_type: e.target.value as LeaveType })}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  <option value="ANNUAL">Annual Leave</option>
                  <option value="SICK">Sick Leave</option>
                  <option value="CASUAL">Casual Leave</option>
                  <option value="UNPAID">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">End Date *</label>
                  <input
                    type="date"
                    required
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Brief explanation for time off..."
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Decision Modal */}
      {decisionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {decisionTarget.action === 'APPROVED' ? 'Approve Leave Request' : 'Reject Leave Request'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {decisionTarget.leave.employee_name} · {decisionTarget.leave.days_count} day(s) ({decisionTarget.leave.start_date} to {decisionTarget.leave.end_date})
            </p>
            <form onSubmit={handleDecision} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Reviewer Note (Optional)
                </label>
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Add handoff note or reason..."
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDecisionTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deciding}
                  className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-60 ${
                    decisionTarget.action === 'APPROVED'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {deciding ? 'Saving...' : decisionTarget.action === 'APPROVED' ? 'Confirm Approval' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
