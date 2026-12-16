import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  BankAccountType,
  BankVerificationStatus,
  Employee,
  EmployeeBankAccount,
  PayoutPaymentMethod,
  SalaryTransaction,
  SalaryTransactionStatus,
  SalaryTransactionType,
} from '../types/ems.ts';

function formatUsd(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val || 0);
}

const TXN_TYPE_LABELS: Record<SalaryTransactionType, string> = {
  MONTHLY_PAYROLL: 'Monthly Payroll',
  BONUS: 'Bonus',
  REIMBURSEMENT: 'Reimbursement',
  ADJUSTMENT: 'Adjustment',
};

const METHOD_LABELS: Record<PayoutPaymentMethod, string> = {
  ACH_DIRECT_DEPOSIT: 'ACH Direct Deposit',
  WIRE_TRANSFER: 'Wire Transfer',
  CHECK: 'Corporate Check',
};

export function PayrollAccounts() {
  const { user, isAdmin, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState<'transactions' | 'accounts'>('transactions');
  const [loading, setLoading] = useState(true);

  const [transactions, setTransactions] = useState<SalaryTransaction[]>([]);
  const [txnRestricted, setTxnRestricted] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<EmployeeBankAccount[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [txnSearch, setTxnSearch] = useState('');
  const [txnTypeFilter, setTxnTypeFilter] = useState('');
  const [txnStatusFilter, setTxnStatusFilter] = useState('');

  const [bankSearch, setBankSearch] = useState('');
  const [bankVerifyFilter, setBankVerifyFilter] = useState('');

  const [txnModalOpen, setTxnModalOpen] = useState(false);
  const [submittingTxn, setSubmittingTxn] = useState(false);
  const [txnForm, setTxnForm] = useState<{
    employee_id: string;
    transaction_type: SalaryTransactionType;
    amount: string;
    status: SalaryTransactionStatus;
    transaction_date: string;
    remarks: string;
  }>({
    employee_id: '',
    transaction_type: 'MONTHLY_PAYROLL',
    amount: '7500',
    status: 'COMPLETED',
    transaction_date: new Date().toISOString().split('T')[0],
    remarks: '',
  });

  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [submittingBank, setSubmittingBank] = useState(false);
  const [bankForm, setBankForm] = useState<{
    employee_id: string;
    account_holder_name: string;
    bank_name: string;
    account_type: BankAccountType;
    account_number: string;
    routing_code: string;
    payment_method: PayoutPaymentMethod;
    tax_id: string;
    verification_status: BankVerificationStatus;
  }>({
    employee_id: '',
    account_holder_name: '',
    bank_name: '',
    account_type: 'CHECKING',
    account_number: '',
    routing_code: '',
    payment_method: 'ACH_DIRECT_DEPOSIT',
    tax_id: '',
    verification_status: 'VERIFIED',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const bankPromise = employeeService.getBankAccounts();
      const empPromise = isAdmin
        ? employeeService.getEmployees({ page: 1, size: 100 }).then((r) => r.items)
        : Promise.resolve<Employee[]>([]);

      let txnRows: SalaryTransaction[] = [];
      let restricted = false;
      try {
        txnRows = await employeeService.getSalaryTransactions();
      } catch (err) {
        const msg = extractErrorMessage(err, '');
        if (msg.toLowerCase().includes('restricted')) {
          restricted = true;
        } else {
          throw err;
        }
      }

      const [bankRows, empRows] = await Promise.all([bankPromise, empPromise]);
      setTransactions(txnRows);
      setTxnRestricted(restricted);
      setBankAccounts(bankRows);
      setEmployees(empRows);

      if (isAdmin && empRows.length > 0 && !txnForm.employee_id) {
        const first = empRows[0];
        const estNet = first.salary ? Math.round((first.salary / 12) * 0.94) : 7500;
        setTxnForm((prev) => ({
          ...prev,
          employee_id: String(first.id),
          amount: String(estNet),
        }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load company transactions & account details.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, txnForm.employee_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTransactions = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (txnTypeFilter && t.transaction_type !== txnTypeFilter) return false;
      if (txnStatusFilter && t.status !== txnStatusFilter) return false;
      if (!q) return true;
      return (
        t.transaction_ref.toLowerCase().includes(q) ||
        (t.employee_name || '').toLowerCase().includes(q) ||
        t.bank_name.toLowerCase().includes(q) ||
        t.remarks.toLowerCase().includes(q)
      );
    });
  }, [transactions, txnSearch, txnTypeFilter, txnStatusFilter]);

  const filteredBankAccounts = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return bankAccounts.filter((b) => {
      if (bankVerifyFilter && b.verification_status !== bankVerifyFilter) return false;
      if (!q) return true;
      return (
        (b.employee_name || '').toLowerCase().includes(q) ||
        b.account_holder_name.toLowerCase().includes(q) ||
        b.bank_name.toLowerCase().includes(q) ||
        b.routing_code.toLowerCase().includes(q)
      );
    });
  }, [bankAccounts, bankSearch, bankVerifyFilter]);

  const metrics = useMemo(() => {
    const completed = transactions.filter((t) => t.status === 'COMPLETED');
    const processing = transactions.filter((t) => t.status === 'PROCESSING');
    const incentives = transactions.filter(
      (t) => t.status !== 'FAILED' && (t.transaction_type === 'BONUS' || t.transaction_type === 'REIMBURSEMENT')
    );
    return {
      completedVolume: completed.reduce((s, t) => s + t.amount, 0),
      completedCount: completed.length,
      processingVolume: processing.reduce((s, t) => s + t.amount, 0),
      processingCount: processing.length,
      incentivesVolume: incentives.reduce((s, t) => s + t.amount, 0),
      verifiedAccounts: bankAccounts.filter((b) => b.verification_status === 'VERIFIED').length,
    };
  }, [transactions, bankAccounts]);

  const handleOpenCreateTxn = () => {
    if (employees.length > 0 && !txnForm.employee_id) {
      const first = employees[0];
      setTxnForm((prev) => ({
        ...prev,
        employee_id: String(first.id),
        amount: String(first.salary ? Math.round((first.salary / 12) * 0.94) : 7500),
      }));
    }
    setTxnModalOpen(true);
  };

  const handleTxnEmployeeChange = (empIdStr: string) => {
    const emp = employees.find((e) => String(e.id) === empIdStr);
    const estNet = emp?.salary ? Math.round((emp.salary / 12) * 0.94) : 7500;
    setTxnForm((prev) => ({
      ...prev,
      employee_id: empIdStr,
      amount: prev.transaction_type === 'MONTHLY_PAYROLL' ? String(estNet) : prev.amount,
    }));
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTxn(true);
    try {
      await employeeService.createSalaryTransaction({
        employee_id: Number(txnForm.employee_id),
        transaction_type: txnForm.transaction_type,
        amount: Number(txnForm.amount),
        status: txnForm.status,
        transaction_date: txnForm.transaction_date,
        remarks: txnForm.remarks.trim(),
      });
      showToast('Salary payout transaction recorded.', 'success');
      setTxnModalOpen(false);
      setTxnForm((prev) => ({ ...prev, remarks: '' }));
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to record salary transaction.'), 'error');
    } finally {
      setSubmittingTxn(false);
    }
  };

  const handleUpdateTxnStatus = async (txnId: number, status: SalaryTransactionStatus) => {
    try {
      await employeeService.updateSalaryTransactionStatus(txnId, status);
      showToast(`Transaction marked as ${status.toLowerCase()}.`, 'success');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update transaction status.'), 'error');
    }
  };

  const openBankModalForAccount = (acc?: EmployeeBankAccount) => {
    if (acc) {
      setBankForm({
        employee_id: String(acc.employee_id),
        account_holder_name: acc.account_holder_name,
        bank_name: acc.bank_name,
        account_type: acc.account_type,
        account_number: acc.account_number_masked,
        routing_code: acc.routing_code,
        payment_method: acc.payment_method,
        tax_id: acc.tax_id_masked,
        verification_status: acc.verification_status,
      });
    } else {
      const targetEmpId = isAdmin ? (employees[0]?.id ?? '') : (user?.employee_id ?? '');
      const empObj = employees.find((e) => e.id === targetEmpId);
      setBankForm({
        employee_id: String(targetEmpId),
        account_holder_name: empObj ? `${empObj.first_name} ${empObj.last_name}` : user?.username || '',
        bank_name: '',
        account_type: 'CHECKING',
        account_number: '',
        routing_code: '',
        payment_method: 'ACH_DIRECT_DEPOSIT',
        tax_id: '',
        verification_status: isAdmin ? 'VERIFIED' : 'PENDING',
      });
    }
    setBankModalOpen(true);
  };

  const handleSaveBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const empId = Number(bankForm.employee_id);
    if (!empId) {
      showToast('Please select an employee profile.', 'error');
      return;
    }
    setSubmittingBank(true);
    try {
      await employeeService.saveBankAccount(empId, {
        account_holder_name: bankForm.account_holder_name.trim(),
        bank_name: bankForm.bank_name.trim(),
        account_type: bankForm.account_type,
        account_number: bankForm.account_number.trim(),
        routing_code: bankForm.routing_code.trim(),
        payment_method: bankForm.payment_method,
        tax_id: bankForm.tax_id.trim(),
        verification_status: isAdmin ? bankForm.verification_status : 'PENDING',
      });
      showToast(
        isAdmin ? 'Bank account details saved.' : 'Payout account submitted for HR verification.',
        'success'
      );
      setBankModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save bank account details.'), 'error');
    } finally {
      setSubmittingBank(false);
    }
  };

  const handleVerifyBankAccount = async (acc: EmployeeBankAccount) => {
    const nextStatus: BankVerificationStatus = acc.verification_status === 'VERIFIED' ? 'PENDING' : 'VERIFIED';
    try {
      await employeeService.verifyBankAccount(acc.id, nextStatus);
      showToast(`Account verification updated to ${nextStatus.toLowerCase()}.`, 'success');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update verification status.'), 'error');
    }
  };

  const handleExportTransactionsCsv = () => {
    if (filteredTransactions.length === 0) return;
    const headers = [
      'Transaction Ref',
      'Employee',
      'Department',
      'Type',
      'Bank Name',
      'Account',
      'Payment Method',
      'Amount USD',
      'Status',
      'Date',
      'Remarks',
    ];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredTransactions.map((t) =>
      [
        t.transaction_ref,
        t.employee_name || '',
        t.department_name || '',
        TXN_TYPE_LABELS[t.transaction_type] || t.transaction_type,
        t.bank_name,
        t.account_number_masked,
        METHOD_LABELS[t.payment_method] || t.payment_method,
        t.amount.toFixed(2),
        t.status,
        t.transaction_date,
        t.remarks,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `peoplecore-salary-transactions-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout
      title={isAdmin ? 'Salary Transactions & Accounts' : 'My Payouts & Bank Account'}
      section="Treasury & Payroll"
      actionLabel={
        activeTab === 'transactions'
          ? isAdmin
            ? 'Record Payout'
            : undefined
          : isAdmin || bankAccounts.length === 0
            ? 'Add Bank Account'
            : 'Update Bank Account'
      }
      onActionClick={() => {
        if (activeTab === 'transactions' && isAdmin) {
          handleOpenCreateTxn();
        } else if (activeTab === 'accounts') {
          openBankModalForAccount(!isAdmin && bankAccounts[0] ? bankAccounts[0] : undefined);
        }
      }}
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Disbursed Volume</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
              {loading ? '—' : formatUsd(metrics.completedVolume)}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {metrics.completedCount} completed transfers
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Processing Queue</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
              {loading ? '—' : formatUsd(metrics.processingVolume)}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {metrics.processingCount} pending settlement
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Bonuses & Reimbursements</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
              {loading ? '—' : formatUsd(metrics.incentivesVolume)}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Non-base disbursements</p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Verified Bank Accounts</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
              {loading ? '—' : `${metrics.verifiedAccounts} / ${bankAccounts.length}`}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Masked direct-deposit profiles</p>
          </div>
        </section>

        {/* Segmented Tab Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="inline-flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'transactions'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Salary Transactions</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'accounts'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Landmark className="w-4 h-4" />
              <span>{isAdmin ? 'Employee Bank Accounts' : 'My Bank Account'}</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account numbers and tax IDs are masked at rest (`**** XXXX`) for payroll security.
          </p>
        </div>

        {/* TAB 1: SALARY TRANSACTIONS */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            {txnRestricted ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Salary transaction history is restricted by HR policy for this profile.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  You can still review and update your direct-deposit bank details under the Bank Account tab.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={txnSearch}
                        onChange={(e) => setTxnSearch(e.target.value)}
                        placeholder="Search TXN ref, employee, bank..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <select
                      value={txnTypeFilter}
                      onChange={(e) => setTxnTypeFilter(e.target.value)}
                      aria-label="Filter by transaction type"
                      className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                    >
                      <option value="">All Types</option>
                      <option value="MONTHLY_PAYROLL">Monthly Payroll</option>
                      <option value="BONUS">Bonus</option>
                      <option value="REIMBURSEMENT">Reimbursement</option>
                      <option value="ADJUSTMENT">Adjustment</option>
                    </select>

                    <select
                      value={txnStatusFilter}
                      onChange={(e) => setTxnStatusFilter(e.target.value)}
                      aria-label="Filter by transaction status"
                      className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                    >
                      <option value="">All Statuses</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="FAILED">Failed</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleExportTransactionsCsv}
                      disabled={filteredTransactions.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleOpenCreateTxn}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>New Payout</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4 whitespace-nowrap">Transaction Ref</th>
                          <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                          <th className="py-3 px-4 whitespace-nowrap">Type</th>
                          <th className="py-3 px-4 whitespace-nowrap">Destination Bank</th>
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap text-right">Amount</th>
                          <th className="py-3 px-4 whitespace-nowrap">Status</th>
                          <th className="py-3 px-4 whitespace-nowrap">Remarks</th>
                          {isAdmin && <th className="py-3 px-4 whitespace-nowrap text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {loading ? (
                          <tr>
                            <td colSpan={isAdmin ? 9 : 8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                              Loading salary transactions...
                            </td>
                          </tr>
                        ) : filteredTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={isAdmin ? 9 : 8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                              No salary transactions match your filters.
                            </td>
                          </tr>
                        ) : (
                          filteredTransactions.map((txn) => (
                            <tr key={txn.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                {txn.transaction_ref}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="font-medium text-slate-900 dark:text-white">{txn.employee_name}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">{txn.department_name}</p>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {TXN_TYPE_LABELS[txn.transaction_type] || txn.transaction_type}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                                  {txn.bank_name} · <span className="font-mono-tabular">{txn.account_number_masked}</span>
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {METHOD_LABELS[txn.payment_method] || txn.payment_method}
                                </p>
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {txn.transaction_date}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                {formatUsd(txn.amount)}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {txn.status === 'COMPLETED' && (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Completed</span>
                                  </span>
                                )}
                                {txn.status === 'PROCESSING' && (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>Processing</span>
                                  </span>
                                )}
                                {txn.status === 'FAILED' && (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>Failed</span>
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                                {txn.remarks || '—'}
                              </td>
                              {isAdmin && (
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  {txn.status === 'PROCESSING' ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateTxnStatus(txn.id, 'COMPLETED')}
                                        className="px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                                      >
                                        Settle
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateTxnStatus(txn.id, 'FAILED')}
                                        className="px-2 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded hover:bg-rose-100 dark:hover:bg-rose-900/60"
                                      >
                                        Fail
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-400">—</span>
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
              </>
            )}
          </div>
        )}

        {/* TAB 2: BANK & PAYOUT ACCOUNTS */}
        {activeTab === 'accounts' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      placeholder="Search employee, bank, routing code..."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <select
                    value={bankVerifyFilter}
                    onChange={(e) => setBankVerifyFilter(e.target.value)}
                    aria-label="Filter by verification status"
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                  >
                    <option value="">All Verification States</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="PENDING">Pending Review</option>
                  </select>
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Manage the bank account where your monthly salary and reimbursements are deposited.
                </p>
              )}

              <button
                type="button"
                onClick={() => openBankModalForAccount(!isAdmin && bankAccounts[0] ? bankAccounts[0] : undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {isAdmin ? 'Add / Edit Account' : bankAccounts.length > 0 ? 'Update My Bank Account' : 'Add Bank Account'}
                </span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                      <th className="py-3 px-4 whitespace-nowrap">Account Holder</th>
                      <th className="py-3 px-4 whitespace-nowrap">Bank & Masked Account</th>
                      <th className="py-3 px-4 whitespace-nowrap">Routing / IFSC</th>
                      <th className="py-3 px-4 whitespace-nowrap">Payment Method</th>
                      <th className="py-3 px-4 whitespace-nowrap">Tax ID</th>
                      <th className="py-3 px-4 whitespace-nowrap">Verification</th>
                      <th className="py-3 px-4 whitespace-nowrap">Updated</th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          Loading bank accounts...
                        </td>
                      </tr>
                    ) : filteredBankAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-slate-400">
                          No bank account records found.
                        </td>
                      </tr>
                    ) : (
                      filteredBankAccounts.map((acc) => (
                        <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-900 dark:text-white">{acc.employee_name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{acc.department_name}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {acc.account_holder_name}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-900 dark:text-white">{acc.bank_name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              {acc.account_number_masked} · {acc.account_type}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {acc.routing_code}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {METHOD_LABELS[acc.payment_method] || acc.payment_method}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {acc.tax_id_masked}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {acc.verification_status === 'VERIFIED' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Verified</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Pending</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {acc.updated_at}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {isAdmin && acc.verification_status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => handleVerifyBankAccount(acc)}
                                  className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                                >
                                  Verify
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openBankModalForAccount(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Record Salary Transaction Modal (Admin) */}
      {txnModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Record Salary Transaction</h3>
              <button
                type="button"
                onClick={() => setTxnModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTransaction} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Employee *
                </label>
                <select
                  required
                  value={txnForm.employee_id}
                  onChange={(e) => handleTxnEmployeeChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name} ({emp.department_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Transaction Type *
                  </label>
                  <select
                    value={txnForm.transaction_type}
                    onChange={(e) =>
                      setTxnForm({ ...txnForm, transaction_type: e.target.value as SalaryTransactionType })
                    }
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="MONTHLY_PAYROLL">Monthly Payroll</option>
                    <option value="BONUS">Bonus</option>
                    <option value="REIMBURSEMENT">Reimbursement</option>
                    <option value="ADJUSTMENT">Adjustment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount ($) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={txnForm.amount}
                    onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Transfer Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={txnForm.transaction_date}
                    onChange={(e) => setTxnForm({ ...txnForm, transaction_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Initial Status *
                  </label>
                  <select
                    value={txnForm.status}
                    onChange={(e) =>
                      setTxnForm({ ...txnForm, status: e.target.value as SalaryTransactionStatus })
                    }
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="COMPLETED">Completed</option>
                    <option value="PROCESSING">Processing</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Remarks
                </label>
                <input
                  type="text"
                  value={txnForm.remarks}
                  onChange={(e) => setTxnForm({ ...txnForm, remarks: e.target.value })}
                  placeholder="e.g., December regular payroll cycle"
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTxnModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTxn}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {submittingTxn ? 'Recording...' : 'Issue Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Bank Account Modal */}
      {bankModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isAdmin ? 'Manage Employee Bank Account' : 'Update Payout Bank Account'}
              </h3>
              <button
                type="button"
                onClick={() => setBankModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBankAccount} className="mt-5 space-y-4">
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Employee *
                  </label>
                  <select
                    required
                    value={bankForm.employee_id}
                    onChange={(e) => {
                      const empId = e.target.value;
                      const existing = bankAccounts.find((b) => String(b.employee_id) === empId);
                      const emp = employees.find((item) => String(item.id) === empId);
                      if (existing) {
                        setBankForm({
                          employee_id: empId,
                          account_holder_name: existing.account_holder_name,
                          bank_name: existing.bank_name,
                          account_type: existing.account_type,
                          account_number: existing.account_number_masked,
                          routing_code: existing.routing_code,
                          payment_method: existing.payment_method,
                          tax_id: existing.tax_id_masked,
                          verification_status: existing.verification_status,
                        });
                      } else {
                        setBankForm((prev) => ({
                          ...prev,
                          employee_id: empId,
                          account_holder_name: emp ? `${emp.first_name} ${emp.last_name}` : prev.account_holder_name,
                          account_number: '',
                        }));
                      }
                    }}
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
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Holder Name *
                </label>
                <input
                  type="text"
                  required
                  value={bankForm.account_holder_name}
                  onChange={(e) => setBankForm({ ...bankForm, account_holder_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Bank Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., JPMorgan Chase"
                    value={bankForm.bank_name}
                    onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Account Type *
                  </label>
                  <select
                    value={bankForm.account_type}
                    onChange={(e) => setBankForm({ ...bankForm, account_type: e.target.value as BankAccountType })}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="CHECKING">Checking</option>
                    <option value="SAVINGS">Savings</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Account Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter full number"
                    value={bankForm.account_number}
                    onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Only the last 4 digits are retained.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Routing / IFSC Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 021000021"
                    value={bankForm.routing_code}
                    onChange={(e) => setBankForm({ ...bankForm, routing_code: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Payout Method *
                  </label>
                  <select
                    value={bankForm.payment_method}
                    onChange={(e) =>
                      setBankForm({ ...bankForm, payment_method: e.target.value as PayoutPaymentMethod })
                    }
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="ACH_DIRECT_DEPOSIT">ACH Direct Deposit</option>
                    <option value="WIRE_TRANSFER">Wire Transfer</option>
                    <option value="CHECK">Corporate Check</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tax ID / SSN
                  </label>
                  <input
                    type="text"
                    placeholder="Masked on save"
                    value={bankForm.tax_id}
                    onChange={(e) => setBankForm({ ...bankForm, tax_id: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Verification Status
                  </label>
                  <select
                    value={bankForm.verification_status}
                    onChange={(e) =>
                      setBankForm({ ...bankForm, verification_status: e.target.value as BankVerificationStatus })
                    }
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="VERIFIED">Verified</option>
                    <option value="PENDING">Pending Review</option>
                  </select>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setBankModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingBank}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {submittingBank ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
