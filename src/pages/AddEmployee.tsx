import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Department } from '../types/ems.ts';

const PORTRAIT_PRESETS = [
  { label: 'Monogram Initials (Default)', value: '' },
  { label: 'Executive Portrait 1', value: '/src/assets/images/avatar_hr_director_1797429234417.jpg' },
  { label: 'Executive Portrait 2', value: '/src/assets/images/avatar_eng_lead_1797429234717.jpg' },
  { label: 'Executive Portrait 3', value: '/src/assets/images/avatar_design_lead_1797429232293.jpg' },
  { label: 'Executive Portrait 4', value: '/src/assets/images/avatar_finance_lead_1797429232592.jpg' },
];

export function AddEmployee() {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    gender: 'Female',
    date_of_birth: '1994-05-12',
    address: '',
    department_id: '',
    designation: '',
    joining_date: new Date().toISOString().split('T')[0],
    salary: '95000',
    salary_visible: true,
    status: 'ACTIVE',
    profile_image: '',
    account_password: '',
  });

  useEffect(() => {
    employeeService
      .getDepartments()
      .then((list) => {
        setDepartments(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, department_id: String(list[0].id) }));
        }
      })
      .catch((err) => showToast(extractErrorMessage(err, 'Failed to load departments.'), 'error'));
  }, [showToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim() || !form.designation.trim()) {
      showToast('Please complete all required employee fields.', 'error');
      return;
    }
    if (form.account_password && form.account_password.length < 8) {
      showToast('Employee portal password must be at least 8 characters.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await employeeService.createEmployee({
        ...form,
        department_id: Number(form.department_id),
        salary: Number(form.salary),
        account_password: form.account_password || undefined,
      });
      showToast(`${form.first_name} ${form.last_name} added to directory.`, 'success');
      navigate('/employees');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create employee record.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600';

  return (
    <Layout title="Add Employee" section="Employees">
      <div className="max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
        <div className="pb-5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">New Employee Registration</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Register an employee record and optionally provision self-service portal login credentials.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">First Name *</label>
              <input type="text" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Last Name *</label>
              <input type="text" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Work Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="employee@peoplecore.io" className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Phone Number *</label>
              <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 (415) 555-0192" className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Gender *</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Date of Birth *</label>
              <input type="date" required value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department *</label>
              <select required value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className={inputCls}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.department_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Designation *</label>
              <input type="text" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Software Engineer" className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Joining Date *</label>
              <input type="date" required value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Annual Salary (USD) *</label>
              <input type="number" min="0" step="500" required value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} className={`${inputCls} font-mono-tabular`} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employment Status *</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                <option value="ACTIVE">Active</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Profile Avatar</label>
              <select value={form.profile_image} onChange={(e) => setForm({ ...form, profile_image: e.target.value })} className={inputCls}>
                {PORTRAIT_PRESETS.map((p) => (
                  <option key={p.label} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Residential Address *</label>
            <input type="text" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, City, State, Postal Code" className={inputCls} />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Portal Password (Optional)</label>
              <input type="password" value={form.account_password} onChange={(e) => setForm({ ...form, account_password: e.target.value })} placeholder="Min 8 chars to create login immediately" className={inputCls} />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 pt-5 cursor-pointer">
              <input type="checkbox" checked={form.salary_visible} onChange={(e) => setForm({ ...form, salary_visible: e.target.checked })} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600" />
              <span>Authorize employee to view own salary records</span>
            </label>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <Link to="/employees" className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60">
              {submitting ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
