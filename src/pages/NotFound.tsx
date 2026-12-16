import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

export function NotFound() {
  const { isAuthenticated, isAdmin } = useAuth();
  const homePath = !isAuthenticated ? '/login' : isAdmin ? '/dashboard' : '/profile';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-md w-full text-center">
        <p className="font-mono-tabular text-sm font-semibold text-blue-600 dark:text-blue-400">404</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">Page not found</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          The requested workspace page does not exist or you do not have permission to view it.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Return to Workspace
        </Link>
      </div>
    </div>
  );
}
