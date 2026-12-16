import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { Login } from './pages/Login.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { EmployeeList } from './pages/EmployeeList.tsx';
import { AddEmployee } from './pages/AddEmployee.tsx';
import { EditEmployee } from './pages/EditEmployee.tsx';
import { Department } from './pages/Department.tsx';
import { OrgChart } from './pages/OrgChart.tsx';
import { Attendance } from './pages/Attendance.tsx';
import { Leaves } from './pages/Leaves.tsx';
import { PerformanceReviews } from './pages/PerformanceReviews.tsx';
import { Salary } from './pages/Salary.tsx';
import { PayrollAccounts } from './pages/PayrollAccounts.tsx';
import { Onboarding } from './pages/Onboarding.tsx';
import { EmployeeProfile } from './pages/EmployeeProfile.tsx';
import { NotFound } from './pages/NotFound.tsx';

function RootRedirect() {
  const { isAuthenticated, isAdmin } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={isAdmin ? '/dashboard' : '/profile'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <EmployeeList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/new"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AddEmployee />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <EditEmployee />
              </ProtectedRoute>
            }
          />
          <Route
            path="/departments"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Department />
              </ProtectedRoute>
            }
          />
          <Route
            path="/org-chart"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <OrgChart />
              </ProtectedRoute>
            }
          />
          <Route
            path="/salaries"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Salary />
              </ProtectedRoute>
            }
          />

          <Route
            path="/attendance"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <Attendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leaves"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <Leaves />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reviews"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <PerformanceReviews />
              </ProtectedRoute>
            }
          />
          <Route
            path="/accounts"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <PayrollAccounts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <Onboarding />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'EMPLOYEE']}>
                <EmployeeProfile />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </AuthProvider>
  );
}
