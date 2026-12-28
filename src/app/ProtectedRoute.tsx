import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import type { UserRole } from '@/types/database.types';

export function ProtectedRoute({ allowedRole }: { allowedRole?: UserRole }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-[#4D2A00] flex items-center justify-center text-[#FDFBF7] font-brand font-extrabold animate-pulse">
            L
          </div>
          <p className="text-xs text-[#7A6A58] font-medium">Loading Logfly...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to={allowedRole === 'admin' ? '/admin/login' : '/login'} replace />;
  }

  if (allowedRole && profile.role !== allowedRole) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/employee'} replace />;
  }

  return <Outlet />;
}
