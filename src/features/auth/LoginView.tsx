import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Clock, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import { loginSchema } from '@/validation/schemas';
import type { UserRole } from '@/types/database.types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/shared/BrandLogo';

type LoginValues = { email: string; password: string };

interface LoginViewProps {
  portal: UserRole;
  title: string;
  subtitle: string;
}

export function LoginView({ portal, title, subtitle }: LoginViewProps) {
  const { user, profile, loading } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (!loading && user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/employee'} replace />;
  }

  const onLogin = async (values: LoginValues) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase environment variables are not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }

      if (data.user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role, is_active')
          .eq('id', data.user.id)
          .maybeSingle();

        if (!prof || !prof.is_active) {
          await supabase.auth.signOut();
          toast.error('Your account is inactive or not provisioned.');
          return;
        }

        if (portal === 'admin' && prof.role !== 'admin') {
          await supabase.auth.signOut();
          toast.error('Access denied: this portal is restricted to Administrators.');
          return;
        }
      }

      toast.success(portal === 'admin' ? 'Welcome to Logfly Admin Console' : 'Welcome back to Logfly');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-28 h-96 w-96 rounded-full bg-[#4D2A00]/6 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-[#D6C9B8]/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#F5EFE6]/70 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: 'radial-gradient(#D6C9B8 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E8DFD3] rounded-2xl shadow-[0_12px_40px_rgba(77,42,0,0.06)] overflow-hidden"
      >
        <div className="lg:col-span-5 bg-[#F5EFE6]/60 border-b lg:border-b-0 lg:border-r border-[#E8DFD3] p-8 flex flex-col justify-between">
          <div>
            <BrandLogo size="lg" />
            <div className="mt-4">
              <Badge tone={portal === 'admin' ? 'violet' : 'blue'}>
                {portal === 'admin' ? 'Admin Console' : 'Employee Portal'}
              </Badge>
            </div>
            <p className="mt-4 text-xl font-semibold text-[#4D2A00] leading-snug">
              Work smarter. Track better. Grow together.
            </p>
            <p className="mt-2 text-xs text-[#7A6A58] leading-relaxed">
              Server-verified attendance, break tracking, live task timers, and mandatory admin verification in one unified workspace.
            </p>
          </div>

          <div className="mt-8 space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4D2A00]">Server-Authoritative Time</p>
                <p className="text-[11px] text-[#7A6A58]">UTC storage with Asia/Kolkata display &amp; zero client tampering.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#F0FDFA] text-[#14B8A6] flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4D2A00]">Mandatory Verification Gate</p>
                <p className="text-[11px] text-[#7A6A58]">Every task submission retains full revision &amp; review history.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#F5F3FF] text-[#8B5CF6] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4D2A00]">Admin-Provisioned Accounts</p>
                <p className="text-[11px] text-[#7A6A58]">Employee accounts are created &amp; managed exclusively by Admins.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          {!isSupabaseConfigured && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="text-xs text-[#92400E]">
                <p className="font-semibold">Supabase Not Configured</p>
                <p className="mt-0.5">
                  Copy <code className="font-mono bg-white/70 px-1 rounded">.env.example</code> to{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">.env</code> and set your Supabase credentials.
                </p>
              </div>
            </div>
          )}

          <div className="mb-6">
            <h1 className="text-xl font-bold text-[#4D2A00]">{title}</h1>
            <p className="text-xs text-[#7A6A58] mt-1">{subtitle}</p>
          </div>

          <form onSubmit={form.handleSubmit(onLogin)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Work Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#7A6A58] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder={portal === 'admin' ? 'admin@logfly.com' : 'employee@logfly.com'}
                  {...form.register('email')}
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E8DFD3] rounded-lg text-[#4D2A00] placeholder:text-[#A39585] focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
                />
              </div>
              {form.formState.errors.email && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4D2A00] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#7A6A58] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...form.register('password')}
                  className="w-full h-10 pl-9 pr-10 text-sm bg-white border border-[#E8DFD3] rounded-lg text-[#4D2A00] placeholder:text-[#A39585] focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/20 focus:border-[#4D2A00]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#7A6A58] hover:text-[#4D2A00] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="text-xs text-[#EF4444] mt-1">{form.formState.errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              {portal === 'admin' ? 'Sign In to Admin Console' : 'Sign In to Workspace'}
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
