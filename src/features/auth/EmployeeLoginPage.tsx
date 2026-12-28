import { LoginView } from '@/features/auth/LoginView';

export function EmployeeLoginPage() {
  return (
    <LoginView
      portal="employee"
      title="Employee Sign In"
      subtitle="Enter the credentials provided by your company administrator."
    />
  );
}
