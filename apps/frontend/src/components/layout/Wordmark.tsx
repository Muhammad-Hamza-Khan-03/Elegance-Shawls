// The Elegance Shawls wordmark: the name set in Gloock, with a short fringe under "Shawls" as the brand's one ornament.
export function Wordmark({ tone = 'ink' }: { tone?: 'ink' | 'light' }) {
  const color = tone === 'ink' ? 'text-ink' : 'text-white';
  const fringe = tone === 'ink' ? '#a8323a' : 'rgba(255,255,255,0.6)';
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-heading leading-none ${color}`}>
      <span className="text-[1.6rem] tracking-[-0.02em]">Elegance</span>
      <span className="relative font-sans text-[0.95rem] font-medium tracking-[0.02em] opacity-75">
        Shawls
        <span
          aria-hidden="true"
          className="absolute -bottom-[7px] left-0 right-0 h-[5px]"
          style={{ background: `repeating-linear-gradient(90deg, ${fringe} 0 1px, transparent 1px 3.5px)` }}
        />
      </span>
    </span>
  );
}
