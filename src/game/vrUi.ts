import * as THREE from 'three';
import {
  CAR_MODELS,
  GameMode,
  LEVELS,
  MUSIC_TRACKS,
  MusicTrackId,
  RaceDifficulty,
  RaceStandingEntry,
} from './types';
import { createLaserPistolRig, type VrLaserPistolRig } from './vrLaserTargets';

export type VrPanelMode = 'none' | 'menu' | 'pause' | 'finish';

export interface VrMenuState {
  selectedMode: GameMode;
  selectedLevel: number;
  selectedCar: number;
  selectedColor: number | null;
  selectedNumber: number;
  selectedMusic: MusicTrackId;
  soundEnabled: boolean;
  autoAccel: boolean;
  raceLaps: number;
  raceDifficulty: RaceDifficulty;
  raceFormat: 'single' | 'champ8';
}

export interface VrOverlayState {
  kind: 'pause' | 'finish';
  gameMode: GameMode;
  finished: boolean;
  gameOver: boolean;
  levelName: string;
  carName: string;
  position: number;
  totalRacers: number;
  runTimeFormatted: string;
  fastestLapTime: string | null;
  fastestLapHolder: string | null;
  lapTimes: string[];
  raceStandings: RaceStandingEntry[];
  isChampionship: boolean;
  championshipStage: number;
  championshipTotalStages: number;
  canAdvanceRace: boolean;
  autoAccel: boolean;
  soundEnabled: boolean;
  selectedMusic: MusicTrackId;
  vrTargetScore?: number;
  vrTargetsHit?: number;
  vrTargetsTotal?: number;
}

export interface VrVisorState {
  visible: boolean;
  raceCountdown: number;
  showForkPrompt: boolean;
  forkLeftName: string;
  forkRightName: string;
  notice: string;
  targetScore?: number;
  targetsHit?: number;
  targetsTotal?: number;
}

export type VrMenuAction =
  | { type: 'setMode'; mode: GameMode }
  | { type: 'stepLevel'; dir: -1 | 1 }
  | { type: 'stepCar'; dir: -1 | 1 }
  | { type: 'setColor'; color: number | null }
  | { type: 'stepNumber'; dir: -1 | 1 }
  | { type: 'cycleMusic' }
  | { type: 'toggleSound' }
  | { type: 'toggleAutoAccel' }
  | { type: 'cycleLaps' }
  | { type: 'cycleDifficulty' }
  | { type: 'toggleFormat' }
  | { type: 'startRace' }
  | { type: 'startDaily' }
  | { type: 'recenter' }
  | { type: 'exitVR' }
  | { type: 'resume' }
  | { type: 'restart' }
  | { type: 'nextStage' }
  | { type: 'openMenu' };

interface ButtonRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  action: VrMenuAction;
}

const VR_LIVERY_SWATCHES: { label: string; hex: string; color: number | null }[] = [
  { label: 'DEFAULT', hex: '#5ce1e6', color: null },
  { label: 'ROSSO', hex: '#e84a3c', color: 0xe84a3c },
  { label: 'ARANCIO', hex: '#ff5a36', color: 0xff5a36 },
  { label: 'ORO', hex: '#f2c14e', color: 0xf2c14e },
  { label: 'VERDE', hex: '#2ecc71', color: 0x2ecc71 },
  { label: 'BLU', hex: '#2878d0', color: 0x2878d0 },
  { label: 'VIOLA', hex: '#8e44ad', color: 0x8e44ad },
  { label: 'NERO', hex: '#1f262d', color: 0x1f262d },
];

const MODE_OPTIONS: { id: GameMode; label: string }[] = [
  { id: 'evolution', label: 'SFIDA EVOLUZIONE' },
  { id: 'race', label: 'GRAN PREMIO' },
  { id: 'time_attack', label: 'TIME ATTACK' },
  { id: 'free', label: 'GUIDA LIBERA' },
];

const CANVAS_W = 1400;
const CANVAS_H = 860;
const PANEL_W = 2.25;
const PANEL_H = (PANEL_W * CANVAS_H) / CANVAS_W;
const RAY_MAX_LEN = 4.5;

function createCurvedPanelGeometry(width: number, height: number, curveDepth = 0.14): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 28, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const nx = x / (width * 0.5); // -1..1
    pos.setZ(i, nx * nx * curveDepth);
  }
  geo.computeVertexNormals();
  return geo;
}

export class VrMenuSystem {
  public readonly root = new THREE.Group();
  private readonly panelMesh: THREE.Mesh;
  private readonly panelMat: THREE.MeshBasicMaterial;
  private readonly frameMat: THREE.MeshBasicMaterial;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly raycaster = new THREE.Raycaster();
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly tempOrigin = new THREE.Vector3();
  private readonly tempDir = new THREE.Vector3();

  private readonly controllers: {
    group: THREE.Group;
    rayLine: THREE.Line;
    cursor: THREE.Mesh;
    gripMesh: THREE.Mesh;
    prevTrigger: boolean;
    handedness: 'left' | 'right' | 'none';
    inputSource: XRInputSource | null;
  }[] = [];

  private readonly pistolRig: VrLaserPistolRig;
  private laserModeActive = false;

  private buttons: ButtonRect[] = [];
  private hoveredId: string | null = null;
  private dirty = true;
  private lastStateKey = '';
  private panelMode: VrPanelMode = 'none';
  private onAction: (action: VrMenuAction) => void;

  // Lightweight transparent in-race visor HUD (countdown / fork prompt / sharp turn / notice)
  private readonly visorMesh: THREE.Mesh;
  private readonly visorCanvas: HTMLCanvasElement;
  private readonly visorCtx: CanvasRenderingContext2D;
  private readonly visorTexture: THREE.CanvasTexture;
  private lastVisorKey = '';

