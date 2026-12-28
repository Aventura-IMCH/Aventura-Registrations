export function OrnamentalDivider({ className = '' }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#cfa049]/35 to-[#cfa049]/15" />
      <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#cfa049]/75 shrink-0">
        <path d="M5 0L6.3 3.7L10 5L6.3 6.3L5 10L3.7 6.3L0 5L3.7 3.7Z" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#cfa049]/35 to-[#cfa049]/15" />
    </div>
  );
}

export function DiamondPip({ className = 'text-[#cfa049]' }) {
  return (
    <svg width="8" height="8" viewBox="0 0 10 10" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M5 0L6.4 3.6L10 5L6.4 6.4L5 10L3.6 6.4L0 5L3.6 3.6Z" fill="currentColor" />
    </svg>
  );
}
