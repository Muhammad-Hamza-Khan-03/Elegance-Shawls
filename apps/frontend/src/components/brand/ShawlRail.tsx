'use client';

import Link from 'next/link';
import { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { WovenSwatch, shawlWeave } from './WovenSwatch';

// Shawls hanging from a rail, one per colourway. Each is a link that searches the collection for that colour.
const SHAWLS = [
  { name: 'Navy', body: '#1f2a55', shade: '#2c3a72', accent: '#a8323a', accent2: '#c48a2c', length: 330 },
  { name: 'Maroon', body: '#7e2430', shade: '#922c38', accent: '#c48a2c', accent2: '#f4f3ef', length: 390 },
  { name: 'Ivory', body: '#ece6d8', shade: '#ddd4c1', accent: '#a8323a', accent2: '#1f2a55', length: 350 },
  { name: 'Mustard', body: '#c48a2c', shade: '#b37a22', accent: '#1f2a55', accent2: '#7e2430', length: 410 },
  { name: 'Black', body: '#26262c', shade: '#34343b', accent: '#ece6d8', accent2: '#a8323a', length: 340 },
  { name: 'Pink', body: '#c98a8a', shade: '#b87a7b', accent: '#ece6d8', accent2: '#1f2a55', length: 380 },
  { name: 'Green', body: '#5a5f36', shade: '#686d40', accent: '#c48a2c', accent2: '#ece6d8', length: 360 },
];

const THREAD = 7;

export function ShawlRail() {
  const reduce = useReducedMotion();

  return (
    <div className="relative">
      {/* The rail itself: a turned wooden rod with end caps. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-3 rounded-full bg-[linear-gradient(180deg,#8a6a43,#5c4128_60%,#3e2b1a)] shadow-[0_6px_14px_-6px_rgba(0,0,0,0.5)]" />
      <div aria-hidden="true" className="absolute -left-1.5 top-[-5px] z-10 size-[22px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#a98458,#4a3320)]" />
      <div aria-hidden="true" className="absolute -right-1.5 top-[-5px] z-10 size-[22px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#a98458,#4a3320)]" />

      <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-10 pt-1.5 sm:mx-0 sm:gap-4 sm:overflow-visible sm:px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SHAWLS.map((shawl, index) => {
          const rows = Math.ceil(shawl.length / THREAD) + 2;
          return (
            <motion.li
              key={shawl.name}
              className="min-w-[38%] flex-1 snap-start sm:min-w-0"
              initial={reduce ? false : { y: -60, opacity: 0, rotate: index % 2 ? 2 : -2 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 11, mass: 0.9, delay: reduce ? 0 : 0.25 + index * 0.08 }}
              style={{ transformOrigin: '50% 0%' }}
            >
              <Link href={`/products?q=${shawl.name.toLowerCase()}`} aria-label={`Browse ${shawl.name.toLowerCase()} pieces`} className="group block rounded-md focus-visible:outline-offset-8">
                <motion.div
                  whileHover={reduce ? undefined : { rotate: index % 2 ? 1.6 : -1.6, y: 6 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                  style={{ transformOrigin: '50% 0%' }}
                  className="relative"
                >
                  {/* Hanging ring on the rail. */}
                  <span aria-hidden="true" className="absolute left-1/2 top-[-9px] z-20 h-4 w-6 -translate-x-1/2 rounded-full border-2 border-[#6b4f31]" />
                  <div className="relative overflow-hidden [filter:drop-shadow(0_18px_18px_rgba(31,42,85,0.28))] transition-[filter] duration-300 group-hover:[filter:drop-shadow(0_26px_24px_rgba(31,42,85,0.36))]">
                    <WovenSwatch
                      weave={shawlWeave(shawl.body, shawl.shade, shawl.accent, shawl.accent2, rows)}
                      thread={THREAD}
                      fringe={30}
                      style={{ '--h': `${shawl.length + 30}px`, '--hm': `${Math.round(shawl.length * 0.62) + 30}px` } as CSSProperties}
                      className="h-[var(--hm)] sm:h-[var(--h)]"
                    />
                    {/* Folds: soft vertical light and shade, as cloth falls from a rail. */}
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bottom-[30px] bg-[repeating-linear-gradient(90deg,rgba(0,0,0,0.22)_0%,rgba(255,255,255,0.12)_10%,rgba(0,0,0,0.04)_17%,rgba(0,0,0,0.22)_26%)] opacity-70 mix-blend-multiply" />
                    {/* The part folded over the rail. */}
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-[linear-gradient(180deg,rgba(0,0,0,0.38),transparent)]" />
                  </div>
                </motion.div>
                <span className="mt-3 block text-center text-sm font-medium text-muted-ink transition-colors group-hover:text-ink">{shawl.name}</span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
