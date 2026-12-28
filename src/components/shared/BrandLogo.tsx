export function BrandLogo({
  collapsed = false,
  size = 'md',
  inverted = false,
}: {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}) {
  const iconSizes = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-10 w-10',
  };

  const textSizes = {
    sm: 'text-[17px]',
    md: 'text-[20px]',
    lg: 'text-[26px]',
  };

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSizes[size]} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="11"
          fill={inverted ? '#FDFBF7' : '#4D2A00'}
        />
        <path
          d="M12 10.5C12 9.67 12.67 9 13.5 9H16C16.83 9 17.5 9.67 17.5 10.5V23.5H27.5C28.33 23.5 29 24.17 29 25V27.5C29 28.33 28.33 29 27.5 29H13.5C12.67 29 12 28.33 12 27.5V10.5Z"
          fill={inverted ? '#4D2A00' : '#FDFBF7'}
        />
        <path
          d="M21 15.5L28.5 10.5L25.5 18.5L21 15.5Z"
          fill={inverted ? '#8C5A1E' : '#E8DFD3'}
        />
      </svg>
      {!collapsed && (
        <span
          className={`${textSizes[size]} font-brand font-extrabold tracking-[-0.035em] ${
            inverted ? 'text-[#FDFBF7]' : 'text-[#4D2A00]'
          } leading-none`}
        >
          Logfly
        </span>
      )}
    </div>
  );
}
