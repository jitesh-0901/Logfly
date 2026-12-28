import {
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileUp,
  History,
  LayoutDashboard,
  Timer,
  User,
} from 'lucide-react';
import { AppShell, type NavItem } from '@/layouts/AppShell';

const employeeNavItems: NavItem[] = [
  { label: 'Dashboard', to: '/employee', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { label: 'My Attendance', to: '/employee/attendance', icon: <CalendarClock className="h-4 w-4" />, end: true },
  { label: 'Attendance History', to: '/employee/attendance/history', icon: <History className="h-4 w-4" /> },
  { label: 'My Tasks', to: '/employee/tasks', icon: <ClipboardList className="h-4 w-4" /> },
  { label: 'Time Tracker', to: '/employee/time-tracker', icon: <Timer className="h-4 w-4" /> },
  { label: 'Submit Work', to: '/employee/submit', icon: <FileUp className="h-4 w-4" /> },
  { label: 'Submission History', to: '/employee/submissions', icon: <CheckCircle2 className="h-4 w-4" /> },
  { label: 'Notifications', to: '/employee/notifications', icon: <Bell className="h-4 w-4" /> },
  { label: 'My Profile', to: '/employee/profile', icon: <User className="h-4 w-4" /> },
];

export function EmployeeLayout() {
  return (
    <AppShell
      navItems={employeeNavItems}
      roleLabel="Employee Portal"
      notificationsPath="/employee/notifications"
      profilePath="/employee/profile"
    />
  );
}
