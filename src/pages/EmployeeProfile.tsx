import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { EmployeeAvatar } from '../components/EmployeeAvatar.tsx';
import { PayslipModal } from '../components/PayslipModal.tsx';
import { authService } from '../services/authService.ts';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  Announcement,
  Employee,
  EmployeeAttendanceResponse,
  PerformanceReview,
  SalaryRecord,
} from '../types/ems.ts';

export function EmployeeProfile() {
  const { user, showToast } = useAuth();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [attendance, setAttendance] = useState<EmployeeAttendanceResponse | null>(null);
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [salaryRestricted, setSalaryRestricted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activePayslip, setActivePayslip] = useState<SalaryRecord | null>(null);

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [profileRes, annRes] = await Promise.all([
          authService.getProfile(),
          employeeService.getAnnouncements(),
        ]);
        if (!active) return;
        setEmployee(profileRes.employee);
        setAnnouncements(annRes);

        if (profileRes.employee) {
          setPhone(profileRes.employee.phone);
          setAddress(profileRes.employee.address);

          const [attRes, revRes] = await Promise.all([
            employeeService.getEmployeeAttendance(profileRes.employee.id),
            employeeService.getPerformanceReviews(),
          ]);
          if (active) {
            setAttendance(attRes);
            setReviews(revRes);
          }

          if (profileRes.employee.salary !== null) {
            try {
              const salRes = await employeeService.getEmployeeSalaries(profileRes.employee.id);
              if (active) setSalaries(salRes);
            } catch {
              if (active) setSalaryRestricted(true);
            }
          } else {
            setSalaryRestricted(true);
          }
        }
      } catch (err) {
        if (active) showToast(extractErrorMessage(err, 'Failed to load profile.'), 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast]);

  const handleUpdateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !address.trim()) {
      showToast('Phone and address cannot be empty.', 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await authService.updateProfile({ phone: phone.trim(), address: address.trim() });
      setEmployee(updated);
      showToast('Contact information updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update contact details.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout
      title="My Profile"
      section="Employee Portal"
      actionLabel={employee ? 'Request Leave' : undefined}
      actionTo={employee ? '/leaves' : undefined}
    >
      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 animate-pulse h-64" />
      ) : !employee ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-2xl">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{user?.username}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Signed in as {user?.email} ({user?.role}). This administrator account is not linked to an employee directory profile.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Profile Summary Header */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <EmployeeAvatar
                src={employee.profile_image}
                firstName={employee.first_name}
                lastName={employee.last_name}
                size="lg"
              />
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {employee.first_name} {employee.last_name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {employee.designation} · {employee.department_name}
                </p>
                <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
                  EMP-{String(employee.id).padStart(4, '0')} · Joined {employee.joining_date} · Status: {employee.status}
                </p>
              </div>
            </div>

            {attendance && (
              <div className="sm:text-right border-t sm:border-t-0 pt-4 sm:pt-0 border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">Attendance Rate</span>
                <span className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                  {attendance.summary.attendancePercentage}%
                </span>
                <span className="block text-xs text-slate-400">
                  {attendance.summary.presentDays} present / {attendance.summary.totalDays} days
                </span>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Personal & Editable Contact Form */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Personal Information</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                You may update your phone number and residential address below.
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm pb-5 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Work Email</dt>
                  <dd className="font-medium text-slate-900 dark:text-white break-all">{employee.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Date of Birth</dt>
                  <dd className="font-medium text-slate-900 dark:text-white font-mono-tabular">{employee.date_of_birth}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Gender</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{employee.gender}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Department</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{employee.department_name}</dd>
                </div>
              </dl>

              <form onSubmit={handleUpdateContact} className="mt-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Residential Address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Updating...' : 'Save Contact Details'}
                </button>
              </form>
            </section>

            {/* Compensation & Payslips + Recent Attendance */}
            <section className="lg:col-span-6 space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Compensation & Payslips</h3>
                  <div className="flex items-center gap-3 text-xs font-medium">
                    <Link to="/accounts" className="text-blue-600 dark:text-blue-400 hover:underline">
                      Bank & Payouts
                    </Link>
                    <Link to="/onboarding" className="text-slate-600 dark:text-slate-300 hover:underline">
                      Onboarding
                    </Link>
                  </div>
                </div>
                {salaryRestricted ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    Salary details are currently restricted by HR policy for this profile.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-300">Annual Base Salary</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        ${(employee.salary ?? 0).toLocaleString()}
                      </span>
                    </div>
                    {salaries.slice(0, 3).map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-xs gap-2">
                        <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                          Paid {s.payment_date}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular font-medium text-slate-900 dark:text-white">
                            Net: ${s.net_salary.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActivePayslip(s)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Payslip</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Latest Performance Review</h3>
                  <Link to="/reviews" className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
                    All Reviews
                  </Link>
                </div>
                {reviews.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No appraisals published yet.</p>
                ) : (
                  <div className="mt-3 text-sm space-y-1.5">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {reviews[0].review_period} · Rating {reviews[0].rating}/5 · Goals {reviews[0].goals_completed}/{reviews[0].goals_total}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{reviews[0].feedback}</p>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Company Announcements */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">Company Announcements</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {announcements.map((ann) => (
                <div key={ann.id} className="py-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{ann.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{ann.content}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {ann.category} · {ann.author_name} · {ann.published_at}
                  </p>
                </div>
              ))}
              {announcements.length === 0 && (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-3">No active notices.</p>
              )}
            </div>
          </section>
        </div>
      )}

      <PayslipModal record={activePayslip} onClose={() => setActivePayslip(null)} />
    </Layout>
  );
}
