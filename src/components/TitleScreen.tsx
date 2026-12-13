import React from 'react';

interface TitleScreenProps {
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 lg:p-14"
      data-testid="title-screen"
    >
      {/* Subtle left-side contrast scrim so typography reads crisply over snow/sky */}
      <div
        aria-hidden="true"
        className="fixed inset-y-0 left-0 w-full sm:w-3/5 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(16, 25, 38, 0.86) 0%, rgba(16, 25, 38, 0.56) 58%, rgba(16, 25, 38, 0) 100%)',
        }}
      />

      {/* Top-left Brand Emblem & Action */}
      <div className="relative z-10 max-w-md pt-4 sm:pt-8 pointer-events-auto">
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="mb-5"
        >
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="12"
            fill="#1f2f42"
            stroke="#f59e0b"
            strokeWidth="2"
          />
          {/* Layered winter pine & road motif */}
          <path d="M32 13L43 28H21L32 13Z" fill="#f5efe6" />
          <path d="M32 21L46 38H18L32 21Z" fill="#a8c7dc" />
          <path
            d="M15 47C22 42 42 42 49 47"
            stroke="#f59e0b"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="48" cy="18" r="3" fill="#f59e0b" />
        </svg>

        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#f5efe6] leading-[1.08] [text-wrap:balance]">
          Frostpine Delivery Co.
        </h1>

        <p className="mt-4 text-base text-[#c9d7e6] leading-relaxed max-w-sm">
          Balance towering stacks of slippery winter cargo over steep zigzag ridges—or hop out as your cat driver to rescue fallen crates.
        </p>

        <div className="mt-7 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-6 py-3 rounded-lg bg-[#d97706] hover:bg-[#ea8a15] active:translate-y-px text-[#fffaf2] font-semibold text-base tracking-tight shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbbf24] cursor-pointer whitespace-nowrap shrink-0"
          >
            Start Shift
          </button>
          <span className="text-xs text-[#9db4c9] font-mono-tabular">
            5 Stops · Pinecrest Valley
          </span>
        </div>
      </div>

      {/* Bottom flat borderless control hint line */}
      <div className="relative z-10 text-xs sm:text-sm text-[#c4d4e4] tracking-wide">
        <span>WASD / Arrows Drive</span>
        <span aria-hidden="true" className="mx-2 text-[#738ca3]">·</span>
        <span>Space Handbrake / Jump</span>
        <span aria-hidden="true" className="mx-2 text-[#738ca3]">·</span>
        <span>E Step Out (Cat)</span>
        <span aria-hidden="true" className="mx-2 text-[#738ca3]">·</span>
        <span>H Headlights</span>
        <span aria-hidden="true" className="mx-2 text-[#738ca3]">·</span>
        <span>N Music</span>
        <span aria-hidden="true" className="mx-2 text-[#738ca3]">·</span>
        <span>Esc Pause</span>
      </div>
    </div>
  );
};
