interface PortalBrandLogoProps {
  className?: string;
}

export function PortalBrandLogo({ className = '' }: PortalBrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-blue-700"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M8 16V10.5C8 8.567 9.567 7 11.5 7H12.5C14.433 7 16 8.567 16 10.5V16"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12.5" r="1.25" fill="currentColor" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
        Mi Portal
      </span>
    </span>
  );
}
