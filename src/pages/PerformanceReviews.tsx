import React, { useCallback, useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Employee, PerformanceReview } from '../types/ems.ts';

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-4 h-4 ${
            n <= rating
              ? 'text-amber-500 fill-amber-400'
              : 'text-slate-200 dark:text-slate-700'
          }`}
        />
      ))}
    </div>
  );
}

export function PerformanceReviews() {
  const { isAdmin, showToast } = useAuth();
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employee_id: '',
    review_period: 'Q4 2026',
    rating: '5',
    goals_completed: '4',
    goals_total: '5',
    strengths: '',
    feedback: '',
    review_date: new Date().toISOString().split('T')[0],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const reviewRows = await employeeService.getPerformanceReviews();
      setReviews(reviewRows);
      if (isAdmin) {
        const empRes = await employeeService.getEmployees({ page: 1, size: 50 });
        setEmployees(empRes.items);
        if (empRes.items.length > 0 && !form.employee_id) {
          setForm((prev) => ({ ...prev, employee_id: String(empRes.items[0].id) }));
        }
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load performance reviews.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, form.employee_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await employeeService.createPerformanceReview({
        employee_id: Number(form.employee_id),
        review_period: form.review_period.trim(),
        rating: Number(form.rating),
        goals_completed: Number(form.goals_completed),
        goals_total: Number(form.goals_total),
        strengths: form.strengths.trim(),
        feedback: form.feedback.trim(),
        review_date: form.review_date,
      });
      showToast('Performance review published.', 'success');
      setModalOpen(false);
      setForm((prev) => ({ ...prev, strengths: '', feedback: '' }));
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save appraisal.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  const avgGoalCompletion =
    reviews.length > 0
      ? Math.round(
          (reviews.reduce((sum, r) => sum + r.goals_completed / Math.max(1, r.goals_total), 0) /
            reviews.length) *
            100
        )
      : 0;

  return (
    <Layout
      title="Performance Reviews"
      section={isAdmin ? 'Talent & Growth' : 'My Portal'}
      actionLabel={isAdmin ? 'New Appraisal' : undefined}
      onActionClick={isAdmin ? () => setModalOpen(true) : undefined}
    >
      <div className="space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Rating</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {avgRating} <span className="text-sm font-normal text-slate-400">/ 5.0</span>
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Goal Attainment</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {reviews.length > 0 ? `${avgGoalCompletion}%` : '—'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Published Appraisals</p>
            <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {reviews.length}
            </p>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl h-48 animate-pulse"
              />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              No performance reviews published yet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Quarterly goal evaluations and manager feedback will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {reviews.map((rev) => {
              const goalPct = Math.min(
                100,
                Math.round((rev.goals_completed / Math.max(1, rev.goals_total)) * 100)
              );
              return (
                <article
                  key={rev.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {rev.employee_name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {rev.designation} · {rev.department_name} · {rev.review_period}
                      </p>
                    </div>
                    <RatingStars rating={rev.rating} />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500 dark:text-slate-400">Quarterly Objectives</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {rev.goals_completed} / {rev.goals_total} ({goalPct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                  </div>

                  {rev.strengths && (
                    <div className="text-sm">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Key Strengths</p>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-200">{rev.strengths}</p>
                    </div>
                  )}

                  {rev.feedback && (
                    <div className="text-sm">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Manager Feedback</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300 leading-relaxed">{rev.feedback}</p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                    <span>Reviewer: {rev.reviewer_name}</span>
                    <span className="font-mono-tabular">{rev.review_date}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Publish Performance Appraisal</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReview} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
                  <select
                    required
                    value={form.employee_id}
                    onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.first_name} {emp.last_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Review Cycle *</label>
                  <input
                    type="text"
                    required
                    value={form.review_period}
                    onChange={(e) => setForm({ ...form, review_period: e.target.value })}
                    placeholder="Q4 2026"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Rating (1–5)</label>
                  <select
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="5">5 - Exceptional</option>
                    <option value="4">4 - Exceeds</option>
                    <option value="3">3 - Meets</option>
                    <option value="2">2 - Developing</option>
                    <option value="1">1 - Needs Focus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Goals Met</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.goals_completed}
                    onChange={(e) => setForm({ ...form, goals_completed: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Total Goals</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.goals_total}
                    onChange={(e) => setForm({ ...form, goals_total: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Key Strengths</label>
                <input
                  type="text"
                  value={form.strengths}
                  onChange={(e) => setForm({ ...form, strengths: e.target.value })}
                  placeholder="Technical leadership, cross-team collaboration..."
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Evaluation Summary *</label>
                <textarea
                  rows={3}
                  required
                  value={form.feedback}
                  onChange={(e) => setForm({ ...form, feedback: e.target.value })}
                  placeholder="Overall appraisal notes and next-quarter priorities..."
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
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
                  {submitting ? 'Publishing...' : 'Publish Appraisal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
