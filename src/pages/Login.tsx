import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authService } from '../services/authService.ts';
import { extractErrorMessage } from '../services/api.ts';
import type { BootstrapStatus } from '../types/ems.ts';

type AuthMode = 'login' | 'bootstrap' | 'claim';

export function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, user, login, bootstrapAdmin, registerEmployee, showToast } = useAuth();

  const [status, setStatus] = useState<BootstrapStatus | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('System Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'ADMIN' ? '/dashboard' : '/profile', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    let active = true;
    authService
      .getBootstrapStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res);
        if (res.needsAdminSetup) {
          setMode('bootstrap');
          setEmail('admin@peoplecore.io');
        } else {
          setMode('login');
        }
      })
      .catch(() => {
        if (active) setMode('login');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleModeSwitch = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setPassword('');
    if (nextMode === 'bootstrap') {
      setEmail('admin@peoplecore.io');
    } else if (nextMode === 'claim' && status?.claimableEmployees?.length) {
      setEmail(status.claimableEmployees[0].email);
    } else {
      setEmail('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode !== 'login' && password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      let loggedUser;
      if (mode === 'bootstrap') {
        loggedUser = await bootstrapAdmin(username.trim() || 'System Administrator', trimmedEmail, password);
        showToast('Administrator workspace initialized.', 'success');
      } else if (mode === 'claim') {
        loggedUser = await registerEmployee(trimmedEmail, password);
        showToast('Employee portal account activated.', 'success');
      } else {
        loggedUser = await login(trimmedEmail, password);
        showToast(`Welcome back, ${loggedUser.username}.`, 'success');
      }
      navigate(loggedUser.role === 'ADMIN' ? '/dashboard' : '/profile', { replace: true });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Authentication failed. Please verify your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-900">
        <img
          src="/src/assets/images/login_workspace_banner_1797429233278.jpg"
          alt="PeopleCore enterprise headquarters"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="text-xs font-medium tracking-wide text-slate-300 mb-3">
            Enterprise Workforce Operations
          </p>
          <h2 className="text-3xl font-bold leading-tight text-balance max-w-lg">
            Unified people records, leave approvals, performance appraisals, and payroll governance.
          </h2>
          <p className="mt-3 text-sm text-slate-300 max-w-md leading-relaxed">
            Role-based access control separates executive HR administration from employee self-service portals.
          </p>
        </div>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white dark:bg-slate-950">
        <div className="w-full max-w-md space-y-7">
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">PeopleCore</span>
            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white text-balance">
              {mode === 'bootstrap'
                ? 'Initialize Administrator Account'
                : mode === 'claim'
                  ? 'Activate Employee Portal'
                  : 'Sign in to your workspace'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {mode === 'bootstrap'
                ? 'Set up the primary administrator password to unlock your HR console.'
                : mode === 'claim'
                  ? 'Create a password for your existing employee directory email.'
                  : 'Enter your corporate email and password to continue.'}
            </p>
          </div>

          {status && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {status.needsAdminSetup ? (
                <button
                  type="button"
                  onClick={() => handleModeSwitch('bootstrap')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'bootstrap'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Admin Setup
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleModeSwitch('login')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              )}

              {status.claimableEmployees.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleModeSwitch('claim')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'claim'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Activate Employee
                </button>
              )}

              {status.needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => handleModeSwitch('login')}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-sm text-rose-700 dark:text-rose-300"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'bootstrap' && (
              <div>
                <label htmlFor="admin-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Administrator Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-name"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="System Administrator"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Work Email
              </label>
              {mode === 'claim' && status?.claimableEmployees.length ? (
                <select
                  id="auth-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {status.claimableEmployees.map((emp) => (
                    <option key={emp.id} value={emp.email}>
                      {emp.first_name} {emp.last_name} ({emp.email}) — {emp.designation}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@peoplecore.io"
                    autoComplete="email"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {mode === 'login' ? 'Password' : 'Choose Password (min 8 characters)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {mode === 'bootstrap' && <ShieldCheck className="w-4 h-4" />}
              <span>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'bootstrap'
                    ? 'Initialize & Sign In'
                    : mode === 'claim'
                      ? 'Activate & Sign In'
                      : 'Sign In'}
              </span>
            </button>
          </form>

          <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
            Protected by BCrypt password hashing and stateless JWT authorization. Sessions remain strictly in browser memory.
          </p>
        </div>
      </div>
    </div>
  );
}
