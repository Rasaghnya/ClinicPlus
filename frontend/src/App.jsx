import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth, getHomePathForRole } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { PublicLayout } from './layouts/PublicLayout';
import { VisitorLayout } from './layouts/VisitorLayout';
import { ConsoleLayout } from './layouts/ConsoleLayout';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ServicesPage } from './pages/ServicesPage';
import { BookAppointmentPage } from './pages/BookAppointmentPage';
import { WalkInTokenPage } from './pages/WalkInTokenPage';
import { VisitorDashboardPage } from './pages/VisitorDashboardPage';
import { TokenTrackingPage } from './pages/TokenTrackingPage';
import { AppointmentHistoryPage } from './pages/AppointmentHistoryPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';

import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { StaffQueuePage } from './pages/StaffQueuePage';
import { StaffTokenDetailPage } from './pages/StaffTokenDetailPage';
import { StaffHistoryPage } from './pages/StaffHistoryPage';

import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminServicesPage } from './pages/AdminServicesPage';
import { AdminStaffPage } from './pages/AdminStaffPage';
import { AdminAppointmentsPage } from './pages/AdminAppointmentsPage';
import { AdminReportsPage } from './pages/AdminReportsPage';

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] text-sm text-[#64748B]">
      Loading LiveQueue…
    </div>
  );
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user) {
    return <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/appointments/book" element={<BookAppointmentPage />} />
        <Route path="/walk-in" element={<WalkInTokenPage />} />
      </Route>

      {/* Authenticated Visitor workspace */}
      <Route
        element={
          <ProtectedRoute allowedRoles={['VISITOR', 'STAFF', 'ADMIN']}>
            <VisitorLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<VisitorDashboardPage />} />
        <Route path="/tokens/:id" element={<TokenTrackingPage />} />
        <Route path="/history" element={<AppointmentHistoryPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      {/* Staff Desk Console */}
      <Route
        element={
          <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']}>
            <ConsoleLayout mode="staff" />
          </ProtectedRoute>
        }
      >
        <Route path="/staff" element={<StaffDashboardPage />} />
        <Route path="/staff/queue" element={<StaffQueuePage />} />
        <Route path="/staff/tokens/:id" element={<StaffTokenDetailPage />} />
        <Route path="/staff/history" element={<StaffHistoryPage />} />
        <Route path="/staff/profile" element={<ProfilePage />} />
      </Route>

      {/* Administrator Console */}
      <Route
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <ConsoleLayout mode="admin" />
          </ProtectedRoute>
        }
      >
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/services" element={<AdminServicesPage />} />
        <Route path="/admin/staff" element={<AdminStaffPage />} />
        <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
        <Route path="/admin/reports" element={<AdminReportsPage />} />
        <Route path="/admin/profile" element={<ProfilePage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <AppRoutes />
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
