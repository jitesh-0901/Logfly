import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { formatRelativeTime, getInitials } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/shared/BrandLogo';

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  end?: boolean;
}

interface AppShellProps {
  navItems: NavItem[];
  roleLabel: string;
  notificationsPath: string;
  profilePath?: string;
}

export function AppShell({ navItems, roleLabel, notificationsPath, profilePath }: AppShellProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { notifications, unreadCount, markRead, markAllRead } = useRealtimeNotifications(profile?.id);

  const isActiveRoute = (item: NavItem) => {
    if (item.end) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(item.to + '/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    const base = profile?.role === 'admin' ? '/admin/tasks' : '/employee/tasks';
    navigate(`${base}?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033] flex">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-[#E2E8F0] transition-all duration-200 shrink-0 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <Link to={profile?.role === 'admin' ? '/admin' : '/employee'} className="flex items-center gap-2.5 min-w-0">
            <BrandLogo collapsed={collapsed} size="md" />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const active = isActiveRoute(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${
                  active ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-[#EFF6FF] border border-[#BFDBFE]/60 rounded-xl"
                  />
                )}
                <span className="relative z-10 shrink-0">{item.icon}</span>
                {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#172033]/30 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-72 bg-white border-r border-[#E2E8F0] h-full flex flex-col"
            >
              <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BrandLogo size="sm" />
                  <span className="text-[11px] text-[#64748B]">· {roleLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {navItems.map((item) => {
                  const active = isActiveRoute(item);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]/60'
                          : 'text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#EF4444] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="h-16 bg-white/90 backdrop-blur-sm border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center relative max-w-sm w-full">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Badge tone={profile?.role === 'admin' ? 'violet' : 'blue'} className="hidden sm:inline-flex">
              {profile?.role === 'admin' ? 'Admin' : 'Employee'}
            </Badge>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#172033]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[#64748B]">No notifications yet</div>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              if (!n.is_read) await markRead(n.id);
                              setNotifOpen(false);
                              if (n.related_task_id) {
                                navigate(
                                  profile?.role === 'admin'
                                    ? `/admin/tasks`
                                    : `/employee/tasks/${n.related_task_id}`
                                );
                              }
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                              !n.is_read ? 'bg-[#EFF6FF]/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-[#172033]">{n.title}</p>
                              {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#2563EB] shrink-0 mt-1" />}
                            </div>
                            <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-[#94A3B8] mt-1">{formatRelativeTime(n.created_at)}</p>
                          </button>
                        ))
                      )}
                    </div>
                    <Link
                      to={notificationsPath}
                      onClick={() => setNotifOpen(false)}
                      className="block text-center py-2.5 text-xs font-semibold text-[#2563EB] border-t border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    >
                      View all notifications
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <div className="h-8 w-8 rounded-full bg-[#2563EB]/10 text-[#2563EB] font-semibold text-xs flex items-center justify-center">
                  {getInitials(profile?.full_name)}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-[#172033] leading-tight">{profile?.full_name}</p>
                  <p className="text-[11px] text-[#64748B] leading-tight">{profile?.job_title}</p>
                </div>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 bg-white border border-[#E2E8F0] rounded-xl shadow-lg overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-[#E2E8F0]">
                      <p className="text-xs font-semibold text-[#172033] truncate">{profile?.full_name}</p>
                      <p className="text-[11px] text-[#64748B] truncate">{profile?.email}</p>
                    </div>
                    {profilePath && (
                      <Link
                        to={profilePath}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC]"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-[#64748B]" />
                        My Profile
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={signOut}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#EF4444] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
