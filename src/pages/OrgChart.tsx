import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Users } from 'lucide-react';
import { Layout } from '../components/Layout.tsx';
import { EmployeeAvatar } from '../components/EmployeeAvatar.tsx';
import { employeeService } from '../services/employeeService.ts';
import { extractErrorMessage } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { OrgChartDepartment } from '../types/ems.ts';

export function OrgChart() {
  const { showToast } = useAuth();
  const [nodes, setNodes] = useState<OrgChartDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  useEffect(() => {
    employeeService
      .getOrgChart()
      .then((res) => {
        setNodes(res);
        const initial: Record<number, boolean> = {};
        res.forEach((d) => {
          initial[d.id] = true;
        });
        setExpanded(initial);
      })
      .catch((err) => showToast(extractErrorMessage(err, 'Failed to load organization chart.'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const toggleDept = (id: number) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <Layout
      title="Organization Chart"
      section="Organization"
      actionLabel="Add Employee"
      actionTo="/employees/new"
    >
      <div className="space-y-5">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl h-40 animate-pulse"
              />
            ))}
          </div>
        ) : (
          nodes.map((dept) => {
            const isOpen = Boolean(expanded[dept.id]);
            return (
              <section
                key={dept.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleDept(dept.id)}
                  className="w-full px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {dept.department_name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Department Head: {dept.department_head} · {dept.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 pl-7 sm:pl-0">
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block">Headcount</span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {dept.members.length}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block">Annual Payroll</span>
                      <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                        ${dept.total_salary_budget.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {dept.members.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400 py-3">
                        No team members assigned to this department yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                        {dept.members.map((member) => (
                          <Link
                            key={member.id}
                            to={`/employees/${member.id}/edit`}
                            className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <EmployeeAvatar
                              src={member.profile_image}
                              firstName={member.first_name}
                              lastName={member.last_name}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {member.first_name} {member.last_name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {member.designation}
                              </p>
                              <p className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                                EMP-{String(member.id).padStart(4, '0')} · {member.status.replace('_', ' ')}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </Layout>
  );
}
