import {
  BarChart3,
  Bell,
  CalendarCheck,
  CheckSquare,
  ClipboardList,
  FileBarChart2,
  History,
  Kanban,
  LayoutDashboard,
  Megaphone,
  PlusSquare,
  Users,
  Video,
} from 'lucide-react';
import { AppShell, type NavItem } from '@/layouts/AppShell';

const adminNavItems: NavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { label: 'Employees', to: '/admin/employees', icon: <Users className="h-4 w-4" /> },
  { label: 'Attendance', to: '/admin/attendance', icon: <CalendarCheck className="h-4 w-4" />, end: true },
  { label: 'Attendance Reports', to: '/admin/attendance/reports', icon: <FileBarChart2 className="h-4 w-4" /> },
  { label: 'Create Task', to: '/admin/tasks/new', icon: <PlusSquare className="h-4 w-4" /> },
  { label: 'Task Management', to: '/admin/tasks', icon: <ClipboardList className="h-4 w-4" />, end: true },
  { label: 'Task Board', to: '/admin/tasks/board', icon: <Kanban className="h-4 w-4" /> },
  { label: 'Verification Center', to: '/admin/verification', icon: <CheckSquare className="h-4 w-4" /> },
  { label: 'Meetings', to: '/admin/meetings', icon: <Video className="h-4 w-4" /> },
  { label: 'Task Analytics', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { label: 'Notifications', to: '/admin/notifications', icon: <Bell className="h-4 w-4" /> },
  { label: 'Announcements', to: '/admin/announcements', icon: <Megaphone className="h-4 w-4" /> },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: <History className="h-4 w-4" /> },
];

export function AdminLayout() {
  return (
    <AppShell
      navItems={adminNavItems}
      roleLabel="Admin Console"
      notificationsPath="/admin/notifications"
      profilePath="/admin/profile"
    />
  );
}