  constructor(
    renderer: THREE.WebGLRenderer,
    vrRig: THREE.Group,
    onAction: (action: VrMenuAction) => void,
  ) {
    this.onAction = onAction;
    this.root.visible = false;
    // Positioned to the left-front of the viewer in vrRig local space so the live 3D car sits beside it.
    this.root.position.set(-0.68, 0.08, -2.05);
    this.root.rotation.y = 0.22;
    vrRig.add(this.root);

    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    const panelGeo = createCurvedPanelGeometry(PANEL_W, PANEL_H, 0.14);
    this.panelMat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    this.panelMesh = new THREE.Mesh(panelGeo, this.panelMat);
    this.panelMesh.renderOrder = 14;
    this.root.add(this.panelMesh);

    // Subtle glowing frame backing
    const frameGeo = createCurvedPanelGeometry(PANEL_W + 0.04, PANEL_H + 0.04, 0.14);
    this.frameMat = new THREE.MeshBasicMaterial({
      color: 0x0b1620,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const frameMesh = new THREE.Mesh(frameGeo, this.frameMat);
    frameMesh.position.z = -0.012;
    frameMesh.renderOrder = 13;
    this.root.add(frameMesh);

    // Setup 2 WebXR controllers attached to vrRig so they track in seated/standing space.
    for (let i = 0; i < 2; i += 1) {
      const ctrl = renderer.xr.getController(i);
      vrRig.add(ctrl);

      const gripGeo = new THREE.CylinderGeometry(0.014, 0.022, 0.09, 10);
      gripGeo.rotateX(Math.PI / 2);
      const gripMat = new THREE.MeshBasicMaterial({ color: 0x5ce1e6 });
      const gripMesh = new THREE.Mesh(gripGeo, gripMat);
      ctrl.add(gripMesh);

      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -RAY_MAX_LEN),
      ]);
      const rayMat = new THREE.LineBasicMaterial({
        color: 0x5ce1e6,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      });
      const rayLine = new THREE.Line(rayGeo, rayMat);
      rayLine.renderOrder = 16;
      ctrl.add(rayLine);

      const cursorGeo = new THREE.SphereGeometry(0.016, 12, 12);
      const cursorMat = new THREE.MeshBasicMaterial({ color: 0xffd166, depthTest: false });
      const cursor = new THREE.Mesh(cursorGeo, cursorMat);
      cursor.renderOrder = 17;
      cursor.visible = false;
      ctrl.add(cursor);

      ctrl.visible = false;
      const entry = {
        group: ctrl,
        rayLine,
        cursor,
        gripMesh,
        prevTrigger: false,
        handedness: (i === 1 ? 'right' : 'left') as 'left' | 'right' | 'none',
        inputSource: null as XRInputSource | null,
      };
      ctrl.addEventListener('connected', (event) => {
        const data = (event as { data?: XRInputSource }).data;
        if (data) {
          entry.inputSource = data;
          entry.handedness = data.handedness === 'left' || data.handedness === 'right' ? data.handedness : 'none';
        }
      });
      ctrl.addEventListener('disconnected', () => {
        entry.inputSource = null;
      });
      this.controllers.push(entry);
    }

    this.pistolRig = createLaserPistolRig();
    this.pistolRig.group.visible = false;
    (this.controllers[1]?.group ?? this.controllers[0]?.group)?.add(this.pistolRig.group);

