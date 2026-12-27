'use client';

interface FanaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
}

export function FanaLogo({
  size = 'md',
  showText = true,
  subtitle,
}: FanaLogoProps) {
  const boxSize =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const textSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${boxSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#0EA5E9" />
        <path
          d="M18 16C18 13.7909 19.7909 12 22 12H42C44.2091 12 46 13.7909 46 16V49L40.5 45.5L35 49L29.5 45.5L24 49L18 45.5V16Z"
          fill="#FFFFFF"
        />
        <path
          d="M25 22H39M25 29H35M25 36H31"
          stroke="#0284C7"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle
          cx="45"
          cy="19"
          r="7"
          fill="#FF6B6B"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
      </svg>

      {showText && (
        <div className="min-w-0 leading-tight">
          <p className={`${textSize} font-extrabold tracking-tight text-slate-800`}>
            Fana<span className="text-[#0284C7]">POS</span>
          </p>
          {subtitle && (
            <p className="truncate text-[11px] font-medium text-slate-500">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
