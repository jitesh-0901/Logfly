import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ShieldCheck, Clock, CheckCircle2, AlertTriangle, Lock, Mail, User } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import { loginSchema, registerSchema } from '@/validation/schemas';
import { Button } from '@/components/ui/Button';
import { BrandLogo } from '@/components/shared/BrandLogo';

type LoginValues = { email: string; password: string };
type RegisterValues = { full_name: string; email: string; password: string };

export function LoginPage() {
  const { user, profile, loading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: '', email: '', password: '' },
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
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success('Welcome back to Logfly');
    } finally {
      setSubmitting(false);
    }
  };

  const onRegister = async (values: RegisterValues) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase environment variables are not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          data: { full_name: values.full_name.trim() },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (data.session) {
        toast.success('Account created! Signing you in...');
      } else {
        toast.success('Account created! Please verify your email or sign in.');
        setMode('login');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Subtle Warm Cream Decorative Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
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
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-[#F5EFE6]/60 border-b lg:border-b-0 lg:border-r border-[#E8DFD3] p-8 flex flex-col justify-between">
          <div>
            <BrandLogo size="lg" />
            <p className="mt-4 text-xl font-semibold text-[#4D2A00] leading-snug">
              Work smarter. Track better. Grow together.
            </p>
            <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
              Server-verified attendance, break tracking, live task timers, and mandatory admin verification in one unified workspace.
            </p>
          </div>

          <div className="mt-8 space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#172033]">Server-Authoritative Time</p>
                <p className="text-[11px] text-[#64748B]">UTC storage with Asia/Kolkata display &amp; zero client tampering.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#F0FDFA] text-[#14B8A6] flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#172033]">Mandatory Verification Gate</p>
                <p className="text-[11px] text-[#64748B]">Every task submission retains full revision &amp; review history.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-lg bg-[#F5F3FF] text-[#8B5CF6] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#172033]">PostgreSQL Row Level Security</p>
                <p className="text-[11px] text-[#64748B]">Strict role isolation enforced at the database layer.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          {!isSupabaseConfigured && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
              <div className="text-xs text-[#92400E]">
                <p className="font-semibold">Supabase Not Configured</p>
                <p className="mt-0.5">
                  Copy <code className="font-mono bg-white/70 px-1 rounded">.env.example</code> to{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">.env</code> and set{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">VITE_SUPABASE_URL</code> &amp;{' '}
                  <code className="font-mono bg-white/70 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-[#4D2A00]">
                {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
              </h1>
              <p className="text-xs text-[#64748B] mt-1">
                {mode === 'login'
                  ? 'Enter your company credentials to continue.'
                  : 'The first registered user is assigned Admin; subsequent users are Employees.'}
              </p>
            </div>
          </div>

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Work Email</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    {...loginForm.register('email')}
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
                {loginForm.formState.errors.email && (
                  <p className="text-xs text-[#EF4444] mt-1">{loginForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    {...loginForm.register('password')}
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
                {loginForm.formState.errors.password && (
                  <p className="text-xs text-[#EF4444] mt-1">{loginForm.formState.errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                Sign In
              </Button>
            </form>
          ) : (
            <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Aarav Sharma"
                    {...registerForm.register('full_name')}
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
                {registerForm.formState.errors.full_name && (
                  <p className="text-xs text-[#EF4444] mt-1">{registerForm.formState.errors.full_name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Work Email</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    placeholder="name@company.com"
                    {...registerForm.register('email')}
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
                {registerForm.formState.errors.email && (
                  <p className="text-xs text-[#EF4444] mt-1">{registerForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    placeholder="Minimum 8 characters"
                    {...registerForm.register('password')}
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
                {registerForm.formState.errors.password && (
                  <p className="text-xs text-[#EF4444] mt-1">{registerForm.formState.errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                Create Account
              </Button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <span>{mode === 'login' ? 'New team member?' : 'Already have an account?'}</span>
            <button
              type="button"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              {mode === 'login' ? 'Create account' : 'Sign in instead'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
