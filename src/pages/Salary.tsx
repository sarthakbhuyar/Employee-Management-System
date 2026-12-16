import React, { useCallback, useEffect, useState } from 'react';
import { FileText, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { PayslipModal } from '../components/PayslipModal.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Employee, SalaryRecord } from '../types/ems.ts';

function formatUsd(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export function Salary() {
  const { showToast } = useAuth();
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEmpId, setFilterEmpId] = useState<number>(0);
  const [activePayslip, setActivePayslip] = useState<SalaryRecord | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employee_id: '',
    basic_salary: '8500',
    allowances: '950',
    deductions: '1400',
    payment_date: new Date().toISOString().split('T')[0],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [salaryRows, empRes] = await Promise.all([
        employeeService.getSalaries(),
        employeeService.getEmployees({ page: 1, size: 50 }),
      ]);
      setSalaries(salaryRows);
      setEmployees(empRes.items);
      if (empRes.items.length > 0 && !form.employee_id) {
        const firstEmp = empRes.items[0];
        const monthly = firstEmp.salary ? Math.round(firstEmp.salary / 12) : 8000;
        setForm((prev) => ({
          ...prev,
          employee_id: String(firstEmp.id),
          basic_salary: String(monthly),
          allowances: String(Math.round(monthly * 0.12)),
          deductions: String(Math.round(monthly * 0.18)),
        }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load payroll ledger.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, form.employee_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEmployeeSelect = (empIdStr: string) => {
    const emp = employees.find((e) => String(e.id) === empIdStr);
    const monthly = emp?.salary ? Math.round(emp.salary / 12) : 8000;
    setForm({
      ...form,
      employee_id: empIdStr,
      basic_salary: String(monthly),
      allowances: String(Math.round(monthly * 0.12)),
      deductions: String(Math.round(monthly * 0.18)),
    });
  };

  const calculatedNet = Math.max(
    0,
    (Number(form.basic_salary) || 0) + (Number(form.allowances) || 0) - (Number(form.deductions) || 0)
  );

  const handleCreateSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await employeeService.createSalary({
        employee_id: Number(form.employee_id),
        basic_salary: Number(form.basic_salary),
        allowances: Number(form.allowances),
        deductions: Number(form.deductions),
        payment_date: form.payment_date,
      });
      showToast('Payroll record recorded.', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create salary record.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSalaries = filterEmpId
    ? salaries.filter((s) => s.employee_id === filterEmpId)
    : salaries;

  const totalDisbursed = filteredSalaries.reduce((sum, s) => sum + s.net_salary, 0);

  return (
    <Layout
      title="Payroll Management"
      section="Finance & HR"
      actionLabel="Add Salary Record"
      onActionClick={() => setModalOpen(true)}
    >
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <select
              value={filterEmpId}
              onChange={(e) => setFilterEmpId(Number(e.target.value))}
              aria-label="Filter payroll by employee"
              className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value={0}>All Employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.first_name} {e.last_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-6">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Total Net Disbursed</span>
              <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                {formatUsd(totalDisbursed)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Payroll Runs</span>
              <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                {filteredSalaries.length}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Salary ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                  <th className="py-3 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Basic</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Allowances</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Deductions</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Net Salary</th>
                  <th className="py-3 px-4 whitespace-nowrap">Payment Date</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Payslip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Loading payroll records...
                    </td>
                  </tr>
                ) : filteredSalaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No payroll entries found.
                    </td>
                  </tr>
                ) : (
                  filteredSalaries.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        PAY-{String(rec.id).padStart(4, '0')}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.employee_name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.department_name}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatUsd(rec.basic_salary)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        +{formatUsd(rec.allowances)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-right text-rose-700 dark:text-rose-400 whitespace-nowrap">
                        -{formatUsd(rec.deductions)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatUsd(rec.net_salary)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {rec.payment_date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setActivePayslip(rec)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/60"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Payslip</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Salary Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Record Salary Payment</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSalary} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
                <select
                  required
                  value={form.employee_id}
                  onChange={(e) => handleEmployeeSelect(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name} ({emp.department_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Basic ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.basic_salary}
                    onChange={(e) => setForm({ ...form, basic_salary: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Allowances ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.allowances}
                    onChange={(e) => setForm({ ...form, allowances: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Deductions ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.deductions}
                    onChange={(e) => setForm({ ...form, deductions: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={form.payment_date}
                    onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-right">
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">Calculated Net Salary</span>
                  <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                    {formatUsd(calculatedNet)}
                  </span>
                </div>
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
                  {submitting ? 'Recording...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PayslipModal record={activePayslip} onClose={() => setActivePayslip(null)} />
    </Layout>
  );
}
