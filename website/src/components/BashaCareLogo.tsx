interface LogoProps {
  className?: string;
}

export function BashaCareLogo({ className = 'w-7 h-7' }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#007AFF" />
      <path
        d="M32 10L50 17.5V31.5C50 42.6 42.3 51.9 32 54.5C21.7 51.9 14 42.6 14 31.5V17.5L32 10Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M23 43V25.5L32 20L41 25.5V43"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="27" y="28.5" width="3.5" height="3.5" rx="0.75" fill="#FFFFFF" />
      <rect x="33.5" y="28.5" width="3.5" height="3.5" rx="0.75" fill="#FFFFFF" />
      <path
        d="M29.5 43V36.5H34.5V43"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
