import { Link } from 'react-router-dom';

export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#142624" />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#4BB6AD" strokeWidth="1.5" />
      <path d="M9.5 20.5 13.4 16l3.1 2.1 6-7" fill="none" stroke="#91D9D2" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22.5" cy="11" r="2.4" fill="#E0A84B" stroke="#142624" strokeWidth="1.2" />
    </svg>
  );
}

export default function Logo({ to = '/', className = '' }) {
  return (
    <Link to={to} aria-label="ZedBiz Lens home" className={`inline-flex items-center gap-2.5 rounded-md focus-ring ${className}`}>
      <LogoMark />
      <span className="text-[17px] font-extrabold tracking-tight text-ink">
        ZedBiz <span className="font-semibold text-brand">Lens</span>
      </span>
    </Link>
  );
}
