import React, { useEffect, useRef } from 'react';
import type { HudSnapshot, InputState } from '../game/types';
import {
  CAT_STATIONS,
  FROZEN_POND,
  ROAD_LOOP_POINTS,
  ROAD_SPUR_PATHS,
  STOPS,
  WORLD_RADIUS,
} from '../game/world';

interface GameHUDProps {
  hud: HudSnapshot;
  onToggleDriverMode: () => void;
  onToggleHeadlights: () => void;
  onCycleCamera: () => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onHonkHorn: () => void;
  onResetTruck: () => void;
  onPause: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onToggleDriverMode,
  onToggleHeadlights,
  onCycleCamera,
  onToggleMusic,
  onToggleMute,
  onHonkHorn,
  onResetTruck,
  onPause,
  onTouchInput,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = (size * 0.44) / (WORLD_RADIUS * 0.85);

    const toMapX = (wx: number) => half - wx * scale;
    const toMapY = (wz: number) => half - wz * scale;

    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#172332';
    ctx.fillRect(0, 0, size, size);

    // Frozen pond
    ctx.fillStyle = '#3a6a8a';
    ctx.beginPath();
    ctx.ellipse(
      toMapX(FROZEN_POND.x),
      toMapY(FROZEN_POND.z),
      FROZEN_POND.rx * scale,
      FROZEN_POND.rz * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Base road network
    ctx.strokeStyle = '#566578';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ROAD_LOOP_POINTS.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(toMapX(p.x), toMapY(p.z));
      else ctx.lineTo(toMapX(p.x), toMapY(p.z));
    });
    ctx.closePath();
    ctx.stroke();

    for (const spur of ROAD_SPUR_PATHS) {
      ctx.beginPath();
      spur.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toMapX(p.x), toMapY(p.z));
        else ctx.lineTo(toMapX(p.x), toMapY(p.z));
      });
      ctx.stroke();
    }

    // Highlighted lane-following navigation path!
    if (hud.routePoints.length >= 2) {
      ctx.save();
      ctx.strokeStyle =
        hud.activeOrder?.status === 'to_dropoff' ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      hud.routePoints.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toMapX(p.x), toMapY(p.z));
        else ctx.lineTo(toMapX(p.x), toMapY(p.z));
      });
      ctx.stroke();
      ctx.restore();
    }

    const activeStopId = hud.activeOrder
      ? hud.activeOrder.status === 'to_pickup'
        ? hud.activeOrder.pickupStopId
        : hud.activeOrder.dropoffStopId
      : null;

    for (const stop of STOPS) {
      const sx = toMapX(stop.x);
      const sy = toMapY(stop.z);
      const isTarget = stop.id === activeStopId;

      if (isTarget) {
        ctx.fillStyle =
          hud.activeOrder?.status === 'to_dropoff' ? '#34d399' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fffaf2';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = stop.hasFuelPump ? '#60a5fa' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(sx, sy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cozy Cat Rest Dens (Eat, Drink & Sleep)
    for (const station of CAT_STATIONS) {
      const cx = toMapX(station.x);
      const cy = toMapY(station.z);
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#fffaf2';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.2);
      ctx.lineTo(cx + 3.8, cy - 0.5);
      ctx.lineTo(cx + 3.2, cy + 3.8);
      ctx.lineTo(cx - 3.2, cy + 3.8);
      ctx.lineTo(cx - 3.8, cy - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Parked truck marker if cat stepped out
    if (hud.driverMode === 'cat') {
      ctx.fillStyle = '#c94a3f';
      ctx.fillRect(toMapX(hud.truckX) - 3, toMapY(hud.truckZ) - 3, 6, 6);
    }

    // Active player arrow (cat or truck)
    const px = toMapX(hud.playerX);
    const py = toMapY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = hud.driverMode === 'cat' ? '#fbbf24' : '#e05348';
    ctx.strokeStyle = '#f5efe6';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [
    hud.playerX,
    hud.playerZ,
    hud.playerHeading,
    hud.truckX,
    hud.truckZ,
    hud.driverMode,
    hud.activeOrder,
    hud.routePoints,
  ]);

  const isPickup = hud.activeOrder?.status === 'to_pickup';
  const compassDeg = Math.round((hud.targetAngleRad * 180) / Math.PI);
  const lowFuel = hud.fuel <= 22;
  const highCargoRisk = hud.cargoRisk >= 68;

  const surfaceLabel =
    hud.driverMode === 'cat'
      ? hud.catCarryingCrate
        ? 'Cat · Carrying Crate'
        : 'Cat on Foot'
      : hud.surface === 'road'
        ? 'Cleared Road'
        : hud.surface === 'ice'
          ? 'Frozen Pond'
          : 'Deep Snow';

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5"
      data-testid="game-hud"
    >
      {/* Top Row: Active Delivery Dispatch (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Delivery Dispatch & Cargo Integrity */}
        <div
          className="pointer-events-auto rounded-lg px-4 py-3 border border-[#f5efe6]/15 shadow-lg max-w-xs sm:max-w-sm"
          style={{ backgroundColor: 'rgba(20, 30, 44, 0.90)' }}
        >
          <div className="flex items-center justify-between gap-3 text-xs text-[#a5b9ce] font-mono-tabular">
            <span>
              Shift{' '}
              <strong className="text-[#f5efe6] font-semibold" data-testid="hud-deliveries">
                {hud.deliveriesCompleted}/{hud.shiftGoal}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#fbbf24] font-semibold" data-testid="hud-earnings">
              ${hud.earnings}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.driverMode === 'cat' ? 'Cat' : 'Truck'}</span>
          </div>

          {hud.activeOrder ? (
            <div className="mt-2 pt-2 border-t border-[#f5efe6]/10">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-md flex items-center justify-center shrink-0 border border-[#f5efe6]/15"
                  style={{
                    backgroundColor: isPickup
                      ? 'rgba(245, 158, 11, 0.16)'
                      : 'rgba(52, 211, 153, 0.16)',
                  }}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    style={{
                      transform: `rotate(${-compassDeg}deg)`,
                      transition: 'transform 120ms linear',
                    }}
                  >
                    <path
                      d="M12 3L18.5 19L12 15.5L5.5 19L12 3Z"
                      fill={isPickup ? '#f59e0b' : '#34d399'}
                      stroke="#111a26"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-semibold">
                    <span className={isPickup ? 'text-[#fbbf24]' : 'text-[#34d399]'}>
                      {isPickup ? 'Pick Up Stack' : 'Deliver Stack'}
                    </span>
                    <span aria-hidden="true" className="text-[#647b93]">·</span>
                    <span className="text-[#f5efe6] font-mono-tabular" data-testid="hud-distance">
                      {hud.targetDistance} m
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#f5efe6] truncate">
                    {hud.targetName}
                  </div>
                  <div className="text-xs text-[#b5c7d9] truncate">
                    {hud.activeOrder.cargoName} · +${hud.activeOrder.reward}
                  </div>
                </div>
              </div>

              {/* Slippery Tall Cargo Integrity Meter */}
              {!isPickup && hud.cargoTotal > 0 && (
                <div className="mt-2.5 pt-2 border-t border-[#f5efe6]/10">
                  <div className="flex items-center justify-between text-[11px] text-[#c4d5e6] mb-1">
                    <span>
                      Stack{' '}
                      <strong
                        className="text-[#f5efe6] font-mono-tabular"
                        data-testid="hud-cargo-intact"
                      >
                        {hud.cargoIntact}/{hud.cargoTotal}
                      </strong>{' '}
                      Crates
                    </span>
                    <span
                      className={`font-mono-tabular ${highCargoRisk ? 'text-[#f87171] font-semibold' : 'text-[#9db4c9]'}`}
                    >
                      {highCargoRisk ? `Tipping ${hud.cargoRisk}%` : `Sway ${hud.cargoRisk}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#2a3b4f] overflow-hidden">
                    <div
                      className="h-full transition-all duration-100"
                      style={{
                        width: `${Math.min(100, Math.max(6, hud.cargoRisk))}%`,
                        backgroundColor: highCargoRisk ? '#ef4444' : '#34d399',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-2 text-sm text-[#b5c7d9]">
              Free roam · Refuel at Pinecrest Depot
            </div>
          )}

          {/* Cat Hunger, Thirst & Sleep Vitals */}
          <div className="mt-2 pt-2 border-t border-[#f5efe6]/10">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#9db4c9] mb-1.5">
              <span>Cat Vitals</span>
              {hud.catCareAction ? (
                <span
                  className="font-semibold text-[#fbbf24]"
                  data-testid="hud-cat-care"
                >
                  {hud.catCareAction === 'eat'
                    ? 'Eating Kibble'
                    : hud.catCareAction === 'drink'
                      ? 'Drinking Water'
                      : 'Sleeping on Bed'}
                </span>
              ) : (
                <span className="text-[#8099b2]">Den: Eat · Drink · Nap</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="flex items-center justify-between text-[10px] text-[#d6e2ee] mb-0.5">
                  <span>Food</span>
                  <span
                    className={`font-mono-tabular ${hud.catHunger <= 22 ? 'text-[#f87171] font-semibold' : ''}`}
                    data-testid="hud-cat-hunger"
                  >
                    {hud.catHunger}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#2a3b4f] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.catHunger))}%`,
                      backgroundColor: hud.catHunger <= 22 ? '#ef4444' : '#f59e0b',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] text-[#d6e2ee] mb-0.5">
                  <span>Water</span>
                  <span
                    className={`font-mono-tabular ${hud.catThirst <= 22 ? 'text-[#f87171] font-semibold' : ''}`}
                    data-testid="hud-cat-thirst"
                  >
                    {hud.catThirst}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#2a3b4f] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.catThirst))}%`,
                      backgroundColor: hud.catThirst <= 22 ? '#ef4444' : '#38bdf8',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] text-[#d6e2ee] mb-0.5">
                  <span>Sleep</span>
                  <span
                    className={`font-mono-tabular ${hud.catEnergy <= 22 ? 'text-[#f87171] font-semibold' : ''}`}
                    data-testid="hud-cat-energy"
                  >
                    {hud.catEnergy}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#2a3b4f] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.catEnergy))}%`,
                      backgroundColor: hud.catEnergy <= 22 ? '#ef4444' : '#a78bfa',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Icon Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Step Out / Hop In as Cat Driver [E] */}
          <button
            type="button"
            tabIndex={-1}
            title={hud.driverMode === 'truck' ? 'Step Out as Cat (E)' : 'Hop Into Truck (E)'}
            aria-label={hud.driverMode === 'truck' ? 'Step Out as Cat' : 'Enter Truck'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDriverMode();
            }}
            className="w-8 h-8 sm:w-auto sm:px-3 sm:h-10 rounded-lg border border-[#f5efe6]/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs font-semibold"
            style={{
              backgroundColor:
                hud.driverMode === 'cat'
                  ? 'rgba(217, 119, 6, 0.90)'
                  : 'rgba(20, 30, 44, 0.90)',
              color: '#fffaf2',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 9L7 4L10.5 7H13.5L17 4L19 9V15C19 18.3 16 20 12 20C8 20 5 18.3 5 15V9Z"
                stroke="#fffaf2"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle cx="9.5" cy="12" r="1.2" fill="#fffaf2" />
              <circle cx="14.5" cy="12" r="1.2" fill="#fffaf2" />
            </svg>
            <span className="hidden sm:inline whitespace-nowrap">
              {hud.driverMode === 'truck' ? 'Step Out [E]' : 'Enter Cab [E]'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Toggle Headlights (H)"
            aria-label={`Headlights ${hud.headlightsOn ? 'On' : 'Off'}`}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHeadlights();
            }}
            className="hidden sm:flex w-10 h-10 rounded-lg border border-[#f5efe6]/15 items-center justify-center transition-colors cursor-pointer"
            style={{
              backgroundColor: hud.headlightsOn
                ? 'rgba(245, 158, 11, 0.24)'
                : 'rgba(20, 30, 44, 0.88)',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M14 6C9.5 6 7 8.5 7 12C7 15.5 9.5 18 14 18V6Z"
                fill={hud.headlightsOn ? '#fbbf24' : '#94a3b8'}
              />
              <path
                d="M17 9L21 7.5M17 12H21M17 15L21 16.5"
                stroke={hud.headlightsOn ? '#fde68a' : '#64748b'}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Cycle Camera (C)"
            aria-label={`Camera ${hud.cameraPreset}`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            className="hidden sm:flex w-10 h-10 rounded-lg border border-[#f5efe6]/15 items-center justify-center transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="7" width="18" height="12" rx="2.5" stroke="#f5efe6" strokeWidth="1.8" />
              <circle cx="12" cy="13" r="3.2" stroke="#fbbf24" strokeWidth="1.8" />
              <path d="M8.5 7L10 4.5H14L15.5 7" stroke="#f5efe6" strokeWidth="1.8" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Toggle Cozy Music (N)"
            aria-label={hud.musicEnabled ? 'Music On' : 'Music Off'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMusic();
            }}
            className="hidden sm:flex w-10 h-10 rounded-lg border border-[#f5efe6]/15 items-center justify-center transition-colors cursor-pointer"
            style={{
              backgroundColor: hud.musicEnabled
                ? 'rgba(52, 211, 153, 0.20)'
                : 'rgba(20, 30, 44, 0.88)',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M9 17V6L19 4V15"
                stroke={hud.musicEnabled ? '#34d399' : '#94a3b8'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="7" cy="17" r="2.5" fill={hud.musicEnabled ? '#34d399' : '#94a3b8'} />
              <circle cx="17" cy="15" r="2.5" fill={hud.musicEnabled ? '#34d399' : '#94a3b8'} />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Horn / Meow (F)"
            aria-label="Horn or Meow"
            onClick={(e) => {
              e.currentTarget.blur();
              onHonkHorn();
            }}
            className="hidden sm:flex w-10 h-10 rounded-lg border border-[#f5efe6]/15 items-center justify-center transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 13.5V10.5H8.5L15 6.5V17.5L8.5 13.5H4Z" fill="#f5efe6" />
              <path
                d="M18 9.5C19.2 10.7 19.2 13.3 18 14.5"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Mute All Audio (M)"
            aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-[#f5efe6]/15 flex items-center justify-center transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 10V14H9L14 18V6L9 10H5Z" fill="#f5efe6" />
              {hud.muted ? (
                <path
                  d="M17 9L21 15M21 9L17 15"
                  stroke="#ef4444"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M17.5 8.5C19.5 10.5 19.5 13.5 17.5 15.5"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Recover Truck to Road (R)"
            aria-label="Recover Truck"
            onClick={(e) => {
              e.currentTarget.blur();
              onResetTruck();
            }}
            className="hidden sm:flex w-10 h-10 rounded-lg border border-[#f5efe6]/15 items-center justify-center transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 12A8 8 0 1 1 6.5 17.8"
                stroke="#f5efe6"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path d="M4 7V12H9" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Pause (Esc / P)"
            aria-label="Pause Game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-[#f5efe6]/15 flex items-center justify-center transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="7" y="6" width="3.5" height="12" rx="1" fill="#f5efe6" />
              <rect x="13.5" y="6" width="3.5" height="12" rx="1" fill="#f5efe6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Transient Top-Center Notification Toast */}
      {hud.toastText && (
        <div
          className="fixed top-48 sm:top-5 left-1/2 -translate-x-1/2 z-20 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[#fffaf2] border border-[#f59e0b]/40 shadow-md whitespace-nowrap max-w-[92vw] truncate"
          style={{ backgroundColor: 'rgba(22, 34, 49, 0.92)' }}
        >
          {hud.toastText}
        </div>
      )}

      {/* Bottom Row: Minimap (Left), Touch Drive Controls (Mobile), Speedometer & Fuel (Right) */}
      <div className="flex items-end justify-between gap-3">
        <div
          className="pointer-events-auto rounded-lg p-1.5 border border-[#f5efe6]/15 shadow-lg hidden sm:block"
          style={{ backgroundColor: 'rgba(20, 30, 44, 0.90)' }}
        >
          <canvas
            ref={minimapRef}
            width={142}
            height={142}
            aria-label="Pinecrest Valley Minimap"
            className="rounded block"
          />
        </div>

        {/* Mobile Touch Controls + Compact Telemetry */}
        <div className="sm:hidden pointer-events-auto flex flex-col w-full gap-2">
          <div
            className="self-end rounded-md px-2.5 py-1 text-xs font-mono-tabular text-[#f5efe6] border border-[#f5efe6]/15 flex items-center gap-2"
            style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
          >
            <span>{hud.driverMode === 'cat' ? 'Cat' : `${hud.speedKmh} km/h`}</span>
            <span aria-hidden="true" className="text-[#647b93]">·</span>
            <span className={lowFuel ? 'text-[#f87171]' : 'text-[#fbbf24]'}>
              Fuel {hud.fuel}%
            </span>
          </div>
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Steer Left"
                onPointerDown={() => onTouchInput({ steer: 1 })}
                onPointerUp={() => onTouchInput({ steer: 0 })}
                onPointerLeave={() => onTouchInput({ steer: 0 })}
                className="w-12 h-12 rounded-lg border border-[#f5efe6]/20 text-lg font-bold text-[#f5efe6]"
                style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onPointerDown={() => onTouchInput({ steer: -1 })}
                onPointerUp={() => onTouchInput({ steer: 0 })}
                onPointerLeave={() => onTouchInput({ steer: 0 })}
                className="w-12 h-12 rounded-lg border border-[#f5efe6]/20 text-lg font-bold text-[#f5efe6]"
                style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
              >
                →
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Brake or Reverse"
                onPointerDown={() => onTouchInput({ throttle: -1 })}
                onPointerUp={() => onTouchInput({ throttle: 0 })}
                onPointerLeave={() => onTouchInput({ throttle: 0 })}
                className="w-12 h-12 rounded-lg border border-[#f5efe6]/20 text-xs font-semibold text-[#f5efe6]"
                style={{ backgroundColor: 'rgba(20, 30, 44, 0.88)' }}
              >
                REV
              </button>
              <button
                type="button"
                aria-label="Accelerate"
                onPointerDown={() => onTouchInput({ throttle: 1 })}
                onPointerUp={() => onTouchInput({ throttle: 0 })}
                onPointerLeave={() => onTouchInput({ throttle: 0 })}
                className="w-14 h-12 rounded-lg border border-[#f59e0b]/40 text-xs font-semibold text-[#fffaf2]"
                style={{ backgroundColor: 'rgba(217, 119, 6, 0.90)' }}
              >
                GAS
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-Right Speedometer & Fuel Cluster */}
        <div
          className="pointer-events-auto rounded-lg px-4 py-3 border border-[#f5efe6]/15 shadow-lg min-w-[185px] hidden sm:block"
          style={{ backgroundColor: 'rgba(20, 30, 44, 0.90)' }}
        >
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-3xl font-bold text-[#f5efe6] font-mono-tabular leading-none"
                data-testid="hud-speed"
              >
                {hud.driverMode === 'cat' ? 'CAT' : hud.speedKmh}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[#9db4c9]">
                {hud.driverMode === 'cat' ? 'paws' : 'km/h'}
              </span>
            </div>
            <span className="text-sm font-bold font-mono-tabular text-[#fbbf24]">
              {hud.driverMode === 'cat' ? 'E' : hud.gear}
            </span>
          </div>

          <div className="mt-1.5 text-[11px] text-[#9db4c9] flex items-center gap-1.5">
            <span>{surfaceLabel}</span>
            {hud.driverMode === 'truck' && hud.isDrifting && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#fbbf24] font-semibold">Drift</span>
              </>
            )}
            {hud.nearFuelPump && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#60a5fa] font-semibold">Refueling</span>
              </>
            )}
          </div>

          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#b5c7d9] mb-1">
              <span>{lowFuel ? 'Low Fuel — Visit Depot' : 'Fuel'}</span>
              <span
                className={`font-mono-tabular ${lowFuel ? 'text-[#f87171] font-semibold' : 'text-[#f5efe6]'}`}
                data-testid="hud-fuel"
              >
                {hud.fuel}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#2a3b4f] overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, hud.fuel))}%`,
                  backgroundColor: lowFuel ? '#ef4444' : '#f59e0b',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
