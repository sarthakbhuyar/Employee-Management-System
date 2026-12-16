import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Trash2, Users, X } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { Department as DepartmentType } from '../types/ems.ts';

export function Department() {
  const { showToast } = useAuth();
  const [departments, setDepartments] = useState<DepartmentType[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentType | null>(null);
  const [form, setForm] = useState({
    department_name: '',
    department_head: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DepartmentType | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await employeeService.getDepartments();
      setDepartments(list);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load departments.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const openAddModal = () => {
    setEditing(null);
    setForm({ department_name: '', department_head: '', description: '' });
    setModalOpen(true);
  };

  const openEditModal = (dept: DepartmentType) => {
    setEditing(dept);
    setForm({
      department_name: dept.department_name,
      department_head: dept.department_head,
      description: dept.description,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.department_name.trim() || !form.department_head.trim()) {
      showToast('Department name and head are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await employeeService.updateDepartment(editing.id, form);
        showToast('Department updated.', 'success');
      } else {
        await employeeService.createDepartment(form);
        showToast('Department created.', 'success');
      }
      setModalOpen(false);
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save department.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await employeeService.deleteDepartment(deleteTarget.id);
      showToast(`${deleteTarget.department_name} deleted.`, 'success');
      setDeleteTarget(null);
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete department.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout
      title="Departments"
      section="Organization"
      actionLabel="Add Department"
      onActionClick={openAddModal}
    >
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-44 animate-pulse" />
          ))}
        </div>
      ) : departments.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-white">No departments configured</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Create your first organizational unit to assign employees.</p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Add Department
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <article
              key={dept.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">{dept.department_name}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Head: {dept.department_head}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(dept)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-md transition-colors"
                      aria-label={`Edit ${dept.department_name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(dept)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md transition-colors"
                      aria-label={`Delete ${dept.department_name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {dept.description || 'No department description provided.'}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-mono-tabular">{dept.employee_count}</span>
                  <span>assigned employee{dept.employee_count === 1 ? '' : 's'}</span>
                </span>
                <span className="font-mono-tabular text-slate-400">DEPT-{String(dept.id).padStart(2, '0')}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editing ? 'Update Department' : 'Create Department'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md" aria-label="Close modal">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department Name *</label>
                <input type="text" required value={form.department_name} onChange={(e) => setForm({ ...form, department_name: e.target.value })} placeholder="e.g., Platform Engineering" className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department Head *</label>
                <input type="text" required value={form.department_head} onChange={(e) => setForm({ ...form, department_head: e.target.value })} placeholder="e.g., Daniel Mercer" className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Responsibilities and scope of this department" className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white" />
              </div>
              <div className="pt-2 flex items-center justify-end gap-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Department"
        description={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.department_name}? Departments with assigned employees cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Department"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Layout>
  );
}
