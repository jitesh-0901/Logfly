import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-gradient-to-b from-[#5E3606] to-[#4D2A00] text-[#FDFBF7] hover:from-[#4D2A00] hover:to-[#331B00] shadow-xs border border-transparent',
  secondary: 'bg-[#F5EFE6] text-[#4D2A00] hover:bg-[#EBE2D5] border border-transparent',
  outline: 'bg-white text-[#4D2A00] border border-[#E8DFD3] hover:bg-[#FDFBF7] hover:border-[#D6C9B8]',
  ghost: 'bg-transparent text-[#7A6A58] hover:text-[#4D2A00] hover:bg-[#F5EFE6] border border-transparent',
  danger: 'bg-[#EF4444] text-white hover:bg-[#DC2626] shadow-xs border border-transparent',
  success: 'bg-[#16A34A] text-white hover:bg-[#15803D] shadow-xs border border-transparent',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9.5 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, icon, children, className = '', disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : icon}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
