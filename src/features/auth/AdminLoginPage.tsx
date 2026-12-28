import { LoginView } from '@/features/auth/LoginView';

export function AdminLoginPage() {
  return (
    <LoginView
      portal="admin"
      title="Admin Console Sign In"
      subtitle="Restricted access for company administrators and verifiers."
    />
  );
}
