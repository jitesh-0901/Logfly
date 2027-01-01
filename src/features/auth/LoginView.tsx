import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, LogIn } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import { loginSchema } from '@/validation/schemas';
import type { UserRole } from '@/types/database.types';
import { BrandLogo } from '@/components/shared/BrandLogo';

type LoginValues = { email: string; password: string };

interface LoginViewProps {
  portal: UserRole;
  title: string;
  subtitle: string;
}

const PREVIEW_BARS = [48, 72, 62, 88, 76, 92, 68];
const PREVIEW_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
    <div className="min-h-screen bg-gradient-to-br from-[#F5EFE6] via-[#FDFBF7] to-[#EDE2D4] relative overflow-hidden flex items-center justify-center p-3 sm:p-6">
      {/* Ambient Warm Blur */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-[#4D2A00]/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-[#C8A97E]/25 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[1000px] grid grid-cols-1 lg:grid-cols-12 bg-gradient-to-br from-[#4D2A00] via-[#3A1F00] to-[#261400] rounded-3xl shadow-[0_28px_80px_rgba(77,42,0,0.18)] overflow-hidden"
      >
        {/* Left Espresso Showcase Panel */}
        <div className="lg:col-span-6 relative p-6 sm:p-8 lg:p-10 flex flex-col justify-between text-[#FDFBF7] overflow-hidden">
          {/* Concentric subtle rings */}
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-72 w-72 rounded-full border border-[#FDFBF7]/[0.06]"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full border border-[#FDFBF7]/[0.04]"
          />

          <div className="relative z-10 flex items-center justify-between lg:justify-center">
            <div className="lg:hidden">
              <BrandLogo size="md" inverted />
            </div>
            <p className="text-[11px] sm:text-xs text-[#E8DFD3]/80 tracking-wide text-center">
              Work smarter. Track better. Grow together.
            </p>
          </div>

          <div className="relative z-10 my-4 lg:my-8 text-center">
            <h2 className="text-2xl sm:text-3xl lg:text-[40px] font-bold text-[#FDFBF7] leading-[1.12] tracking-tight">
              {portal === 'admin' ? (
                <>
                  Lead your
                  <br />
                  workforce
                </>
              ) : (
                <>
                  Track your
                  <br />
                  workday
                </>
              )}
            </h2>
          </div>

          {/* Sleek Angled Phone UI Preview (Desktop only so mobile stays compact) */}
          <div className="hidden lg:flex justify-center relative z-10 -mb-16 mt-2">
            <div className="w-[248px] bg-[#1D1206] rounded-[32px] p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.45)] border border-[#FDFBF7]/15 -rotate-6">
              <div className="bg-[#FDFBF7] rounded-[24px] p-4 text-[#4D2A00] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-medium text-[#7A6A58]">Today · IST</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#F0FDF4] text-[#16A34A]">
                    <CheckCircle2 className="h-2.5 w-2.5" /> Checked In
                  </span>
                </div>

                <div>
                  <p className="text-2xl font-extrabold tracking-tight text-[#4D2A00] tabular-nums">08h 15m</p>
                  <p className="text-[10px] text-[#7A6A58]">Net working hours</p>
                </div>

                {/* Mini Bar Chart */}
                <div className="pt-1">
                  <div className="flex items-end justify-between gap-1.5 h-16 px-1">
                    {PREVIEW_BARS.map((h, i) => (
                      <div key={PREVIEW_DAYS[i]} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-[#4D2A00] to-[#8C5A1E]"
                          style={{ height: `${h}%` }}
                        />
                        <span className="text-[8px] text-[#7A6A58]">{PREVIEW_DAYS[i]}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E8DFD3] flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-[#4D2A00]">Tasks Verified</span>
                  <span className="font-bold text-[#16A34A] tabular-nums">12 / 12</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Pure White Rounded Sheet */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-6 sm:p-10 flex flex-col justify-between min-h-[440px] lg:min-h-[580px] shadow-[-12px_0_40px_rgba(38,20,0,0.18)]">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="hidden lg:block">
              <BrandLogo size="md" />
            </div>
            <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#F5EFE6] text-[#4D2A00] border border-[#E8DFD3] ml-auto">
              {portal === 'admin' ? 'Admin Console' : 'Employee Portal'}
            </span>
          </div>

          {/* Centered Form */}
          <div className="w-full max-w-[340px] mx-auto my-6 lg:my-auto">
            {!isSupabaseConfigured && (
              <div className="mb-5 p-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#92400E]">
                  Copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env</code> and add Supabase keys.
                </p>
              </div>
            )}

            <h1 className="text-2xl sm:text-[28px] font-bold text-[#4D2A00] tracking-tight">{title}</h1>
            <p className="text-xs text-[#7A6A58] mt-1 mb-6">{subtitle}</p>

            <form onSubmit={form.handleSubmit(onLogin)} className="space-y-3.5">
              <div>
                <input
                  type="email"
                  autoComplete="email"
                  aria-label="Work Email"
                  placeholder={portal === 'admin' ? 'admin@logfly.com' : 'Work Email'}
                  {...form.register('email')}
                  className="w-full h-12 px-5 text-sm bg-white border border-[#E8DFD3] rounded-full text-[#4D2A00] placeholder:text-[#A39585] transition-all focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/15 focus:border-[#4D2A00]"
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-[#EF4444] mt-1.5 pl-4">{form.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    aria-label="Password"
                    placeholder="Password"
                    {...form.register('password')}
                    className="w-full h-12 pl-5 pr-12 text-sm bg-white border border-[#E8DFD3] rounded-full text-[#4D2A00] placeholder:text-[#A39585] transition-all focus:outline-none focus:ring-2 focus:ring-[#4D2A00]/15 focus:border-[#4D2A00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-full text-[#7A6A58] hover:text-[#4D2A00] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-xs text-[#EF4444] mt-1.5 pl-4">{form.formState.errors.password.message}</p>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-full bg-gradient-to-r from-[#4D2A00] via-[#663A06] to-[#8C5A1E] hover:from-[#3A1F00] hover:to-[#663A06] text-[#FDFBF7] text-sm font-semibold shadow-[0_10px_24px_rgba(77,42,0,0.24)] active:scale-[0.985] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Minimal Footer */}
          <div className="flex items-center justify-between text-[11px] text-[#7A6A58] pt-4">
            <span>© 2027 Logfly</span>
            <span>Asia/Kolkata (IST)</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
