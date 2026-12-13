// Wordmark with a leaf mark. `tone` picks the colours for light or dark backgrounds.
export function Logo({ tone = 'dark', className = '' }: { tone?: 'dark' | 'light'; className?: string }) {
  const ink = tone === 'dark' ? '#0b2b26' : '#ffffff';
  const leaf = tone === 'dark' ? '#8a3f4a' : '#d9e6df';
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 48 40" className="h-9 w-11 shrink-0">
        <path d="M3 33C12 10 30 3 46 6 38 8 30 14 26 22c-4 8-12 13-23 11Z" fill={leaf} />
        <path d="M6 31c10-9 20-15 34-21" stroke={tone === 'dark' ? '#ffffff' : '#0b2b26'} strokeWidth="1.2" fill="none" opacity=".7" />
      </svg>
      <span className="flex flex-col leading-none" style={{ color: ink }}>
        <span className="text-[26px] font-medium tracking-[0.22em]">ELEGANCE</span>
        <span className="mt-1.5 flex items-center gap-2 text-[8px] tracking-[0.32em] opacity-80"><span className="h-px flex-1 bg-current opacity-60" />SHAWLS STORE<span className="h-px flex-1 bg-current opacity-60" /></span>
      </span>
    </span>
  );
}
