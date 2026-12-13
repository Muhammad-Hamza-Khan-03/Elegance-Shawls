import { CSSProperties } from 'react';

// A small piece of plain-weave cloth drawn with CSS: vertical warp threads, and weft rows that pass over and under them.
// With `animate`, each weft row is drawn across in turn, alternating sides, like a shuttle passing through the loom.

const INK = '#1f2a55';
const MADDER = '#a8323a';
const COTTON = '#f4f3ef';
const FOLD = '#e3dfd4';
const SAFFRON = '#c48a2c';
const DUSK = '#3a4675';

export type SwatchPattern = 'hero' | 'shawls' | 'stoles' | 'scarves';

export type Weave = { warp: string[]; weft: string[] };

// A plain shawl in one colourway: a body of two close shades, and a woven border of two accent colours near the end.
export const shawlWeave = (body: string, shade: string, accent: string, accent2: string, rows: number): Weave => {
  const border = [accent, accent, body, accent2, body, accent, accent];
  const bodyRows = Array.from({ length: Math.max(0, rows - border.length - 2) }, (_, index) => (index % 3 === 2 ? shade : body));
  return { warp: [body, shade, body, body, shade, body, body, body], weft: [...bodyRows, ...border, body, body] };
};

const repeat = (pattern: string[], length: number) => Array.from({ length }, (_, index) => pattern[index % pattern.length]);

const WEAVES: Record<SwatchPattern, (rows: number) => Weave> = {
  // A winter shawl: a quiet indigo body, and a woven border of madder and saffron just above the fringe.
  hero: (rows) => {
    const border = [MADDER, MADDER, INK, SAFFRON, INK, MADDER, MADDER, MADDER, INK, SAFFRON, INK, MADDER, MADDER];
    const body = repeat([INK, INK, DUSK], Math.max(0, rows - border.length - 3));
    return { warp: [INK, INK, DUSK, INK, INK, INK, DUSK, INK, MADDER], weft: [...body, ...border, INK, INK, INK] };
  },
  shawls: (rows) => ({
    warp: [INK, INK, DUSK, INK, MADDER, INK],
    weft: repeat([INK, DUSK, INK, MADDER, INK, INK, COTTON, INK], rows),
  }),
  stoles: (rows) => ({
    warp: [COTTON, FOLD, COTTON, COTTON, MADDER, COTTON, FOLD],
    weft: repeat([COTTON, FOLD, COTTON, COTTON, SAFFRON, COTTON, FOLD, COTTON], rows),
  }),
  scarves: (rows) => ({
    warp: [MADDER, MADDER, MADDER, COTTON, COTTON, COTTON],
    weft: repeat([MADDER, MADDER, MADDER, COTTON, COTTON, COTTON], rows),
  }),
};

// Shading inside one thread so it reads as round yarn rather than a flat stripe.
const THREAD_SHADE = 'linear-gradient(to bottom, rgba(255,255,255,0.16), rgba(255,255,255,0) 45%, rgba(0,0,0,0.22))';

export function WovenSwatch({
  pattern,
  weave,
  rows = 24,
  thread = 10,
  animate = false,
  stagger = 30,
  fringe = 0,
  className = '',
  style,
}: {
  pattern?: SwatchPattern;
  weave?: Weave;
  rows?: number;
  thread?: number;
  animate?: boolean;
  stagger?: number;
  fringe?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { warp, weft } = weave ?? WEAVES[pattern ?? 'hero'](rows);
  const period = warp.length * thread;
  const warpStops = warp.map((color, index) => `${color} ${index * thread}px ${(index + 1) * thread}px`).join(', ');

  const fringeDelay = 120 + Math.min(rows, 30) * stagger;

  return (
    <div aria-hidden="true" className={`flex flex-col ${className}`} style={style}>
      <div
        className="relative isolate min-h-0 flex-1 overflow-hidden"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0 1px, transparent 1px ${thread - 1}px, rgba(0,0,0,0.28) ${thread - 1}px ${thread}px), repeating-linear-gradient(90deg, ${warpStops})`,
          backgroundSize: `${thread}px 100%, ${period}px 100%`,
        }}
      >
        <div className="flex h-full flex-col justify-end">
          {weft.map((color, index) => {
            const fromLeft = index % 2 === 0;
            const mask = `repeating-linear-gradient(90deg, #000 0 ${thread}px, transparent ${thread}px ${thread * 2}px)`;
            return (
              <div
                key={index}
                className={animate ? 'motion-safe:animate-weave' : undefined}
                style={{
                  flex: `0 0 ${thread}px`,
                  backgroundColor: color,
                  backgroundImage: THREAD_SHADE,
                  WebkitMaskImage: mask,
                  maskImage: mask,
                  WebkitMaskPosition: fromLeft ? '0 0' : `${thread}px 0`,
                  maskPosition: fromLeft ? '0 0' : `${thread}px 0`,
                  transformOrigin: fromLeft ? 'left center' : 'right center',
                  animationDelay: animate ? `${120 + index * stagger}ms` : undefined,
                }}
              />
            );
          })}
        </div>
        {/* Soft light across the cloth, so it reads as fabric with a little drape. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_10%,rgba(255,255,255,0.18),transparent_55%),linear-gradient(180deg,transparent_60%,rgba(0,0,0,0.18))]" />
      </div>
      {fringe > 0 ? (
        // The warp threads left loose past the last weft row: the fringe.
        <div
          className={animate ? 'origin-top motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-3 motion-safe:fill-mode-both motion-safe:duration-700' : undefined}
          style={{
            height: fringe,
            animationDelay: animate ? `${fringeDelay}ms` : undefined,
            backgroundImage: `repeating-linear-gradient(90deg, ${warpStops})`,
            backgroundSize: `${period}px 100%`,
            WebkitMaskImage: `repeating-linear-gradient(90deg, transparent 0 ${thread * 0.3}px, #000 ${thread * 0.3}px ${thread * 0.7}px, transparent ${thread * 0.7}px ${thread}px), linear-gradient(#000 40%, transparent)`,
            maskImage: `repeating-linear-gradient(90deg, transparent 0 ${thread * 0.3}px, #000 ${thread * 0.3}px ${thread * 0.7}px, transparent ${thread * 0.7}px ${thread}px), linear-gradient(#000 40%, transparent)`,
            WebkitMaskComposite: 'source-in',
            maskComposite: 'intersect',
          }}
        />
      ) : null}
    </div>
  );
}
