// A band of words that scrolls slowly sideways. The second copy exists only to make the loop seamless, so it is hidden
// from screen readers; the animation stops for people who ask their device to reduce motion.
export function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-10 pr-10 motion-safe:animate-[marquee_38s_linear_infinite] group-hover:[animation-play-state:paused]">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-10 whitespace-nowrap">
          <span>{item}</span>
          <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="shrink-0 fill-current opacity-60"><path d="M5 0 10 5 5 10 0 5Z" /></svg>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`group flex overflow-hidden ${className}`}>
      {row(false)}
      {row(true)}
    </div>
  );
}
