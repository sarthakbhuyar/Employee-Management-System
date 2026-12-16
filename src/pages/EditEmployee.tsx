import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Department } from '../types/ems.ts';

export function EditEmployee() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useAuth();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    gender: 'Female',
    date_of_birth: '',
    address: '',
    department_id: '',
    designation: '',
    joining_date: '',
    salary: '0',
    salary_visible: true,
    status: 'ACTIVE',
  });

  useEffect(() => {
    const empId = Number(id);
    if (!empId) return;

    Promise.all([employeeService.getDepartments(), employeeService.getEmployeeById(empId)])
      .then(([depts, emp]) => {
        setDepartments(depts);
        setForm({
          first_name: emp.first_name,
          last_name: emp.last_name,
          email: emp.email,
          phone: emp.phone,
          gender: emp.gender,
          date_of_birth: emp.date_of_birth,
          address: emp.address,
          department_id: String(emp.department_id),
          designation: emp.designation,
          joining_date: emp.joining_date,
          salary: String(emp.salary ?? 0),
          salary_visible: emp.salary_visible === 1,
          status: emp.status,
        });
      })
      .catch((err) => {
        showToast(extractErrorMessage(err, 'Employee record not found.'), 'error');
        navigate('/employees');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, showToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await employeeService.updateEmployee(Number(id), {
        ...form,
        department_id: Number(form.department_id),
        salary: Number(form.salary),
      });
      showToast('Employee profile updated.', 'success');
      navigate('/employees');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update employee.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetPassword = async () => {
    if (newAccountPassword.length < 8) {
      showToast('Portal password must be at least 8 characters.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await employeeService.setEmployeeAccountPassword(Number(id), newAccountPassword);
      setNewAccountPassword('');
      showToast('Employee login credentials updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update login credentials.'), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600';

  return (
    <Layout title="Edit Employee" section="Employees">
      {loading ? (
        <div className="max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 animate-pulse space-y-4">
          <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-40 bg-slate-100 dark:bg-slate-800/60 rounded" />
        </div>
      ) : (
        <div className="max-w-3xl space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
            <div className="pb-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Update {form.first_name} {form.last_name}
                </h2>
                <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                  EMP-{String(id).padStart(4, '0')}
                </p>
              </div>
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
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Phone Number *</label>
                  <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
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
                  <input type="text" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Annual Salary (USD) *</label>
                  <input type="number" min="0" required value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} className={`${inputCls} font-mono-tabular`} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employment Status *</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_LEAVE">On Leave</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Residential Address *</label>
                <input type="text" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={form.salary_visible} onChange={(e) => setForm({ ...form, salary_visible: e.target.checked })} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600" />
                <span>Authorize employee to view own salary records</span>
              </label>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <Link to="/employees" className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                  Cancel
                </Link>
                <button type="submit" disabled={submitting} className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60">
                  {submitting ? 'Saving...' : 'Update Employee'}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Portal Access Credentials</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Provision or reset this employee&apos;s self-service login password.
            </p>
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <input
                type="password"
                value={newAccountPassword}
                onChange={(e) => setNewAccountPassword(e.target.value)}
                placeholder="New password (min 8 characters)"
                className="flex-1 px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleSetPassword}
                disabled={savingPassword}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-blue-600 rounded-lg hover:bg-slate-800 dark:hover:bg-blue-700 whitespace-nowrap disabled:opacity-60"
              >
                {savingPassword ? 'Saving...' : 'Save Password'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
