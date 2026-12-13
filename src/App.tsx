import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { FrostpineEngine } from './game/engine';
import type { HudSnapshot, InputState } from './game/types';
import { SHIFT_DELIVERY_GOAL } from './game/world';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: null,
  driverMode: 'truck',
  speedKmh: 0,
  gear: 'N',
  fuel: 100,
  surface: 'road',
  isDrifting: false,
  headlightsOn: true,
  muted: false,
  musicEnabled: true,
  cameraPreset: 'chase',
  earnings: 0,
  deliveriesCompleted: 0,
  shiftGoal: SHIFT_DELIVERY_GOAL,
  streak: 0,
  elapsedSeconds: 0,
  activeOrder: null,
  cargoTotal: 0,
  cargoIntact: 0,
  cargoRisk: 0,
  catCarryingCrate: false,
  catHunger: 100,
  catThirst: 100,
  catEnergy: 100,
  catCareAction: null,
  canToggleDriver: true,
  nearFallenCrate: false,
  targetName: 'Frosty Hearth Bakery',
  targetDistance: 0,
  targetAngleRad: 0,
  routePoints: [],
  playerX: 6,
  playerZ: 19,
  playerHeading: 0,
  truckX: 6,
  truckZ: 19,
  toastText: null,
  nearFuelPump: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FrostpineEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    try {
      const engine = new FrostpineEngine(
        container,
        (snapshot) => setHud(snapshot),
        autoStart ? 'playing' : 'title',
      );
      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D viewport',
      );
    }
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startShift();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndless();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const handleToggleDriverMode = useCallback(() => {
    engineRef.current?.toggleDriverMode();
  }, []);

  const handleToggleHeadlights = useCallback(() => {
    engineRef.current?.toggleHeadlights();
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCamera();
  }, []);

  const handleToggleMusic = useCallback(() => {
    engineRef.current?.toggleMusic();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleHonkHorn = useCallback(() => {
    engineRef.current?.honkHorn();
  }, []);

  const handleResetTruck = useCallback(() => {
    engineRef.current?.resetTruckToRoad();
  }, []);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#162231]">
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#162231]">
          <div className="max-w-md rounded-xl p-6 bg-[#1f2e40] border border-[#f5efe6]/15 text-center">
            <h2 className="font-display text-2xl font-bold text-[#f5efe6]">
              3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-sm text-[#b9cbe0]">{webglError}</p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && <TitleScreen onStart={handleStart} />}

      {hud.phase !== 'title' && (
        <GameHUD
          hud={hud}
          onToggleDriverMode={handleToggleDriverMode}
          onToggleHeadlights={handleToggleHeadlights}
          onCycleCamera={handleCycleCamera}
          onToggleMusic={handleToggleMusic}
          onToggleMute={handleToggleMute}
          onHonkHorn={handleHonkHorn}
          onResetTruck={handleResetTruck}
          onPause={handlePause}
          onTouchInput={handleTouchInput}
        />
      )}

      <StatusModal
        hud={hud}
        onResume={handleResume}
        onRestart={handleStart}
        onContinueEndless={handleContinueEndless}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
