import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from './components/LoadingSpinner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AssignFacultyPage } from './pages/admin/AssignFacultyPage';
import { ManageProjectsPage } from './pages/admin/ManageProjectsPage';
import { ManageUsersPage } from './pages/admin/ManageUsersPage';
import { UserDetailsPage } from './pages/admin/UserDetailsPage';
import { AssignedProjectsPage } from './pages/faculty/AssignedProjectsPage';
import { FacultyDashboardPage } from './pages/faculty/FacultyDashboardPage';
import { ProvideFeedbackPage } from './pages/faculty/ProvideFeedbackPage';
import { ReviewSubmissionsPage } from './pages/faculty/ReviewSubmissionsPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProjectDetailsPage } from './pages/ProjectDetailsPage';
import { RegisterPage } from './pages/RegisterPage';
import { SetupAdminPage } from './pages/SetupAdminPage';
import { CreateProjectPage } from './pages/student/CreateProjectPage';
import { FeedbackPage } from './pages/student/FeedbackPage';
import { MyProjectsPage } from './pages/student/MyProjectsPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { SubmissionsPage } from './pages/student/SubmissionsPage';
import { TaskManagementPage } from './pages/student/TaskManagementPage';
import { TeamManagementPage } from './pages/student/TeamManagementPage';
import type { UserRole } from './types';

function getHomePathForRole(role: UserRole): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'faculty') return '/faculty/dashboard';
  return '/dashboard';
}

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingSpinner fullScreen label="Restoring session..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingSpinner fullScreen label="Loading..." />;
  }
  if (user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingSpinner fullScreen label="Loading..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          {/* Public Routes */}
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicRoute>
                <ForgotPasswordPage />
              </PublicRoute>
            }
          />
          <Route
            path="/setup-admin"
            element={
              <PublicRoute>
                <SetupAdminPage />
              </PublicRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/projects"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <MyProjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/projects/new"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <CreateProjectPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/projects/:id"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <ProjectDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teams"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <TeamManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <TaskManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/submissions"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <SubmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/feedback"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <FeedbackPage />
              </ProtectedRoute>
            }
          />

          {/* Faculty Routes */}
          <Route
            path="/faculty/dashboard"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <FacultyDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/projects"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <AssignedProjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/projects/:id"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <ProjectDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/reviews"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <ReviewSubmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/feedback"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <ProvideFeedbackPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManageUsersPage roleFilter="student" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/faculty"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManageUsersPage roleFilter="faculty" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/projects"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManageProjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/projects/:id"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ProjectDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/assign-faculty"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AssignFacultyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users/:id"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <UserDetailsPage />
              </ProtectedRoute>
            }
          />

          {/* Shared Profile Route */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['student', 'faculty', 'admin']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
