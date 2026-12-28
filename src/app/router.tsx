import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/app/ProtectedRoute';
import { AdminLayout } from '@/layouts/AdminLayout';
import { EmployeeLayout } from '@/layouts/EmployeeLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { AdminLoginPage } from '@/pages/admin';
import { EmployeeLoginPage } from '@/pages/employee';

// Lazy-loaded Admin Pages
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminDashboardPage }))
);
const EmployeesPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.EmployeesPage }))
);
const EmployeeDetailsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.EmployeeDetailsPage }))
);
const AdminAttendancePage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminAttendancePage }))
);
const AttendanceReportsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AttendanceReportsPage }))
);
const CreateTaskPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.CreateTaskPage }))
);
const TaskManagementPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.TaskManagementPage }))
);
const TaskBoardPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.TaskBoardPage }))
);
const VerificationCenterPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.VerificationCenterPage }))
);
const TaskAnalyticsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.TaskAnalyticsPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminNotificationsPage }))
);
const AnnouncementsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AnnouncementsPage }))
);
const CompanySettingsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.CompanySettingsPage }))
);
const AuditLogsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AuditLogsPage }))
);
const AdminProfilePage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminProfilePage }))
);
const AdminMeetingsPage = lazy(() =>
  import('@/pages/admin').then((m) => ({ default: m.AdminMeetingsPage }))
);

// Lazy-loaded Employee Pages
const EmployeeDashboardPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.EmployeeDashboardPage }))
);
const MyAttendancePage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.MyAttendancePage }))
);
const AttendanceHistoryPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.AttendanceHistoryPage }))
);
const MyTasksPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.MyTasksPage }))
);
const TaskDetailsPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.TaskDetailsPage }))
);
const TimeTrackerPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.TimeTrackerPage }))
);
const SubmitWorkPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.SubmitWorkPage }))
);
const SubmissionHistoryPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.SubmissionHistoryPage }))
);
const EmployeeNotificationsPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.EmployeeNotificationsPage }))
);
const MyProfilePage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.MyProfilePage }))
);
const EmployeeMeetingsPage = lazy(() =>
  import('@/pages/employee').then((m) => ({ default: m.EmployeeMeetingsPage }))
);

function PageFallback() {
  return (
    <div className="py-12 flex items-center justify-center text-xs text-[#7A6A58]">
      Loading view...
    </div>
  );
}

function RootRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!user || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={profile.role === 'admin' ? '/admin' : '/employee'} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          {/* Separate Login Pages */}
          <Route path="/login" element={<EmployeeLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Admin Portal */}
          <Route element={<ProtectedRoute allowedRole="admin" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="employees/:id" element={<EmployeeDetailsPage />} />
              <Route path="attendance" element={<AdminAttendancePage />} />
              <Route path="attendance/reports" element={<AttendanceReportsPage />} />
              <Route path="tasks/new" element={<CreateTaskPage />} />
              <Route path="tasks" element={<TaskManagementPage />} />
              <Route path="tasks/board" element={<TaskBoardPage />} />
              <Route path="verification" element={<VerificationCenterPage />} />
              <Route path="meetings" element={<AdminMeetingsPage />} />
              <Route path="analytics" element={<TaskAnalyticsPage />} />
              <Route path="notifications" element={<AdminNotificationsPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="settings" element={<CompanySettingsPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
            </Route>
          </Route>

          {/* Employee Portal */}
          <Route element={<ProtectedRoute allowedRole="employee" />}>
            <Route path="/employee" element={<EmployeeLayout />}>
              <Route index element={<EmployeeDashboardPage />} />
              <Route path="attendance" element={<MyAttendancePage />} />
              <Route path="attendance/history" element={<AttendanceHistoryPage />} />
              <Route path="tasks" element={<MyTasksPage />} />
              <Route path="tasks/:id" element={<TaskDetailsPage />} />
              <Route path="meetings" element={<EmployeeMeetingsPage />} />
              <Route path="time-tracker" element={<TimeTrackerPage />} />
              <Route path="submit" element={<SubmitWorkPage />} />
              <Route path="submissions" element={<SubmissionHistoryPage />} />
              <Route path="notifications" element={<EmployeeNotificationsPage />} />
              <Route path="profile" element={<MyProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
