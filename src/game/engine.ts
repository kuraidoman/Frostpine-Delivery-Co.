import * as THREE from 'three';
import { CozyAudioEngine } from './audio';
import {
  createCargoStack,
  recoverFallenCrate,
  stepCargoStackPhysics,
  stepFallenCratesPhysics,
} from './cargo';
import { getCatSpeedMultiplier, stepCatNeeds } from './catNeeds';
import { createCatDriver, type CatDriverRig } from './models/cat';
import { buildWinterWorld, type WinterEnvironment } from './models/environment';
import { createKeiTruck, type KeiTruckRig } from './models/truck';
import { findRoadRoute } from './navigation';
import { createInitialVehicleState, stepVehiclePhysics } from './physics';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  CameraPreset,
  CargoStackState,
  CatDriverState,
  DeliveryOrder,
  DriverMode,
  FallenWorldCrate,
  GamePhase,
  HudSnapshot,
  InputState,
  ShiftOutcome,
  Vec2,
  VehicleState,
} from './types';
import {
  BUILDING_COLLIDERS,
  CAT_STATIONS,
  SHIFT_DELIVERY_GOAL,
  STOPS,
  WORLD_RADIUS,
  createNextOrder,
  getInitialSpawn,
  getStopById,
  getSurfaceAt,
  groundHeightAt,
  groundSlopeAt,
} from './world';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const _camDesiredPos = new THREE.Vector3();
const _camDesiredLook = new THREE.Vector3();
const _camCurLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class FrostpineEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private truck: KeiTruckRig;
  private catRig: CatDriverRig;
  private world: WinterEnvironment;
  private audio = new CozyAudioEngine();

  private phase: GamePhase = 'title';
  private outcome: ShiftOutcome = null;
  private endlessMode = false;
  private cameraPreset: CameraPreset = 'chase';
  private driverMode: DriverMode = 'truck';

  private vehicle: VehicleState;
  private cat: CatDriverState;
  private cargoStack: CargoStackState | null = null;
  private fallenCrates: FallenWorldCrate[] = [];
  private activeOrder: DeliveryOrder | null = null;
  private routePoints: Vec2[] = [];
  private routeTimer = 0;

  private orderCounter = 0;
  private lastDropoffId: string | null = null;
  private earnings = 0;
  private deliveriesCompleted = 0;
  private streak = 0;
  private elapsedSeconds = 0;
  private trauma = 0;

  private toastText: string | null = null;
  private toastTimer = 0;
  private lowVitalWarnCooldown = 0;

  private keysHeld = new Set<string>();
  private touchInput: InputState = { throttle: 0, steer: 0, handbrake: false };

  private lastTickMs = performance.now();
  private totalElapsed = 0;
  private hudEmitAccum = 0;
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialPhase: GamePhase = 'title',
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.phase = initialPhase;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x3a5470);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x3a5470, 0.0044);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.2, 360);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0x98bedf, 0x3b4d63, 0.95);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffcf99, 1.85);
    keyLight.position.set(52, 68, 42);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 10;
      keyLight.shadow.camera.far = 200;
      const d = 72;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7ca7d9, 0.65);
    rimLight.position.set(-45, 32, -55);
    this.scene.add(rimLight);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.world = buildWinterWorld(this.scene, this.textures, this.isSoftwareGl);
    this.truck = createKeiTruck(
      this.scene,
      this.textures.contactShadow,
      this.isSoftwareGl,
    );
    this.scene.add(this.truck.root);

    this.catRig = createCatDriver(this.textures.contactShadow);
    this.catRig.root.visible = false;
    this.scene.add(this.catRig.root);

    const spawn = getInitialSpawn();
    this.vehicle = createInitialVehicleState(spawn.x, spawn.z, spawn.heading);
    this.cat = {
      x: spawn.x,
      y: this.vehicle.y,
      z: spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: spawn.heading,
      walkCycle: 0,
      grounded: true,
      carryingCrateIndex: null,
      hunger: 100,
      thirst: 100,
      energy: 100,
      isSleeping: false,
      activeCareAction: null,
    };

    this.orderCounter = 1;
    this.activeOrder = createNextOrder(1, spawn.x, spawn.z, null);
    this.recomputeRoute();

    const sinH = Math.sin(spawn.heading);
    const cosH = Math.cos(spawn.heading);
    this.camera.position.set(
      spawn.x - sinH * 9,
      this.vehicle.y + 4.4,
      spawn.z - cosH * 9,
    );
    _camCurLook.set(spawn.x + sinH * 4, this.vehicle.y + 1.4, spawn.z + cosH * 4);
    this.camera.lookAt(_camCurLook);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncDocumentState();
    this.emitHudSnapshot();

    this.lastTickMs = performance.now();
    this.scheduleNextTick();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleWindowBlur = (): void => {
    this.keysHeld.clear();
    this.touchInput = { throttle: 0, steer: 0, handbrake: false };
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.touchInput = { throttle: 0, steer: 0, handbrake: false };
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startShift();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) {
        if (this.phase === 'playing') this.pause();
        else if (this.phase === 'paused') this.resume();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.keysHeld.add(code);

    if (!e.repeat) {
      if (code === 'KeyE') this.toggleDriverMode();
      else if (code === 'KeyH') this.toggleHeadlights();
      else if (code === 'KeyC') this.cycleCamera();
      else if (code === 'KeyM') this.toggleMute();
      else if (code === 'KeyN') this.toggleMusic();
      else if (code === 'KeyF') this.honkHorn();
      else if (code === 'KeyR') this.resetTruckToRoad();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  public startShift(): void {
    this.audio.unlock();
    this.resetRunState();
    this.phase = 'playing';
    this.keysHeld.clear();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.syncDocumentState();
    this.showToast('Shift started · Follow the lane arrows to Frosty Hearth Bakery');
    this.emitHudSnapshot();
  }

  public continueEndless(): void {
    this.audio.unlock();
    this.endlessMode = true;
    this.outcome = null;
    this.phase = 'playing';
    this.vehicle.fuel = Math.max(this.vehicle.fuel, 65);
    this.keysHeld.clear();
    this.syncDocumentState();
    this.showToast('Endless winter shift · Keep that tall stack upright!');
    this.emitHudSnapshot();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keysHeld.clear();
    this.audio.updateDriving(0, false, false);
    this.syncDocumentState();
    this.emitHudSnapshot();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.keysHeld.clear();
    this.syncDocumentState();
    this.emitHudSnapshot();
  }

  public returnToTitle(): void {
    this.resetRunState();
    this.phase = 'title';
    this.audio.updateDriving(0, false, false);
    this.syncDocumentState();
    this.emitHudSnapshot();
  }

  public toggleDriverMode(): void {
    this.audio.unlock();
    if (this.driverMode === 'truck') {
      if (Math.abs(this.vehicle.speed) > 8.5) {
        this.showToast('Slow down before stepping out!');
        return;
      }
      // Step out beside left cab door as the cat!
      const sideX = Math.cos(this.vehicle.heading) * 2.1;
      const sideZ = -Math.sin(this.vehicle.heading) * 2.1;
      this.cat = {
        ...this.cat,
        x: this.vehicle.x + sideX,
        y: groundHeightAt(this.vehicle.x + sideX, this.vehicle.z + sideZ),
        z: this.vehicle.z + sideZ,
        vx: 0,
        vy: 0,
        vz: 0,
        heading: this.vehicle.heading,
        walkCycle: 0,
        grounded: true,
        carryingCrateIndex: null,
        isSleeping: false,
        activeCareAction: null,
      };
      this.driverMode = 'cat';
      this.catRig.root.visible = true;
      this.audio.playMeow();
      this.showToast('Stepped out as Cat · Walk over fallen crates to rescue them!');
    } else {
      const dist = Math.hypot(this.cat.x - this.vehicle.x, this.cat.z - this.vehicle.z);
      if (dist > 4.2) {
        this.showToast('Walk closer to your kei truck to hop back in!');
        return;
      }
      if (this.cat.carryingCrateIndex !== null && this.cargoStack) {
        this.cargoStack = recoverFallenCrate(this.cargoStack, this.cat.carryingCrateIndex);
        this.cat.carryingCrateIndex = null;
        this.audio.playPickupChime();
        this.showToast('Restacked rescued crate & hopped back into cab!');
      } else {
        this.audio.playMeow();
        this.showToast('Cat hopped back into the driver seat!');
      }
      this.driverMode = 'truck';
      this.catRig.root.visible = false;
    }
    this.emitHudSnapshot();
  }

  public toggleHeadlights(): void {
    this.vehicle.headlightsOn = !this.vehicle.headlightsOn;
    this.emitHudSnapshot();
  }

  public cycleCamera(): void {
    const order: CameraPreset[] = ['chase', 'hood', 'scenic'];
    const idx = order.indexOf(this.cameraPreset);
    this.cameraPreset = order[(idx + 1) % order.length];
    this.emitHudSnapshot();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHudSnapshot();
  }

  public toggleMusic(): void {
    this.audio.unlock();
    this.audio.setMusicEnabled(!this.audio.isMusicEnabled());
    this.emitHudSnapshot();
  }

  public honkHorn(): void {
    this.audio.unlock();
    if (this.driverMode === 'cat') {
      this.audio.playMeow();
    } else {
      this.audio.playHorn();
    }
  }

  public resetTruckToRoad(): void {
    const spawn = getInitialSpawn();
    this.vehicle = createInitialVehicleState(spawn.x, spawn.z, spawn.heading);
    this.vehicle.fuel = Math.max(25, this.vehicle.fuel);
    this.driverMode = 'truck';
    this.catRig.root.visible = false;
    this.cat.carryingCrateIndex = null;
    this.recomputeRoute();
    this.showToast('Truck recovered to Pinecrest road');
    this.emitHudSnapshot();
  }

  public setTouchInput(partial: Partial<InputState>): void {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  private resetRunState(): void {
    const spawn = getInitialSpawn();
    this.vehicle = createInitialVehicleState(spawn.x, spawn.z, spawn.heading);
    this.driverMode = 'truck';
    this.catRig.root.visible = false;
    this.cat = {
      x: spawn.x,
      y: this.vehicle.y,
      z: spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      heading: spawn.heading,
      walkCycle: 0,
      grounded: true,
      carryingCrateIndex: null,
      hunger: 100,
      thirst: 100,
      energy: 100,
      isSleeping: false,
      activeCareAction: null,
    };
    this.lowVitalWarnCooldown = 0;
    this.cargoStack = null;
    this.fallenCrates = [];
    this.orderCounter = 1;
    this.lastDropoffId = null;
    this.activeOrder = createNextOrder(1, spawn.x, spawn.z, null);
    this.earnings = 0;
    this.deliveriesCompleted = 0;
    this.streak = 0;
    this.elapsedSeconds = 0;
    this.outcome = null;
    this.endlessMode = false;
    this.trauma = 0;
    this.recomputeRoute();
  }

  private syncDocumentState(): void {
    document.body.dataset.state = this.phase;
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 3.6;
  }

  private recomputeRoute(): void {
    if (!this.activeOrder) {
      this.routePoints = [];
      return;
    }
    const targetId =
      this.activeOrder.status === 'to_pickup'
        ? this.activeOrder.pickupStopId
        : this.activeOrder.dropoffStopId;
    const stop = getStopById(targetId);
    if (!stop) {
      this.routePoints = [];
      return;
    }
    const px = this.driverMode === 'cat' ? this.cat.x : this.vehicle.x;
    const pz = this.driverMode === 'cat' ? this.cat.z : this.vehicle.z;
    this.routePoints = findRoadRoute(px, pz, stop.x, stop.z);
  }

  private readInput(): InputState {
    let throttle = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) throttle += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) throttle -= 1;

    let steer = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) steer += 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) steer -= 1;

    const handbrake = this.keysHeld.has('Space') || this.touchInput.handbrake;

    return {
      throttle: throttle !== 0 ? throttle : this.touchInput.throttle,
      steer: steer !== 0 ? steer : this.touchInput.steer,
      handbrake,
    };
  }

  private stepCatDriver(input: InputState, dt: number): void {
    const moveSpeed = 7.6 * getCatSpeedMultiplier(this.cat);
    // Camera-relative or steering-relative walk: W/S forward/back, A/D turn cat heading
    this.cat.heading += input.steer * 3.4 * dt;

    const fwdX = Math.sin(this.cat.heading);
    const fwdZ = Math.cos(this.cat.heading);
    this.cat.vx = fwdX * input.throttle * moveSpeed;
    this.cat.vz = fwdZ * input.throttle * moveSpeed;

    let nx = this.cat.x + this.cat.vx * dt;
    let nz = this.cat.z + this.cat.vz * dt;

    // Collide softly against buildings
    for (const col of BUILDING_COLLIDERS) {
      const dx = nx - col.x;
      const dz = nz - col.z;
      const d = Math.hypot(dx, dz);
      const minD = col.radius + 0.55;
      if (d < minD && d > 1e-4) {
        nx = col.x + (dx / d) * minD;
        nz = col.z + (dz / d) * minD;
      }
    }

    const r = Math.hypot(nx, nz);
    if (r > WORLD_RADIUS - 14) {
      nx = (nx / r) * (WORLD_RADIUS - 14);
      nz = (nz / r) * (WORLD_RADIUS - 14);
    }

    const floorY = groundHeightAt(nx, nz);
    if (input.handbrake && this.cat.grounded) {
      this.cat.vy = 6.2;
      this.cat.grounded = false;
    }

    this.cat.vy -= 18 * dt;
    let ny = this.cat.y + this.cat.vy * dt;
    if (ny <= floorY) {
      ny = floorY;
      this.cat.vy = 0;
      this.cat.grounded = true;
    }

    const horizSpeed = Math.hypot(this.cat.vx, this.cat.vz);
    if (horizSpeed > 0.2) {
      this.cat.walkCycle += horizSpeed * dt * 2.6;
    }

    this.cat.x = nx;
    this.cat.y = ny;
    this.cat.z = nz;

    // Auto-scoop nearby fallen crate from the active order if cat isn't already carrying one
    if (this.cat.carryingCrateIndex === null && this.cargoStack && this.activeOrder) {
      const orderId = this.activeOrder.id;
      const idx = this.fallenCrates.findIndex(
        (fc) =>
          fc.orderId === orderId &&
          Math.hypot(this.cat.x - fc.x, this.cat.z - fc.z) < 2.2,
      );
      if (idx !== -1) {
        const picked = this.fallenCrates[idx];
        this.fallenCrates.splice(idx, 1);
        this.cat.carryingCrateIndex = picked.crateIndex;
        this.audio.playPickupChime();
        this.showToast('Picked up fallen crate! Walk back to truck & press E');
      }
    } else if (this.cat.carryingCrateIndex !== null && this.cargoStack) {
      // Auto-restack if cat walks right next to the truck bed!
      const dTruck = Math.hypot(
        this.cat.x - this.vehicle.x,
        this.cat.z - this.vehicle.z,
      );
      if (dTruck < 2.6) {
        this.cargoStack = recoverFallenCrate(this.cargoStack, this.cat.carryingCrateIndex);
        this.cat.carryingCrateIndex = null;
        this.audio.playPickupChime();
        this.showToast('Crate restacked onto truck bed!');
      }
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.totalElapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText = null;
      }
    }

    if (this.phase === 'playing') {
      this.elapsedSeconds += dt;
      const input = this.readInput();

      const prevVehicle = this.vehicle;

      if (this.driverMode === 'truck') {
        this.vehicle = stepVehiclePhysics(
          this.vehicle,
          input,
          dt,
          BUILDING_COLLIDERS,
        );
        this.audio.updateDriving(this.vehicle.speed, this.vehicle.isDrifting, true);
      } else {
        // Truck coasts gently to a stop while cat walks around outside
        this.vehicle = stepVehiclePhysics(
          this.vehicle,
          { throttle: 0, steer: 0, handbrake: true },
          dt,
          BUILDING_COLLIDERS,
        );
        this.stepCatDriver(input, dt);
        this.audio.updateDriving(0, false, false);
      }

      const prevCareAction = this.cat.activeCareAction;
      const needsStep = stepCatNeeds(this.cat, this.driverMode, dt, CAT_STATIONS);
      this.cat = needsStep.cat;
      if (needsStep.cat.activeCareAction && needsStep.cat.activeCareAction !== prevCareAction) {
        const stationLabel = needsStep.stationName ?? 'Cat Den';
        if (needsStep.cat.activeCareAction === 'eat') {
          this.audio.playPickupChime();
          this.showToast(`Munching kibble at ${stationLabel}`);
        } else if (needsStep.cat.activeCareAction === 'drink') {
          this.audio.playPickupChime();
          this.showToast(`Sipping fresh water at ${stationLabel}`);
        } else if (needsStep.cat.activeCareAction === 'sleep') {
          this.audio.playMeow();
          this.showToast(`Cozy cat nap at ${stationLabel} · Restoring sleep`);
        }
        this.emitHudSnapshot();
      }

      if (this.lowVitalWarnCooldown > 0) {
        this.lowVitalWarnCooldown -= dt;
      } else if (
        Math.min(this.cat.hunger, this.cat.thirst, this.cat.energy) < 20 &&
        !this.cat.activeCareAction
      ) {
        this.lowVitalWarnCooldown = 28;
        this.showToast('Cat is hungry/tired! Visit Whisker Hearth Den or Trailside Cat Nook');
      }

      if (this.vehicle.lastImpactStrength > 1.8) {
        this.trauma = Math.min(1, this.trauma + this.vehicle.lastImpactStrength * 0.06);
        this.audio.playBump(this.vehicle.lastImpactStrength);
      }
      this.trauma = Math.max(0, this.trauma - 1.8 * dt);

      // Step slippery tall cargo stack physics & keep persistent world debris physics running
      let newlySpawned: FallenWorldCrate[] = [];
      if (this.cargoStack && this.activeOrder?.status === 'to_dropoff') {
        const res = stepCargoStackPhysics(
          this.cargoStack,
          prevVehicle,
          this.vehicle,
          dt,
          this.activeOrder.id,
        );
        this.cargoStack = res.stack;
        newlySpawned = res.spawnedFallen;

        if (this.cargoStack.justDroppedCount > 0) {
          this.audio.playCrateDropClatter();
          this.trauma = Math.min(1, this.trauma + 0.28);
          if (this.cargoStack.intactCount === 0) {
            this.showToast('All crates fell! Order lost — head to next pickup');
            this.streak = 0;
            this.orderCounter += 1;
            this.cargoStack = null;
            this.activeOrder = createNextOrder(
              this.orderCounter,
              this.vehicle.x,
              this.vehicle.z,
              this.lastDropoffId,
            );
            this.recomputeRoute();
          } else {
            this.showToast(
              `Slippery crate dropped! ${this.cargoStack.intactCount}/${this.cargoStack.totalCount} remaining`,
            );
          }
          this.emitHudSnapshot();
        }
      }

      if (this.fallenCrates.length > 0 || newlySpawned.length > 0) {
        this.fallenCrates = stepFallenCratesPhysics(
          this.fallenCrates,
          newlySpawned,
          dt,
          groundHeightAt,
          groundSlopeAt,
          getSurfaceAt,
        );
      }

      this.updateDeliveries(dt);

      // Update road-lane navigation every 0.45s
      this.routeTimer += dt;
      if (this.routeTimer >= 0.45) {
        this.routeTimer = 0;
        this.recomputeRoute();
      }

      if (this.vehicle.fuel <= 0 && Math.abs(this.vehicle.speed) < 0.35) {
        this.outcome = 'out_of_fuel';
        this.phase = 'gameover';
        this.audio.updateDriving(0, false, false);
        this.syncDocumentState();
        this.emitHudSnapshot();
      }
    } else {
      this.audio.updateDriving(0, false, false);
    }

    // Update 3D truck, tall slippery cargo stack, persistent fallen crates, cat character, snow & route arrows
    this.truck.update(this.vehicle, this.driverMode, this.totalElapsed);
    this.truck.syncCargo(this.cargoStack, this.fallenCrates);
    if (this.driverMode === 'cat') {
      this.catRig.update(this.cat, this.totalElapsed);
    }

    const activeStopId = this.activeOrder
      ? this.activeOrder.status === 'to_pickup'
        ? this.activeOrder.pickupStopId
        : this.activeOrder.dropoffStopId
      : null;
    const stopMode = this.activeOrder
      ? this.activeOrder.status === 'to_pickup'
        ? 'pickup'
        : 'dropoff'
      : 'idle';
    this.world.updateStops(activeStopId, stopMode, this.totalElapsed);
    this.world.updateRouteArrows(this.routePoints, stopMode, this.totalElapsed);

    this.world.particles.update(
      dt,
      this.driverMode === 'cat' ? this.cat.x : this.vehicle.x,
      this.driverMode === 'cat' ? this.cat.y : this.vehicle.y,
      this.driverMode === 'cat' ? this.cat.z : this.vehicle.z,
      this.vehicle.heading,
      this.vehicle.isDrifting && this.phase === 'playing',
      this.phase === 'playing' && this.driverMode === 'truck' ? this.vehicle.speed : 0,
    );

    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.phase === 'playing' && this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateDeliveries(dt: number): void {
    const depot = STOPS[0];
    const distDepot = Math.hypot(this.vehicle.x - depot.x, this.vehicle.z - depot.z);
    if (distDepot <= depot.zoneRadius && this.vehicle.fuel < 99.5) {
      this.vehicle.fuel = Math.min(100, this.vehicle.fuel + 24 * dt);
    }

    if (!this.activeOrder) return;

    if (this.activeOrder.status === 'to_dropoff') {
      this.activeOrder.bonusTimeRemaining = Math.max(
        0,
        this.activeOrder.bonusTimeRemaining - dt,
      );
    }

    const targetStopId =
      this.activeOrder.status === 'to_pickup'
        ? this.activeOrder.pickupStopId
        : this.activeOrder.dropoffStopId;
    const targetStop = getStopById(targetStopId);
    if (!targetStop) return;

    const distTruck = Math.hypot(this.vehicle.x - targetStop.x, this.vehicle.z - targetStop.z);
    const distCat =
      this.driverMode === 'cat'
        ? Math.hypot(this.cat.x - targetStop.x, this.cat.z - targetStop.z)
        : Infinity;

    const truckInside = distTruck <= targetStop.zoneRadius && Math.abs(this.vehicle.speed) < 13;
    const catInside = distCat <= targetStop.zoneRadius;

    if (truckInside || catInside) {
      if (this.activeOrder.status === 'to_pickup') {
        this.activeOrder.status = 'to_dropoff';
        this.cargoStack = createCargoStack(7);
        this.recomputeRoute();
        const dropStop = getStopById(this.activeOrder.dropoffStopId);
        this.audio.playPickupChime();
        this.showToast(
          `Loaded tall slippery stack! Drive gently to ${dropStop?.name ?? 'Destination'}`,
        );
        this.emitHudSnapshot();
      } else if (truckInside) {
        const intact = this.cargoStack?.intactCount ?? 7;
        const total = this.cargoStack?.totalCount ?? 7;
        const ratio = intact / total;
        const perfectionBonus = intact === total ? 40 : 0;
        const speedBonus = this.activeOrder.bonusTimeRemaining > 0 ? 25 : 0;
        const totalEarned =
          Math.round(this.activeOrder.reward * ratio) + perfectionBonus + speedBonus;

        this.earnings += totalEarned;
        this.deliveriesCompleted += 1;
        this.streak += 1;
        this.lastDropoffId = this.activeOrder.dropoffStopId;
        this.vehicle.fuel = Math.min(100, this.vehicle.fuel + 20);
        this.cargoStack = null;
        this.cat.carryingCrateIndex = null;
        this.audio.playDeliveryFanfare();

        if (!this.endlessMode && this.deliveriesCompleted >= SHIFT_DELIVERY_GOAL) {
          this.outcome = 'victory';
          this.phase = 'gameover';
          this.activeOrder = null;
          this.routePoints = [];
          this.syncDocumentState();
          this.emitHudSnapshot();
          return;
        }

        this.orderCounter += 1;
        this.activeOrder = createNextOrder(
          this.orderCounter,
          this.vehicle.x,
          this.vehicle.z,
          this.lastDropoffId,
        );
        this.recomputeRoute();
        const nextPickup = getStopById(this.activeOrder.pickupStopId);
        const intactMsg = intact === total ? 'Perfect stack!' : `${intact}/${total} intact`;
        this.showToast(
          `Delivered (${intactMsg}) +$${totalEarned} · Next: ${nextPickup?.name ?? 'Stop'}`,
        );
        this.emitHudSnapshot();
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const px = this.vehicle.x;
      const py = this.vehicle.y;
      const pz = this.vehicle.z;
      const angle = this.totalElapsed * 0.14 + 0.65;
      const radius = 17.5;
      _camDesiredPos.set(
        px + Math.sin(angle) * radius,
        py + 5.8 + Math.sin(this.totalElapsed * 0.3) * 0.5,
        pz + Math.cos(angle) * radius,
      );
      _camDesiredLook.set(px - 2.2, py + 1.35, pz + 1.8);
      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp(-3.5 * dt));
      _camCurLook.lerp(_camDesiredLook, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_camCurLook);
      return;
    }

    if (this.driverMode === 'cat') {
      const sinC = Math.sin(this.cat.heading);
      const cosC = Math.cos(this.cat.heading);
      const rawX = this.cat.x - sinC * 5.2;
      const rawZ = this.cat.z - cosC * 5.2;
      const minY = groundHeightAt(rawX, rawZ) + 1.4;
      _camDesiredPos.set(rawX, Math.max(minY, this.cat.y + 2.8), rawZ);
      _camDesiredLook.set(this.cat.x + sinC * 2.4, this.cat.y + 1.1, this.cat.z + cosC * 2.4);
      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp(-7.5 * dt));
      _camCurLook.lerp(_camDesiredLook, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(_camCurLook);
      return;
    }

    const px = this.vehicle.x;
    const py = this.vehicle.y;
    const pz = this.vehicle.z;
    const h = this.vehicle.heading;
    const sinH = Math.sin(h);
    const cosH = Math.cos(h);

    if (this.cameraPreset === 'hood') {
      _camDesiredPos.set(px + sinH * 1.15, py + 2.25, pz + cosH * 1.15);
      _camDesiredLook.set(px + sinH * 18, py + 1.5, pz + cosH * 18);
      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp(-18 * dt));
      _camCurLook.lerp(_camDesiredLook, 1 - Math.exp(-16 * dt));
    } else {
      const distBack = this.cameraPreset === 'scenic' ? 14.5 : 9.4;
      const heightUp = this.cameraPreset === 'scenic' ? 7.2 : 4.7;
      const lookAhead = this.cameraPreset === 'scenic' ? 6.0 : 4.8;
      const slopeShift = Math.sin(this.vehicle.terrainPitch);

      const rawCamX = px - sinH * distBack;
      const rawCamZ = pz - cosH * distBack;
      const minTerrainY = groundHeightAt(rawCamX, rawCamZ) + 1.8;

      _camDesiredPos.set(
        rawCamX,
        Math.max(minTerrainY, py + heightUp + slopeShift * 2.2),
        rawCamZ,
      );
      _camDesiredLook.set(
        px + sinH * lookAhead,
        py + 1.75 - slopeShift * 2.8,
        pz + cosH * lookAhead,
      );

      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp(-6.8 * dt));
      _camCurLook.lerp(_camDesiredLook, 1 - Math.exp(-9.5 * dt));
    }

    const targetFov = 55 + Math.min(9, Math.abs(this.vehicle.speed) * 0.36);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_camCurLook);

    if (this.trauma > 0.005) {
      const shake = this.trauma * this.trauma * 0.045;
      this.camera.rotation.z += (Math.random() - 0.5) * shake;
      this.camera.rotation.x += (Math.random() - 0.5) * shake;
    }
  }

  private emitHudSnapshot(): void {
    const px = this.driverMode === 'cat' ? this.cat.x : this.vehicle.x;
    const pz = this.driverMode === 'cat' ? this.cat.z : this.vehicle.z;
    const ph = this.driverMode === 'cat' ? this.cat.heading : this.vehicle.heading;

    let targetName = 'Pinecrest Depot';
    let targetDistance = 0;
    let targetAngleRad = 0;

    if (this.activeOrder) {
      const id =
        this.activeOrder.status === 'to_pickup'
          ? this.activeOrder.pickupStopId
          : this.activeOrder.dropoffStopId;
      const stop = getStopById(id);
      if (stop) {
        targetName = stop.name;
        const dx = stop.x - px;
        const dz = stop.z - pz;
        targetDistance = Math.round(Math.hypot(dx, dz));
        const worldAngle = Math.atan2(dx, dz);
        targetAngleRad = worldAngle - ph;
      }
    }

    const depot = STOPS[0];
    const nearFuelPump =
      Math.hypot(this.vehicle.x - depot.x, this.vehicle.z - depot.z) <=
      depot.zoneRadius + 1;

    const speedKmh = Math.round(Math.abs(this.vehicle.speed) * 3.6);
    const gear: 'D' | 'R' | 'N' =
      this.vehicle.speed > 0.4 ? 'D' : this.vehicle.speed < -0.4 ? 'R' : 'N';

    const distToTruck = Math.hypot(
      this.cat.x - this.vehicle.x,
      this.cat.z - this.vehicle.z,
    );
    const canToggleDriver =
      this.driverMode === 'truck'
        ? Math.abs(this.vehicle.speed) <= 8.5
        : distToTruck <= 4.2;

    let nearFallenCrate = false;
    if (this.activeOrder && this.cargoStack) {
      const orderId = this.activeOrder.id;
      for (const fc of this.fallenCrates) {
        if (fc.orderId === orderId && Math.hypot(px - fc.x, pz - fc.z) < 6) {
          nearFallenCrate = true;
          break;
        }
      }
    }

    this.onHudUpdate({
      phase: this.phase,
      outcome: this.outcome,
      driverMode: this.driverMode,
      speedKmh,
      gear,
      fuel: Math.round(this.vehicle.fuel),
      surface: this.vehicle.surface,
      isDrifting: this.vehicle.isDrifting,
      headlightsOn: this.vehicle.headlightsOn,
      muted: this.audio.isMuted(),
      musicEnabled: this.audio.isMusicEnabled(),
      cameraPreset: this.cameraPreset,
      earnings: this.earnings,
      deliveriesCompleted: this.deliveriesCompleted,
      shiftGoal: SHIFT_DELIVERY_GOAL,
      streak: this.streak,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      activeOrder: this.activeOrder ? { ...this.activeOrder } : null,
      cargoTotal: this.cargoStack?.totalCount ?? 0,
      cargoIntact: this.cargoStack?.intactCount ?? 0,
      cargoRisk: Math.round((this.cargoStack?.maxLeanRatio ?? 0) * 100),
      catCarryingCrate: this.cat.carryingCrateIndex !== null,
      catHunger: Math.round(this.cat.hunger),
      catThirst: Math.round(this.cat.thirst),
      catEnergy: Math.round(this.cat.energy),
      catCareAction: this.cat.activeCareAction,
      canToggleDriver,
      nearFallenCrate,
      targetName,
      targetDistance,
      targetAngleRad,
      routePoints: this.routePoints,
      playerX: px,
      playerZ: pz,
      playerHeading: ph,
      truckX: this.vehicle.x,
      truckZ: this.vehicle.z,
      toastText: this.toastText,
      nearFuelPump,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.audio.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
