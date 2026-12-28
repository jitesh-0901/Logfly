import { type ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'blue' | 'violet' | 'teal' | 'success' | 'warning' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  blue: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
  violet: 'bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE]',
  teal: 'bg-[#F0FDFA] text-[#0D9488] border-[#99F6E4]',
  success: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
  warning: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
