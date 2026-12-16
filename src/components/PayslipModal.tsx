import { Printer, X } from 'lucide-react';
import type { SalaryRecord } from '../types/ems.ts';

interface PayslipModalProps {
  record: SalaryRecord | null;
  onClose: () => void;
}

function formatUsd(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export function PayslipModal({ record, onClose }: PayslipModalProps) {
  if (!record) return null;

  const grossPay = record.basic_salary + record.allowances;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Employee Payslip"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Earnings Statement
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
              aria-label="Close payslip"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-payslip" className="p-6 sm:p-8 space-y-6 text-sm">
          <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white">PeopleCore Corporation</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Official Payroll Disbursement Advice
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-200">
                PAY-{String(record.id).padStart(4, '0')}
              </p>
              <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Date: {record.payment_date}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Employee Name</p>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-white text-sm">
                {record.employee_name}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Employee ID</p>
              <p className="mt-0.5 font-mono-tabular font-semibold text-slate-900 dark:text-white text-sm">
                EMP-{String(record.employee_id).padStart(4, '0')}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Department</p>
              <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {record.department_name || 'Operations'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Designation</p>
              <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {record.designation || 'Staff Member'}
              </p>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Component</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <tr>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">Basic Salary</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-900 dark:text-white">
                    {formatUsd(record.basic_salary)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">Allowances & Benefits</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-emerald-700 dark:text-emerald-400">
                    +{formatUsd(record.allowances)}
                  </td>
                </tr>
                <tr className="bg-slate-50/60 dark:bg-slate-800/30 font-medium">
                  <td className="py-2.5 px-4 text-slate-900 dark:text-white">Gross Earnings</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-900 dark:text-white">
                    {formatUsd(grossPay)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">Tax & Statutory Deductions</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-rose-700 dark:text-rose-400">
                    -{formatUsd(record.deductions)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Net Disbursement</p>
              <p className="text-xs text-slate-400">Direct Deposit Verified</p>
            </div>
            <p className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {formatUsd(record.net_salary)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
