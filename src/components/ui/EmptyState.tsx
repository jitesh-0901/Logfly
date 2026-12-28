import { type ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-[#E2E8F0] rounded-xl bg-[#F8FAFC]/60">
      <div className="h-12 w-12 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#64748B] shadow-2xs mb-3">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-[#172033]">{title}</h4>
      <p className="text-xs text-[#64748B] max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