    this.visorCanvas = document.createElement('canvas');
    this.visorCanvas.width = 920;
    this.visorCanvas.height = 220;
    this.visorCtx = this.visorCanvas.getContext('2d')!;
    this.visorTexture = new THREE.CanvasTexture(this.visorCanvas);
    this.visorTexture.colorSpace = THREE.SRGBColorSpace;
    this.visorTexture.anisotropy = 4;
    const visorGeo = new THREE.PlaneGeometry(1.32, 0.315);
    const visorMat = new THREE.MeshBasicMaterial({
      map: this.visorTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.visorMesh = new THREE.Mesh(visorGeo, visorMat);
    this.visorMesh.position.set(0, 0.24, -1.55);
    this.visorMesh.renderOrder = 10;
    this.visorMesh.visible = false;
    vrRig.add(this.visorMesh);
  }

  public setPanelMode(mode: VrPanelMode) {
    if (this.panelMode === mode) return;
    this.panelMode = mode;
    const visible = mode !== 'none';
    this.root.visible = visible;
    this.syncControllerVisuals();
    if (mode === 'menu') {
      this.root.position.set(-0.68, 0.08, -2.05);
      this.root.rotation.y = 0.22;
      this.panelMat.depthTest = true;
      this.panelMat.depthWrite = true;
      this.frameMat.depthTest = true;
      this.frameMat.depthWrite = true;
    } else if (mode === 'pause' || mode === 'finish') {
      this.root.position.set(0, 0.14, -1.78);
      this.root.rotation.y = 0;
      // Render Pause/Finish overlay always on top of car hood/walls so it's never occluded in cockpit!
      this.panelMat.depthTest = false;
      this.panelMat.depthWrite = false;
      this.frameMat.depthTest = false;
      this.frameMat.depthWrite = false;
    }
    if (visible) {
      this.hoveredId = null;
      this.lastStateKey = '';
      this.dirty = true;
    }
  }

  private getRightControllerEntry() {
    return (
      this.controllers.find((c) => c.handedness === 'right') ??
      this.controllers[1] ??
      this.controllers[0] ??
      null
    );
  }

  private syncControllerVisuals() {
    const panelVisible = this.panelMode !== 'none';
    if (panelVisible) {
      this.pistolRig.group.visible = false;
      for (const c of this.controllers) {
        c.group.visible = true;
        c.gripMesh.visible = true;
        c.rayLine.visible = true;
      }
      return;
    }
    if (this.laserModeActive) {
      const rightCtrl = this.getRightControllerEntry();
      for (const c of this.controllers) {
        const isRight = c === rightCtrl;
        c.group.visible = isRight;
        c.gripMesh.visible = false;
        c.rayLine.visible = false;
        c.cursor.visible = false;
      }
      if (rightCtrl) {
        if (this.pistolRig.group.parent !== rightCtrl.group) {
          rightCtrl.group.add(this.pistolRig.group);
        }
        this.pistolRig.group.visible = true;
      }
      return;
    }
    this.pistolRig.group.visible = false;
    for (const c of this.controllers) {
      c.group.visible = false;
      c.cursor.visible = false;
    }
  }

  public setLaserPistolMode(active: boolean) {
    if (this.laserModeActive === active) return;
    this.laserModeActive = active;
    this.syncControllerVisuals();
  }

  public getRightPistolWorldRay(outOrigin: THREE.Vector3, outDir: THREE.Vector3): boolean {
    const rightCtrl = this.getRightControllerEntry();
    if (!rightCtrl || !this.pistolRig.group.visible) return false;
    rightCtrl.group.updateMatrixWorld(true);
    this.pistolRig.body.updateMatrixWorld(true);
    outOrigin.copy(this.pistolRig.muzzleLocalOffset).applyMatrix4(this.pistolRig.body.matrixWorld);
    this.tempMatrix.identity().extractRotation(rightCtrl.group.matrixWorld);
    outDir.set(0, 0, -1).applyMatrix4(this.tempMatrix).normalize();
    return true;
  }

  public updateLaserPistolVisual(hitDistance: number | null, recoil: number, flashActive: boolean) {
    const aimLen = hitDistance !== null ? Math.max(0.4, hitDistance) : 65;
    const posAttr = this.pistolRig.aimLine.geometry.attributes.position as THREE.BufferAttribute;
    const m = this.pistolRig.muzzleLocalOffset;
    posAttr.setXYZ(1, m.x, m.y, m.z - aimLen);
    posAttr.needsUpdate = true;

    if (hitDistance !== null) {
      this.pistolRig.aimDot.visible = true;
      this.pistolRig.aimDot.position.set(m.x, m.y, m.z - hitDistance);
      (this.pistolRig.aimLine.material as THREE.LineBasicMaterial).color.setHex(0xffd166);
      (this.pistolRig.aimLine.material as THREE.LineBasicMaterial).opacity = 0.85;
    } else {
      this.pistolRig.aimDot.visible = false;
      (this.pistolRig.aimLine.material as THREE.LineBasicMaterial).color.setHex(0x00f5d4);
      (this.pistolRig.aimLine.material as THREE.LineBasicMaterial).opacity = 0.42;
    }

    this.pistolRig.body.position.z = recoil * 0.036;
    this.pistolRig.body.rotation.x = recoil * 0.16;
    this.pistolRig.muzzleFlash.visible = flashActive;
  }

  public pulseRightHaptic(strength = 0.45, durationMs = 35) {
    const rightCtrl = this.getRightControllerEntry();
    if (rightCtrl?.inputSource) {
      try {
        const actuator = (rightCtrl.inputSource.gamepad as Gamepad & {
          hapticActuators?: { pulse: (val: number, dur: number) => void }[];
        } | undefined)?.hapticActuators?.[0];
        actuator?.pulse(strength, durationMs);
      } catch {
        // Ignore unsupported haptics
      }
    }
  }

  public setVisible(visible: boolean) {
    this.setPanelMode(visible ? 'menu' : 'none');
  }

  public update(renderer: THREE.WebGLRenderer, state: VrMenuState) {
    if (!this.root.visible) return;

    const session = renderer.xr.getSession();
    let nextHovered: string | null = null;
    let clickedAction: VrMenuAction | null = null;
    let pulseSource: XRInputSource | null = null;

    const inputSources = session ? Array.from(session.inputSources) : [];

    for (let i = 0; i < this.controllers.length; i += 1) {
      const ctrl = this.controllers[i];
      ctrl.cursor.visible = false;

      // Update world matrix before raycasting
      ctrl.group.updateMatrixWorld(true);
      this.tempMatrix.identity().extractRotation(ctrl.group.matrixWorld);
      this.tempOrigin.setFromMatrixPosition(ctrl.group.matrixWorld);
      this.tempDir.set(0, 0, -1).applyMatrix4(this.tempMatrix).normalize();

      this.raycaster.set(this.tempOrigin, this.tempDir);
      const hits = this.raycaster.intersectObject(this.panelMesh, false);

      let rayLen = RAY_MAX_LEN;
      let hitBtn: ButtonRect | null = null;

      const uv = hits[0]?.uv;
      if (hits.length > 0 && uv) {
        const hit = hits[0];
        rayLen = hit.distance;
        ctrl.cursor.position.set(0, 0, -Math.max(0.05, hit.distance - 0.01));
        ctrl.cursor.visible = true;

        const cx = uv.x * CANVAS_W;
        const cy = (1 - uv.y) * CANVAS_H;
        hitBtn = this.findButtonAt(cx, cy);
        if (hitBtn) nextHovered = hitBtn.id;
      }

      // Scale ray length to stop on panel
      const posAttr = ctrl.rayLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(1, 0, 0, -rayLen);
      posAttr.needsUpdate = true;

      // Match input source for trigger click
      const source = inputSources[i] ?? null;
      const gp = source?.gamepad;
      const triggerPressed = !!(gp && (gp.buttons[0]?.pressed || gp.buttons[4]?.pressed));
      if (triggerPressed && !ctrl.prevTrigger && hitBtn) {
        clickedAction = hitBtn.action;
        pulseSource = source;
      }
      ctrl.prevTrigger = triggerPressed;
    }

    if (nextHovered !== this.hoveredId) {
      this.hoveredId = nextHovered;
      this.dirty = true;
    }

    const stateKey = JSON.stringify(state);
    if (stateKey !== this.lastStateKey) {
      this.lastStateKey = stateKey;
      this.dirty = true;
    }

    if (this.dirty) {
      this.renderCanvas(state);
      this.dirty = false;
    }

    if (clickedAction) {
      this.pulseHaptic(pulseSource);
      this.onAction(clickedAction);
    }
  }

  public updateOverlay(renderer: THREE.WebGLRenderer, state: VrOverlayState) {
    if (!this.root.visible) return;
    const { clickedAction, pulseSource } = this.processControllerRays(renderer);

    const stateKey = JSON.stringify(state);
    if (stateKey !== this.lastStateKey) {
      this.lastStateKey = stateKey;
      this.dirty = true;
    }

    if (this.dirty) {
      if (state.kind === 'pause') {
        this.renderPauseCanvas(state);
      } else {
        this.renderFinishCanvas(state);
      }
      this.dirty = false;
    }

    if (clickedAction) {
      this.pulseHaptic(pulseSource);
      this.onAction(clickedAction);
    }
  }

  private pulseHaptic(pulseSource: XRInputSource | null) {
    try {
      const actuator = (pulseSource?.gamepad as Gamepad & {
        hapticActuators?: { pulse: (val: number, dur: number) => void }[];
      } | undefined)?.hapticActuators?.[0];
      actuator?.pulse(0.3, 28);
    } catch {
      // Ignore unsupported haptics
    }
  }

  private processControllerRays(renderer: THREE.WebGLRenderer): {
    clickedAction: VrMenuAction | null;
    pulseSource: XRInputSource | null;
  } {
    const session = renderer.xr.getSession();
    let nextHovered: string | null = null;
    let clickedAction: VrMenuAction | null = null;
    let pulseSource: XRInputSource | null = null;
    const inputSources = session ? Array.from(session.inputSources) : [];

    for (let i = 0; i < this.controllers.length; i += 1) {
      const ctrl = this.controllers[i];
      ctrl.cursor.visible = false;

      ctrl.group.updateMatrixWorld(true);
      this.tempMatrix.identity().extractRotation(ctrl.group.matrixWorld);
      this.tempOrigin.setFromMatrixPosition(ctrl.group.matrixWorld);
      this.tempDir.set(0, 0, -1).applyMatrix4(this.tempMatrix).normalize();

      this.raycaster.set(this.tempOrigin, this.tempDir);
      const hits = this.raycaster.intersectObject(this.panelMesh, false);

      let rayLen = RAY_MAX_LEN;
      let hitBtn: ButtonRect | null = null;

      const uv = hits[0]?.uv;
      if (hits.length > 0 && uv) {
        const hit = hits[0];
        rayLen = hit.distance;
        ctrl.cursor.position.set(0, 0, -Math.max(0.05, hit.distance - 0.01));
        ctrl.cursor.visible = true;

        const cx = uv.x * CANVAS_W;
        const cy = (1 - uv.y) * CANVAS_H;
        hitBtn = this.findButtonAt(cx, cy);
        if (hitBtn) nextHovered = hitBtn.id;
      }

      const posAttr = ctrl.rayLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(1, 0, 0, -rayLen);
      posAttr.needsUpdate = true;

      const source = inputSources[i] ?? null;
      const gp = source?.gamepad;
      const triggerPressed = !!(gp && (gp.buttons[0]?.pressed || gp.buttons[4]?.pressed));
      if (triggerPressed && !ctrl.prevTrigger && hitBtn) {
        clickedAction = hitBtn.action;
        pulseSource = source;
      }
      ctrl.prevTrigger = triggerPressed;
    }

    if (nextHovered !== this.hoveredId) {
      this.hoveredId = nextHovered;
      this.dirty = true;
    }
    return { clickedAction, pulseSource };
  }

  public updateVisor(state: VrVisorState) {
    if (!state.visible) {
      this.visorMesh.visible = false;
      return;
    }
    const hasCountdown = state.raceCountdown > 0;
    const hasFork = state.showForkPrompt;
    const hasNotice = state.notice.trim().length > 0;
    const hasTargets = (state.targetsTotal ?? 0) > 0;
    if (!hasCountdown && !hasFork && !hasNotice && !hasTargets) {
      this.visorMesh.visible = false;
      return;
    }

    this.visorMesh.visible = true;
    const step = hasCountdown ? Math.ceil(state.raceCountdown / 0.8) : 0;
    const key = `${step}|${hasFork ? `${state.forkLeftName}:${state.forkRightName}` : ''}|${state.notice}|${hasTargets ? `${state.targetsHit ?? 0}/${state.targetsTotal}:${state.targetScore ?? 0}` : ''}`;
    if (key === this.lastVisorKey) return;
    this.lastVisorKey = key;

    const ctx = this.visorCtx;
    const w = this.visorCanvas.width;
    const h = this.visorCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (hasCountdown) {
      const label = step >= 3 ? '3' : step === 2 ? '2' : step === 1 ? '1' : 'VIA!';
      const col = step >= 2 ? '#ff4733' : step === 1 ? '#ffd166' : '#39e58c';
      ctx.fillStyle = 'rgba(8, 16, 24, 0.84)';
      this.roundRectOn(ctx, w / 2 - 140, 20, 280, 175, 22);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      this.roundRectOn(ctx, w / 2 - 140, 20, 280, 175, 22);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = 'bold 92px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, 94);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('TIENI GAS PER PARTENZA RAZZO!', w / 2, 166);
    } else if (hasFork) {
      ctx.fillStyle = 'rgba(8, 16, 24, 0.86)';
      this.roundRectOn(ctx, 70, 34, w - 140, 146, 18);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      this.roundRectOn(ctx, 70, 34, w - 140, 146, 18);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BIVIO GATE', w / 2, 68);
      ctx.fillStyle = '#5ce1e6';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText(`← ${state.forkLeftName}   |   ${state.forkRightName} →`, w / 2, 126);
    } else if (hasNotice) {
      ctx.fillStyle = 'rgba(8, 16, 24, 0.82)';
      this.roundRectOn(ctx, 120, 68, w - 240, 108, 16);
      ctx.fill();
      ctx.strokeStyle = '#5ce1e6';
      ctx.lineWidth = 3;
      this.roundRectOn(ctx, 120, 68, w - 240, 108, 16);
      ctx.stroke();
      ctx.fillStyle = '#f7f7f2';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.notice.slice(0, 40), w / 2, 122);
    }

    if (hasTargets && !hasCountdown) {
      const hit = state.targetsHit ?? 0;
      const total = state.targetsTotal ?? 30;
      const score = state.targetScore ?? 0;
      ctx.fillStyle = 'rgba(8, 16, 24, 0.84)';
      this.roundRectOn(ctx, w / 2 - 220, 6, 440, 50, 14);
      ctx.fill();
      ctx.strokeStyle = hit >= total ? '#ffd166' : '#00f5d4';
      ctx.lineWidth = 2.5;
      this.roundRectOn(ctx, w / 2 - 220, 6, 440, 50, 14);
      ctx.stroke();
      ctx.fillStyle = hit >= total ? '#ffd166' : '#00f5d4';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`BERSAGLI ${hit}/${total}  ·  ${score} PT`, w / 2, 31);
    }
    this.visorTexture.needsUpdate = true;
  }

  private findButtonAt(x: number, y: number): ButtonRect | null {
    for (let i = this.buttons.length - 1; i >= 0; i -= 1) {
      const b = this.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  private drawButton(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    action: VrMenuAction,
    opts?: {
      active?: boolean;
      primary?: boolean;
      danger?: boolean;
      disabled?: boolean;
      fontSize?: number;
      subLabel?: string;
    },
  ) {
    if (!opts?.disabled) {
      this.buttons.push({ id, x, y, w, h, action });
    }
    const hovered = !opts?.disabled && this.hoveredId === id;
    const ctx = this.ctx;

    let fill = '#13212c';
    let stroke = '#2b4557';
    let text = '#e4eaed';

    if (opts?.disabled) {
      fill = '#0d161d';
      stroke = '#1b2b36';
      text = '#5f707a';
    } else if (opts?.primary) {
      fill = hovered ? '#ff744d' : '#ff5a36';
      stroke = '#ffd166';
      text = '#091118';
    } else if (opts?.danger) {
      fill = hovered ? '#5a1f24' : '#3a1418';
      stroke = hovered ? '#ff6b6b' : '#a8383b';
      text = '#ffd5d5';
    } else if (opts?.active) {
      fill = hovered ? '#275f70' : '#1b4754';
      stroke = '#5ce1e6';
      text = '#ffffff';
    } else if (hovered) {
      fill = '#1c3342';
      stroke = '#5ce1e6';
      text = '#ffffff';
    }

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = hovered || opts?.active || opts?.primary ? 3 : 2;
    this.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = opts?.fontSize ?? 22;
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
    if (opts?.subLabel) {
      ctx.fillText(label, x + w * 0.5, y + h * 0.37);
      ctx.fillStyle = opts?.primary ? '#1a120d' : '#9eb3bf';
      ctx.font = `600 ${Math.max(14, fontSize - 7)}px Arial, sans-serif`;
      ctx.fillText(opts.subLabel, x + w * 0.5, y + h * 0.72);
    } else {
      ctx.fillText(label, x + w * 0.5, y + h * 0.5);
    }
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number) {
    this.roundRectOn(this.ctx, x, y, w, h, r);
  }

  private roundRectOn(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  private renderCanvas(state: VrMenuState) {
    const ctx = this.ctx;
    this.buttons = [];

    // Background
    ctx.fillStyle = '#081018';
    this.roundRect(0, 0, CANVAS_W, CANVAS_H, 20);
    ctx.fill();
    ctx.strokeStyle = '#254354';
    ctx.lineWidth = 4;
    this.roundRect(4, 4, CANVAS_W - 8, CANVAS_H - 8, 18);
    ctx.stroke();

    // Header
    ctx.fillStyle = '#0e1b26';
    this.roundRect(24, 20, CANVAS_W - 48, 76, 12);
    ctx.fill();

    ctx.fillStyle = '#5ce1e6';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('APEX RACING · VR SHOWROOM', 46, 42);

    ctx.fillStyle = '#f7f7f2';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Punta col laser e premi il grilletto per configurare', 46, 72);

    this.drawButton('recenter', CANVAS_W - 380, 32, 165, 52, 'RICENTRA VR', { type: 'recenter' }, { fontSize: 19 });
    this.drawButton('exit_vr', CANVAS_W - 200, 32, 155, 52, 'ESCI DA VR', { type: 'exitVR' }, { danger: true, fontSize: 19 });

    // Row 1: Game Modes
    ctx.fillStyle = '#8fa6b3';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1. MODALITÀ DI GIOCO', 32, 126);

    const modeW = (CANVAS_W - 64 - 3 * 16) / 4;
    for (let i = 0; i < MODE_OPTIONS.length; i += 1) {
      const m = MODE_OPTIONS[i];
      this.drawButton(
        `mode_${m.id}`,
        32 + i * (modeW + 16),
        146,
        modeW,
        66,
        m.label,
        { type: 'setMode', mode: m.id },
        { active: state.selectedMode === m.id, fontSize: 22 },
      );
    }

    // Row 2: Biome / Circuit (left) & Car (right)
    const colW = (CANVAS_W - 80) / 2;
    const isEvo = state.selectedMode === 'evolution';
    const level = LEVELS[state.selectedLevel] ?? LEVELS[0];
    const car = CAR_MODELS[state.selectedCar] ?? CAR_MODELS[0];

    ctx.fillStyle = '#8fa6b3';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isEvo ? '2. BIOMA PARTENZA (FISSO IN EVOLUZIONE)' : '2. CIRCUITO / BIOMA', 32, 244);

    this.drawButton('lvl_prev', 32, 264, 72, 92, '<', { type: 'stepLevel', dir: -1 }, { disabled: isEvo, fontSize: 34 });
    ctx.fillStyle = '#0d1822';
    ctx.strokeStyle = '#243c4d';
    ctx.lineWidth = 2;
    this.roundRect(114, 264, colW - 164, 92, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isEvo ? '#7d8e99' : '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isEvo ? 'BOSCO (8 BIOMI)' : level.name, 114 + (colW - 164) / 2, 298);
    ctx.fillStyle = '#5ce1e6';
    ctx.font = '600 17px Arial, sans-serif';
    ctx.fillText(level.physics.label, 114 + (colW - 164) / 2, 332);
    this.drawButton('lvl_next', 32 + colW - 72, 264, 72, 92, '>', { type: 'stepLevel', dir: 1 }, { disabled: isEvo, fontSize: 34 });

    const rightX = 48 + colW;
    ctx.fillStyle = '#8fa6b3';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isEvo ? '3. VEICOLO PARTENZA (FISSO IN EVOLUZIONE)' : '3. VEICOLO', rightX, 244);

    this.drawButton('car_prev', rightX, 264, 72, 92, '<', { type: 'stepCar', dir: -1 }, { disabled: isEvo, fontSize: 34 });
    ctx.fillStyle = '#0d1822';
    ctx.strokeStyle = '#243c4d';
    ctx.lineWidth = 2;
    this.roundRect(rightX + 82, 264, colW - 164, 92, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isEvo ? '#7d8e99' : '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isEvo ? 'UTILITARIA → GP' : car.name, rightX + 82 + (colW - 164) / 2, 298);
    ctx.fillStyle = '#ffd166';
    ctx.font = '600 17px Arial, sans-serif';
    ctx.fillText(`${car.maxSpeed} KM/H · ${car.abilityName}`, rightX + 82 + (colW - 164) / 2, 332);
    this.drawButton('car_next', rightX + colW - 72, 264, 72, 92, '>', { type: 'stepCar', dir: 1 }, { disabled: isEvo, fontSize: 34 });

    // Row 3: Livery & Number
    ctx.fillStyle = '#8fa6b3';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('4. LIVREA & NUMERO GARA', 32, 392);

    const swatchW = 104;
    const swatchGap = 12;
    for (let i = 0; i < VR_LIVERY_SWATCHES.length; i += 1) {
      const sw = VR_LIVERY_SWATCHES[i];
      const sx = 32 + i * (swatchW + swatchGap);
      const isSelected = state.selectedColor === sw.color;
      this.buttons.push({
        id: `color_${i}`,
        x: sx,
        y: 412,
        w: swatchW,
        h: 64,
        action: { type: 'setColor', color: sw.color },
      });
      const hovered = this.hoveredId === `color_${i}`;
      ctx.fillStyle = sw.hex;
      ctx.strokeStyle = isSelected ? '#ffffff' : hovered ? '#5ce1e6' : '#253947';
      ctx.lineWidth = isSelected ? 4 : hovered ? 3 : 2;
      this.roundRect(sx, 412, swatchW, 64, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = sw.color === 0x1f262d || sw.color === 0x2878d0 || sw.color === 0x8e44ad ? '#ffffff' : '#091118';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sw.label, sx + swatchW / 2, 444);
    }

    // Race number controls on right of Row 3
    const numX = 32 + VR_LIVERY_SWATCHES.length * (swatchW + swatchGap) + 28;
    this.drawButton('num_prev', numX, 412, 74, 64, '-', { type: 'stepNumber', dir: -1 }, { fontSize: 32 });
    ctx.fillStyle = '#0d1822';
    ctx.strokeStyle = '#243c4d';
    ctx.lineWidth = 2;
    this.roundRect(numX + 84, 412, 130, 64, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`#${String(state.selectedNumber).padStart(2, '0')}`, numX + 149, 444);
    this.drawButton('num_next', numX + 224, 412, 74, 64, '+', { type: 'stepNumber', dir: 1 }, { fontSize: 32 });

    // Row 4: Race options (if race) + Audio / Music / Auto-Accel
    ctx.fillStyle = '#8fa6b3';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('5. IMPOSTAZIONI GARA & AUDIO', 32, 512);

    const isRace = state.selectedMode === 'race';
    const diffLabel = state.raceDifficulty === 'easy' ? 'FACILE' : state.raceDifficulty === 'pro' ? 'LEGGENDA' : 'PRO';
    const fmtLabel = state.raceFormat === 'champ8' ? 'CAMPIONATO 8' : 'GARA SINGOLA';

    this.drawButton('race_laps', 32, 532, 200, 68, `GIRI: ${state.raceLaps}`, { type: 'cycleLaps' }, { disabled: !isRace, fontSize: 21 });
    this.drawButton('race_diff', 248, 532, 250, 68, `AI: ${diffLabel}`, { type: 'cycleDifficulty' }, { disabled: !isRace, fontSize: 21 });
    this.drawButton('race_fmt', 514, 532, 270, 68, fmtLabel, { type: 'toggleFormat' }, { disabled: !isRace, active: isRace && state.raceFormat === 'champ8', fontSize: 20 });

    const track = MUSIC_TRACKS.find((t) => t.id === state.selectedMusic) ?? MUSIC_TRACKS[0];
    this.drawButton('music', 804, 532, 260, 68, 'MUSICA', { type: 'cycleMusic' }, { fontSize: 20, subLabel: track.name });
    this.drawButton('sound', 1080, 532, 138, 68, `AUDIO: ${state.soundEnabled ? 'ON' : 'OFF'}`, { type: 'toggleSound' }, { active: state.soundEnabled, fontSize: 18 });
    this.drawButton('auto_accel', 1234, 532, 134, 68, `AUTO-GAS: ${state.autoAccel ? 'ON' : 'OFF'}`, { type: 'toggleAutoAccel' }, { active: state.autoAccel, fontSize: 16 });

    // Row 5: Primary Launch CTAs
    this.drawButton(
      'start_daily',
      32,
      646,
      390,
      110,
      'SFIDA DELLA SETTIMANA',
      { type: 'startDaily' },
      { fontSize: 22, subLabel: 'Time Attack settimanale' },
    );

    this.drawButton(
      'start_race',
      444,
      636,
      CANVAS_W - 476,
      130,
      'AVVIA GARA IN VR',
      { type: 'startRace' },
      {
        primary: true,
        fontSize: 38,
        subLabel: isEvo
          ? 'Sfida Evoluzione · 8 Biomi'
          : isRace
            ? `${fmtLabel} · ${state.raceLaps} giri · AI ${diffLabel}`
            : `${level.name} · ${car.name}`,
      },
    );

    // Footer controller hints
    ctx.fillStyle = '#738a96';
    ctx.font = '600 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'CONTROLLI IN GARA: Trigger DX Gas · Trigger SX Freno · Stick SX Sterzo · Grip/A Boost · B Missile · Y Pausa · Click Stick Ricentra VR',
      CANVAS_W / 2,
      812,
    );

    this.texture.needsUpdate = true;
  }

  private renderPauseCanvas(state: VrOverlayState) {
    const ctx = this.ctx;
    this.buttons = [];

    ctx.fillStyle = '#081018';
    this.roundRect(0, 0, CANVAS_W, CANVAS_H, 24);
    ctx.fill();
    ctx.strokeStyle = '#5ce1e6';
    ctx.lineWidth = 5;
    this.roundRect(4, 4, CANVAS_W - 8, CANVAS_H - 8, 22);
    ctx.stroke();

    ctx.fillStyle = '#5ce1e6';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${state.levelName} · ${state.carName}`, CANVAS_W / 2, 76);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText('GARA IN PAUSA', CANVAS_W / 2, 146);

    ctx.fillStyle = '#9eb3bf';
    ctx.font = '600 24px Arial, sans-serif';
    if (state.gameMode === 'time_attack' && (state.vrTargetsTotal ?? 0) > 0) {
      ctx.fillText(
        `BERSAGLI: ${state.vrTargetsHit ?? 0}/${state.vrTargetsTotal} (${state.vrTargetScore ?? 0} PT) · Stick SX: Guida/Gas · Grilletto DX: Pistola Laser`,
        CANVAS_W / 2,
        206,
      );
    } else {
      ctx.fillText('Il cronometro è fermo. Punta con il laser o premi Y per riprendere.', CANVAS_W / 2, 206);
    }

    // Quick settings row
    const track = MUSIC_TRACKS.find((t) => t.id === state.selectedMusic) ?? MUSIC_TRACKS[0];
    this.drawButton('p_auto', 140, 276, 340, 92, `AUTO-GAS: ${state.autoAccel ? 'ON' : 'OFF'}`, { type: 'toggleAutoAccel' }, { active: state.autoAccel, fontSize: 24 });
    this.drawButton('p_sound', 510, 276, 320, 92, `AUDIO: ${state.soundEnabled ? 'ON' : 'OFF'}`, { type: 'toggleSound' }, { active: state.soundEnabled, fontSize: 24 });
    this.drawButton('p_music', 860, 276, 400, 92, 'MUSICA', { type: 'cycleMusic' }, { fontSize: 22, subLabel: track.name });

    // Primary Actions
    this.drawButton('p_resume', 240, 420, 920, 124, 'RIPRENDI', { type: 'resume' }, { primary: true, fontSize: 38 });
    this.drawButton('p_restart', 240, 574, 444, 100, 'RIAVVIA', { type: 'restart' }, { fontSize: 28 });
    this.drawButton('p_menu', 716, 574, 444, 100, 'MENU', { type: 'openMenu' }, { fontSize: 28 });

    // Utility bottom row
    this.drawButton('p_recenter', 360, 712, 320, 76, 'RICENTRA VR', { type: 'recenter' }, { fontSize: 22 });
    this.drawButton('p_exit', 720, 712, 320, 76, 'ESCI DA VR', { type: 'exitVR' }, { danger: true, fontSize: 22 });

    this.texture.needsUpdate = true;
  }

  private renderFinishCanvas(state: VrOverlayState) {
    const ctx = this.ctx;
    this.buttons = [];

    const isWin = state.finished && (state.gameMode !== 'race' || state.position <= 3);
    ctx.fillStyle = '#081018';
    this.roundRect(0, 0, CANVAS_W, CANVAS_H, 24);
    ctx.fill();
    ctx.strokeStyle = isWin ? '#ffd166' : state.gameOver ? '#ff5a36' : '#5ce1e6';
    ctx.lineWidth = 5;
    this.roundRect(4, 4, CANVAS_W - 8, CANVAS_H - 8, 22);
    ctx.stroke();

    // Header
    ctx.fillStyle = '#5ce1e6';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stageTxt = state.isChampionship
      ? `CAMPIONATO TAPPA ${state.championshipStage + 1}/${state.championshipTotalStages} · `
      : '';
    ctx.fillText(`${stageTxt}${state.levelName} · ${state.carName}`, CANVAS_W / 2, 54);

    let headline = 'SESSIONE TERMINATA';
    if (state.gameOver) {
      headline = 'TEMPO SCADUTO';
    } else if (state.gameMode === 'race') {
      headline =
        state.position === 1
          ? '1° POSTO!'
          : state.position === 2
            ? '2° POSTO!'
            : state.position === 3
              ? '3° POSTO!'
              : `${state.position}° POSTO`;
    } else if (state.gameMode === 'evolution') {
      headline = 'TITOLI DI CODA';
    } else if (state.gameMode === 'time_attack') {
      headline = 'GIRO COMPLETATO!';
    }

    ctx.fillStyle = isWin ? '#ffd166' : state.gameOver ? '#ff6b6b' : '#ffffff';
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.fillText(headline, CANVAS_W / 2, 112);

    // Summary card or Standings table
    ctx.fillStyle = '#0e1a24';
    ctx.strokeStyle = '#233c4d';
    ctx.lineWidth = 2;
    this.roundRect(64, 160, CANVAS_W - 128, 420, 14);
    ctx.fill();
    ctx.stroke();

    if (state.gameMode === 'race' && state.raceStandings.length > 0) {
      ctx.fillStyle = '#8fa6b3';
      ctx.font = 'bold 19px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('POS', 100, 194);
      ctx.fillText('PILOTA', 200, 194);
      ctx.textAlign = 'right';
      ctx.fillText('TEMPO / DISTACCO', 1040, 194);
      ctx.fillText('PUNTI', 1290, 194);

      const rows = state.raceStandings.slice(0, 8);
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        const ry = 236 + i * 42;
        if (r.isPlayer) {
          ctx.fillStyle = 'rgba(92, 225, 230, 0.16)';
          this.roundRect(84, ry - 18, CANVAS_W - 168, 36, 8);
          ctx.fill();
        }
        ctx.fillStyle = r.position === 1 ? '#ffd166' : r.isPlayer ? '#5ce1e6' : '#e4eaed';
        ctx.font = r.isPlayer ? 'bold 23px Arial, sans-serif' : '600 22px Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${r.position}°`, 104, ry);
        ctx.fillText(r.name, 200, ry);
        ctx.textAlign = 'right';
        const gapStr =
          r.position === 1
            ? state.runTimeFormatted
            : r.gapMs > 0
              ? `+${(r.gapMs / 1000).toFixed(2)}s`
              : '--';
        ctx.fillText(gapStr, 1040, ry);
        ctx.fillText(`+${r.points}`, 1290, ry);
      }
    } else {
      ctx.fillStyle = '#9eb3bf';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TEMPO TOTALE', CANVAS_W / 2, 240);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 68px monospace';
      ctx.fillText(state.runTimeFormatted, CANVAS_W / 2, 315);

      if (state.fastestLapTime) {
        ctx.fillStyle = '#5ce1e6';
        ctx.font = 'bold 28px Arial, sans-serif';
        const holder = state.fastestLapHolder ? ` · ${state.fastestLapHolder}` : '';
        ctx.fillText(`MIGLIOR GIRO: ${state.fastestLapTime}${holder}`, CANVAS_W / 2, 410);
      }
      if (state.lapTimes.length > 0) {
        ctx.fillStyle = '#ffd166';
        ctx.font = '600 22px monospace';
        ctx.fillText(`GIRI: ${state.lapTimes.slice(-4).join('  ·  ')}`, CANVAS_W / 2, 480);
      } else if (state.gameMode === 'evolution' && state.finished) {
        ctx.fillStyle = '#9eb3bf';
        ctx.font = '600 22px Arial, sans-serif';
        ctx.fillText('GIOCO REALIZZATO DA Gennaro Mogavero e Camilla&Leonardo.', CANVAS_W / 2, 480);
      }
      if (state.gameMode === 'time_attack' && (state.vrTargetsTotal ?? 0) > 0) {
        ctx.fillStyle = '#00f5d4';
        ctx.font = 'bold 28px Arial, sans-serif';
        ctx.fillText(
          `BERSAGLI LASER: ${state.vrTargetsHit ?? 0}/${state.vrTargetsTotal} · ${state.vrTargetScore ?? 0} PUNTI`,
          CANVAS_W / 2,
          536,
        );
      }
    }

    // Action Buttons
    if (state.canAdvanceRace && state.finished) {
      const nextLabel = state.isChampionship
        ? `PROSSIMA GARA (${state.championshipStage + 2}/${state.championshipTotalStages})`
        : 'PROSSIMA PISTA';
      this.drawButton('f_next', 64, 616, 420, 114, nextLabel, { type: 'nextStage' }, { primary: true, fontSize: 28 });
      this.drawButton('f_restart', 508, 616, 390, 114, 'RIPARTI', { type: 'restart' }, { fontSize: 28 });
      this.drawButton('f_menu', 922, 616, 414, 114, 'MENU', { type: 'openMenu' }, { fontSize: 26 });
    } else {
      this.drawButton('f_restart', 120, 616, 560, 114, 'RIPARTI', { type: 'restart' }, { primary: true, fontSize: 32 });
      this.drawButton('f_menu', 720, 616, 560, 114, 'MENU', { type: 'openMenu' }, { fontSize: 30 });
    }

    this.drawButton('f_exit', 520, 754, 360, 70, 'ESCI DA VR', { type: 'exitVR' }, { danger: true, fontSize: 21 });

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.pistolRig.dispose();
    this.panelMesh.geometry.dispose();
    (this.panelMesh.material as THREE.Material).dispose();
    this.texture.dispose();
    this.visorMesh.geometry.dispose();
    (this.visorMesh.material as THREE.Material).dispose();
    this.visorTexture.dispose();
    for (const c of this.controllers) {
      c.rayLine.geometry.dispose();
      (c.rayLine.material as THREE.Material).dispose();
      c.cursor.geometry.dispose();
      (c.cursor.material as THREE.Material).dispose();
      c.gripMesh.geometry.dispose();
      (c.gripMesh.material as THREE.Material).dispose();
    }
  }
}
