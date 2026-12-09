import type { BranchId } from '../types/aegis';

export function BranchInsignia({
  branch,
  className = 'w-7 h-7',
}: {
  branch: BranchId | 'JOINT';
  className?: string;
}) {
  switch (branch) {
    case 'ARMY':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <rect x="4" y="4" width="24" height="24" rx="5" />
          <path d="M10 15l6-5 6 5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 21l6-5 6 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'NAVY':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="12" />
          <circle cx="16" cy="10" r="2" />
          <path d="M16 12v11M12 15h8M10 19c1.2 3 3.4 4.5 6 4.5s4.8-1.5 6-4.5" strokeLinecap="round" />
        </svg>
      );
    case 'RAF':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="6" />
          <circle cx="16" cy="16" r="2.2" fill="currentColor" />
          <path d="M3 14h6.5M3 18h6.5M22.5 14H29M22.5 18H29" strokeLinecap="round" />
        </svg>
      );
    case 'CYBER':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <polygon points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5" />
          <rect x="12" y="12" width="8" height="8" rx="1.5" />
          <path d="M16 8v4M16 20v4M8 16h4M20 16h4" strokeLinecap="round" />
        </svg>
      );
    case 'SPACE':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <ellipse cx="16" cy="16" rx="12" ry="5.5" transform="rotate(-24 16 16)" />
          <path d="M16 8l4 13-4-2.5L12 21l4-13z" strokeLinejoin="round" />
          <circle cx="24" cy="10" r="1.8" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="11" />
          <polygon points="16,8 23,21 9,21" strokeLinejoin="round" />
        </svg>
      );
  }
}
