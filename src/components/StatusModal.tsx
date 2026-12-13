import React from 'react';
import type { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onContinueEndless: () => void;
  onReturnTitle: () => void;
}

function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  onResume,
  onRestart,
  onContinueEndless,
  onReturnTitle,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'gameover' && hud.outcome === 'victory';

  const heading = isPaused
    ? 'Shift Paused'
    : isVictory
      ? 'Daily Route Complete'
      : 'Out of Fuel';

  const subtitle = isPaused
    ? 'Take a breather beside the pine ridge.'
    : isVictory
      ? 'Every cabin in Pinecrest Valley received its winter parcel on time.'
      : 'Your kei truck sputtered to a stop in the snow before reaching the depot pump.';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(13, 21, 31, 0.72)' }}
      data-testid="status-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-md rounded-xl p-6 sm:p-7 border border-[#f5efe6]/18 shadow-2xl"
        style={{ backgroundColor: '#1b2838' }}
      >
        <h2
          id="modal-title"
          className="font-display text-2xl sm:text-3xl font-bold text-[#f5efe6]"
        >
          {heading}
        </h2>
        <p className="mt-2 text-sm text-[#b9cbe0] leading-relaxed">{subtitle}</p>

        {/* 3 Tabular Stat Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-[#141f2c] px-3 py-2.5 border border-[#f5efe6]/10">
            <div className="text-[11px] uppercase tracking-wider text-[#8fa7bf]">
              Earnings
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#fbbf24] font-mono-tabular">
              ${hud.earnings}
            </div>
          </div>

          <div className="rounded-lg bg-[#141f2c] px-3 py-2.5 border border-[#f5efe6]/10">
            <div className="text-[11px] uppercase tracking-wider text-[#8fa7bf]">
              Deliveries
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#f5efe6] font-mono-tabular">
              {hud.deliveriesCompleted}/{hud.shiftGoal}
            </div>
          </div>

          <div className="rounded-lg bg-[#141f2c] px-3 py-2.5 border border-[#f5efe6]/10">
            <div className="text-[11px] uppercase tracking-wider text-[#8fa7bf]">
              Time
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#f5efe6] font-mono-tabular">
              {formatTime(hud.elapsedSeconds)}
            </div>
          </div>
        </div>

        {/* Modal Primary & Secondary Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="flex-1 px-5 py-2.5 rounded-lg bg-[#d97706] hover:bg-[#ea8a15] text-[#fffaf2] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume Shift
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 px-5 py-2.5 rounded-lg bg-[#d97706] hover:bg-[#ea8a15] text-[#fffaf2] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {isVictory ? 'New Shift' : 'Try Again'}
            </button>
          )}

          {isVictory && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="px-4 py-2.5 rounded-lg bg-[#27394f] hover:bg-[#314761] text-[#f5efe6] font-medium text-sm border border-[#f5efe6]/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Keep Driving
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onRestart}
              className="px-4 py-2.5 rounded-lg bg-[#27394f] hover:bg-[#314761] text-[#f5efe6] font-medium text-sm border border-[#f5efe6]/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Restart
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="px-4 py-2.5 rounded-lg bg-transparent hover:bg-[#27394f] text-[#b9cbe0] font-medium text-sm border border-[#f5efe6]/12 transition-colors cursor-pointer whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
