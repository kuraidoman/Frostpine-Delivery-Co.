import type { CatDriverState, CatStation, DriverMode } from './types';

export const CARE_SPOT_RADIUS = 2.15;

export interface CatNeedsStepResult {
  cat: CatDriverState;
  stationName: string | null;
}

export function stepCatNeeds(
  cat: CatDriverState,
  driverMode: DriverMode,
  dt: number,
  stations: CatStation[],
): CatNeedsStepResult {
  const activeFoot = driverMode === 'cat';
  const hungerDrain = activeFoot ? 0.55 : 0.24;
  const thirstDrain = activeFoot ? 0.68 : 0.28;
  const energyDrain = activeFoot ? 0.42 : 0.18;

  let hunger = Math.max(0, cat.hunger - hungerDrain * dt);
  let thirst = Math.max(0, cat.thirst - thirstDrain * dt);
  let energy = Math.max(0, cat.energy - energyDrain * dt);
  let isSleeping = false;
  let activeCareAction: 'eat' | 'drink' | 'sleep' | null = null;
  let stationName: string | null = null;

  if (activeFoot) {
    for (const st of stations) {
      const dEat = Math.hypot(cat.x - st.eatSpot.x, cat.z - st.eatSpot.z);
      if (dEat <= CARE_SPOT_RADIUS) {
        hunger = Math.min(100, hunger + 45 * dt);
        activeCareAction = 'eat';
        stationName = st.name;
        break;
      }

      const dDrink = Math.hypot(cat.x - st.drinkSpot.x, cat.z - st.drinkSpot.z);
      if (dDrink <= CARE_SPOT_RADIUS) {
        thirst = Math.min(100, thirst + 50 * dt);
        activeCareAction = 'drink';
        stationName = st.name;
        break;
      }

      const dSleep = Math.hypot(cat.x - st.sleepSpot.x, cat.z - st.sleepSpot.z);
      if (dSleep <= CARE_SPOT_RADIUS) {
        energy = Math.min(100, energy + 38 * dt);
        isSleeping = true;
        activeCareAction = 'sleep';
        stationName = st.name;
        break;
      }
    }
  }

  return {
    cat: {
      ...cat,
      hunger,
      thirst,
      energy,
      isSleeping,
      activeCareAction,
    },
    stationName,
  };
}

export function getMinCatVital(cat: Pick<CatDriverState, 'hunger' | 'thirst' | 'energy'>): number {
  return Math.min(cat.hunger, cat.thirst, cat.energy);
}

export function getCatSpeedMultiplier(
  cat: Pick<CatDriverState, 'hunger' | 'thirst' | 'energy'>,
): number {
  const minVital = getMinCatVital(cat);
  if (minVital >= 25) return 1.0;
  // Scale smoothly from 1.0 at 25 down to 0.65 at 0
  return 0.65 + (Math.max(0, minVital) / 25) * 0.35;
}
