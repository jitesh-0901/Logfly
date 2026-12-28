export function BrandLogo({
  collapsed = false,
  size = 'md',
}: {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSizes = {
    sm: 'h-8 w-8 text-sm rounded-lg',
    md: 'h-9 w-9 text-base rounded-xl',
    lg: 'h-10 w-10 text-lg rounded-xl',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0 select-none">
      <div
        className={`${iconSizes[size]} bg-[#2563EB] flex items-center justify-center text-white font-extrabold shrink-0 shadow-xs`}
      >
        L
      </div>
      {!collapsed && (
        <span
          className={`${textSizes[size]} font-extrabold tracking-[-0.03em] text-[#172033] leading-none`}
        >
          Logfly
        </span>
      )}
    </div>
  );
}
