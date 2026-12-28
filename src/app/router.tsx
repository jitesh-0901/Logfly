import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/app/ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { AdminLayout } from '@/layouts/AdminLayout';
import { EmployeeLayout } from '@/layouts/EmployeeLayout';
import { useAuth } from '@/features/auth/AuthContext';

const AdminDashboardPage = lazy(() =>
  import('@/features/analytics/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const EmployeesPage = lazy(() =>
  import('@/features/employees/EmployeesPage').then((m) => ({ default: m.EmployeesPage }))
);
const EmployeeDetailsPage = lazy(() =>
  import('@/features/employees/EmployeeDetailsPage').then((m) => ({ default: m.EmployeeDetailsPage }))
);
const AdminAttendancePage = lazy(() =>
  import('@/features/attendance/AdminAttendancePage').then((m) => ({ default: m.AdminAttendancePage }))
);
const AttendanceReportsPage = lazy(() =>
  import('@/features/attendance/AttendanceReportsPage').then((m) => ({ default: m.AttendanceReportsPage }))
);
const CreateTaskPage = lazy(() =>
  import('@/features/tasks/CreateTaskPage').then((m) => ({ default: m.CreateTaskPage }))
);
const TaskManagementPage = lazy(() =>
  import('@/features/tasks/TaskManagementPage').then((m) => ({ default: m.TaskManagementPage }))
);
const TaskBoardPage = lazy(() =>
  import('@/features/tasks/TaskBoardPage').then((m) => ({ default: m.TaskBoardPage }))
);
const VerificationCenterPage = lazy(() =>
  import('@/features/tasks/VerificationCenterPage').then((m) => ({ default: m.VerificationCenterPage }))
);
const TaskAnalyticsPage = lazy(() =>
  import('@/features/analytics/TaskAnalyticsPage').then((m) => ({ default: m.TaskAnalyticsPage }))
);
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const AnnouncementsPage = lazy(() =>
  import('@/features/announcements/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage }))
);
const CompanySettingsPage = lazy(() =>
  import('@/features/settings/CompanySettingsPage').then((m) => ({ default: m.CompanySettingsPage }))
);
const AuditLogsPage = lazy(() =>
  import('@/features/settings/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);

const EmployeeDashboardPage = lazy(() =>
  import('@/features/analytics/EmployeeDashboardPage').then((m) => ({ default: m.EmployeeDashboardPage }))
);
const MyAttendancePage = lazy(() =>
  import('@/features/attendance/MyAttendancePage').then((m) => ({ default: m.MyAttendancePage }))
);
const AttendanceHistoryPage = lazy(() =>
  import('@/features/attendance/AttendanceHistoryPage').then((m) => ({ default: m.AttendanceHistoryPage }))
);
const MyTasksPage = lazy(() =>
  import('@/features/tasks/MyTasksPage').then((m) => ({ default: m.MyTasksPage }))
);
const TaskDetailsPage = lazy(() =>
  import('@/features/tasks/TaskDetailsPage').then((m) => ({ default: m.TaskDetailsPage }))
);
const TimeTrackerPage = lazy(() =>
  import('@/features/tasks/TimeTrackerPage').then((m) => ({ default: m.TimeTrackerPage }))
);
const SubmitWorkPage = lazy(() =>
  import('@/features/tasks/SubmitWorkPage').then((m) => ({ default: m.SubmitWorkPage }))
);
const SubmissionHistoryPage = lazy(() =>
  import('@/features/tasks/SubmissionHistoryPage').then((m) => ({ default: m.SubmissionHistoryPage }))
);
const MyProfilePage = lazy(() =>
  import('@/features/employees/MyProfilePage').then((m) => ({ default: m.MyProfilePage }))
);

function PageFallback() {
  return (
    <div className="py-12 flex items-center justify-center text-xs text-[#64748B]">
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
          <Route path="/login" element={<LoginPage />} />

          {/* Admin Routes */}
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
              <Route path="analytics" element={<TaskAnalyticsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="settings" element={<CompanySettingsPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>
          </Route>

          {/* Employee Routes */}
          <Route element={<ProtectedRoute allowedRole="employee" />}>
            <Route path="/employee" element={<EmployeeLayout />}>
              <Route index element={<EmployeeDashboardPage />} />
              <Route path="attendance" element={<MyAttendancePage />} />
              <Route path="attendance/history" element={<AttendanceHistoryPage />} />
              <Route path="tasks" element={<MyTasksPage />} />
              <Route path="tasks/:id" element={<TaskDetailsPage />} />
              <Route path="time-tracker" element={<TimeTrackerPage />} />
              <Route path="submit" element={<SubmitWorkPage />} />
              <Route path="submissions" element={<SubmissionHistoryPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<MyProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
