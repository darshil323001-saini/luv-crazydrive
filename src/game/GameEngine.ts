import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioManager } from './AudioManager';
import {
  BUNDI_LANDMARKS,
  COLLISION_KEYS,
  NORMAL_DRIVING_KEYS,
} from './dialogueConfig';
import {
  createBundiBuilding,
  createCollectibleMesh,
  createLandmarkSignboardMesh,
  createObstacleMesh,
  createPlayerCar,
  ObstacleKind,
  PlayerCarRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveDialogueInfo,
  CameraMode,
  ControlState,
  DifficultyLevel,
  FloatingScoreNotice,
  GamePhase,
  HudSnapshot,
  LocationNotification,
  VoiceEventKey,
} from './types';

interface ActiveObstacle {
  id: number;
  kind: ObstacleKind;
  group: THREE.Group;
  dispose: () => void;
  x: number;
  baseX: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  relativeSpeed: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  hit: boolean;
}

interface ActiveCollectible {
  kind: 'coin' | 'repair' | 'diamond';
  group: THREE.Group;
  dispose: () => void;
  x: number;
  z: number;
  collected: boolean;
}

interface ActiveLandmarkSign {
  group: THREE.Group;
  dispose: () => void;
  z: number;
  landmarkIndex: number;
  triggered: boolean;
}

interface CelebrationRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface DifficultyTuning {
  initialSpeed: number;
  maxBonusSpeed: number;
  rampDistance: number;
  spawnBaseInterval: number;
  spawnMinInterval: number;
  maxWaveObstacles: number;
  maxHealth: number;
  damageMultiplier: number;
  magnetRadius: number;
  steerResponse: number;
  maxLatSpeed: number;
  hitboxScale: number;
  invulnDuration: number;
  droneSwayScale: number;
}

const DIFFICULTY_TUNINGS: Record<DifficultyLevel, DifficultyTuning> = {
  easy: {
    initialSpeed: 49,
    maxBonusSpeed: 43,
    rampDistance: 7200,
    spawnBaseInterval: 54,
    spawnMinInterval: 34,
    maxWaveObstacles: 2,
    maxHealth: 120,
    damageMultiplier: 0.62,
    magnetRadius: 1.75,
    steerResponse: 13.5,
    maxLatSpeed: 15.0,
    hitboxScale: 0.84,
    invulnDuration: 1.05,
    droneSwayScale: 0.65,
  },
  normal: {
    initialSpeed: 29,
    maxBonusSpeed: 25,
    rampDistance: 4200,
    spawnBaseInterval: 34,
    spawnMinInterval: 20,
    maxWaveObstacles: 2,
    maxHealth: 100,
    damageMultiplier: 0.85,
    magnetRadius: 1.5,
    steerResponse: 14,
    maxLatSpeed: 15.2,
    hitboxScale: 0.92,
    invulnDuration: 0.85,
    droneSwayScale: 1.0,
  },
  hard: {
    initialSpeed: 39,
    maxBonusSpeed: 36,
    rampDistance: 2700,
    spawnBaseInterval: 22,
    spawnMinInterval: 12,
    maxWaveObstacles: 3,
    maxHealth: 100,
    damageMultiplier: 1.35,
    magnetRadius: 1.2,
    steerResponse: 17,
    maxLatSpeed: 18.0,
    hitboxScale: 1.0,
    invulnDuration: 0.55,
    droneSwayScale: 1.45,
  },
};

const LANE_CENTERS = [-4.35, -1.45, 1.45, 4.35];
const TRACK_HALF_WIDTH = 5.35;
const BEST_SCORE_KEY = 'luv_crazy_drive_best_score_v1';
const DIFFICULTY_KEY = 'luv_crazy_drive_difficulty_v1';

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private audio: AudioManager;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private playerCar!: PlayerCarRig;
  private isSoftwareGl = false;
  private isMobileDevice = false;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();

  // Environment pools
  private roadMesh!: THREE.Mesh;
  private arches: THREE.Group[] = [];
  private buildings: THREE.Group[] = [];
  private billboards: THREE.Group[] = [];
  private streetLamps: THREE.Group[] = [];
  private speedLines!: THREE.Points;
  private speedLinePositions!: Float32Array;

  // Dynamic entity pools
  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];
  private landmarkSigns: ActiveLandmarkSign[] = [];
  private celebrationRings: CelebrationRing[] = [];
  private nextObstacleId = 1;

  // Particle system
  private particles: Particle[] = [];
  private particleGeo!: THREE.BufferGeometry;
  private particlePoints!: THREE.Points;
  private particlePositions!: Float32Array;
  private particleColors!: Float32Array;
  private readonly MAX_PARTICLES = 220;

  // Game state
  private phase: GamePhase = 'menu';
  private cameraMode: CameraMode = 'chase';
  private difficulty: DifficultyLevel = 'easy';
  private controls: ControlState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
  };

  private playerX = 0;
  private playerVx = 0;
  private forwardSpeed = 0;
  private distanceMeters = 0;
  private score = 0;
  private bestScore = 0;
  private health = 160;
  private maxHealth = 160;
  private coins = 0;
  private diamonds = 0;
  private combo = 0;
  private comboTimer = 0;
  private topSpeedKmh = 0;

  // Bundi landmark progression (~20s per landmark)
  private currentLocation = 'बालचंद पाड़ा • बूंदी';
  private discoveredLocations: string[] = [];
  private unlockedLandmarkIds = new Set<string>();
  private activeRaceSeconds = 0;
  private nextLandmarkSpawnSeconds = 15;
  private nextLandmarkIndex = 0;
  private locationNotification: LocationNotification | null = null;
  private locationNotifTimer = 0;
  private floatingScoreNotice: FloatingScoreNotice | null = null;
  private floatingScoreTimer = 0;
  private nextNoticeId = 1;

  // Juice / FX timers
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private invulnTimer = 0;
  private damageFlash = 0;
  private luvWobbleTimer = 0;
  private smokeTimer = 0;

  // Spawning & commentary timers
  private spawnDistanceAccum = 0;
  private nextSpawnInterval = 64;
  private distanceSinceLastDiamond = 0;
  private distanceSinceLastCoin = 0;
  private distanceSinceLastRepair = 0;
  private commentaryTimer = 3.2;
  private recentCommentaryKeys: VoiceEventKey[] = [];
  private collisionToggle = 0;
  private startSequenceTimer = 0;
  private activeDialogue: ActiveDialogueInfo | null = null;
  private lastHudPush = 0;
  private menuOrbitAngle = 0;

  constructor(
    container: HTMLElement,
    audio: AudioManager,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.container = container;
    this.audio = audio;
    this.onHudUpdate = onHudUpdate;
    this.bestScore = this.loadBestScore();
    this.difficulty = this.loadDifficulty();
    this.maxHealth = DIFFICULTY_TUNINGS[this.difficulty].maxHealth;
    this.health = this.maxHealth;

    this.audio.setVoiceDisplayListener((dlg) => {
      this.activeDialogue = dlg;
      this.pushHudSnapshot(true);
    });

    this.initRendererAndScene();
    this.buildEnvironment();
    this.buildPlayer();
    this.buildParticles();
    this.buildSpeedLines();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    this.handleResize();

    this.clock.start();
    this.pushHudSnapshot(true);
    this.tick();
  }

  private loadBestScore(): number {
    try {
      const val = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(val: number): void {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(val)));
    } catch {
      // ignore
    }
  }

  private loadDifficulty(): DifficultyLevel {
    try {
      const saved = localStorage.getItem(DIFFICULTY_KEY);
      if (saved === 'easy' || saved === 'normal' || saved === 'hard') return saved;
      if (saved === 'medium') return 'normal';
    } catch {
      // ignore
    }
    return 'easy';
  }

  public setDifficulty(level: DifficultyLevel): void {
    this.difficulty = level;
    try {
      localStorage.setItem(DIFFICULTY_KEY, level);
    } catch {
      // ignore
    }
    this.maxHealth = DIFFICULTY_TUNINGS[level].maxHealth;
    if (this.phase === 'menu') {
      this.health = this.maxHealth;
    }
    this.pushHudSnapshot(true);
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private detectMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    );
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.isMobileDevice = this.detectMobileDevice();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : this.isMobileDevice
        ? Math.min(window.devicePixelRatio, 1.5)
        : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isMobileDevice;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07081c);
    this.scene.fog = new THREE.FogExp2(0x07081c, 0.0078);

    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, this.container.clientWidth) / Math.max(1, this.container.clientHeight),
      0.1,
      360
    );
    this.camera.position.set(4.5, 2.5, 6.2);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // Bundi Cyberpunk Royal Lighting (warm golden key + cool cyan sky + purple rim)
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x3b0764, 0.9);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe8c2, 1.9);
    keyLight.position.set(16, 28, 18);
    if (!this.isSoftwareGl && !this.isMobileDevice) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 75;
      const d = 22;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 1.4);
    rimLight.position.set(-14, 12, -26);
    this.scene.add(rimLight);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );
  }

  private buildEnvironment(): void {
    // 1. Wide Cyber Ground Plane
    const groundGeo = new THREE.PlaneGeometry(320, 420);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x060717,
      roughness: 0.78,
      metalness: 0.2,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -120);
    this.scene.add(ground);

    // 2. Main 4-lane Wet Neon Highway
    const roadGeo = new THREE.PlaneGeometry(13.2, 360);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadColor,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.42,
      metalness: 0.25,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.set(0, 0, -120);
    this.roadMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.roadMesh);

    // Glowing Cyan & Gold Side Rails
    const railGeo = new THREE.BoxGeometry(0.32, 0.55, 360);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.7,
      roughness: 0.3,
    });
    const railGlowGeo = new THREE.BoxGeometry(0.1, 0.14, 360);
    const railGlowMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00d8ff,
      emissiveIntensity: 2.2,
    });

    [-6.75, 6.75].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx, 0.27, -120);
      this.scene.add(rail);

      const glow = new THREE.Mesh(railGlowGeo, railGlowMat);
      glow.position.set(rx > 0 ? rx - 0.14 : rx + 0.14, 0.45, -120);
      this.scene.add(glow);
    });

    // 3. Overhead Neon & Gold Bundi Gantry Arches
    const pillarGeo = new THREE.BoxGeometry(0.55, 7.6, 0.65);
    const beamGeo = new THREE.BoxGeometry(15.2, 0.65, 0.75);
    const archDarkMat = new THREE.MeshStandardMaterial({
      color: 0x16122c,
      metalness: 0.75,
      roughness: 0.3,
    });
    const archCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.0,
    });
    const archGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });

    for (let i = 0; i < 8; i++) {
      const arch = new THREE.Group();
      const leftP = new THREE.Mesh(pillarGeo, archDarkMat);
      leftP.position.set(-7.3, 3.8, 0);
      arch.add(leftP);

      const rightP = new THREE.Mesh(pillarGeo, archDarkMat);
      rightP.position.set(7.3, 3.8, 0);
      arch.add(rightP);

      const topBeam = new THREE.Mesh(beamGeo, archDarkMat);
      topBeam.position.set(0, 7.6, 0);
      arch.add(topBeam);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(14.0, 0.14, 0.18),
        i % 2 === 0 ? archCyanMat : archGoldMat
      );
      strip.position.set(0, 7.25, 0.38);
      arch.add(strip);

      arch.position.z = 20 - i * 32;
      this.scene.add(arch);
      this.arches.push(arch);
    }

    // 4. Futuristic Bundi Street Lamps (Golden & Cyan lanterns)
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.4,
    });
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, archDarkMat);
      pole.position.y = 2.6;
      lamp.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.45), lampMat);
      head.position.set(-side * 0.45, 5.15, 0);
      lamp.add(head);

      lamp.position.set(side * 7.8, 0, 22 - Math.floor(i / 2) * 30);
      this.scene.add(lamp);
      this.streetLamps.push(lamp);
    }

    // 5. Futuristic Bundi Rajasthani Havelis & Street Shops
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bGroup = createBundiBuilding(this.textures, i);
      const width = 9.5 + ((i * 7) % 7);
      const xOffset = side * (14.5 + width * 0.5 + (i % 3) * 3.0);
      const zPos = 25 - Math.floor(i / 2) * 20;
      bGroup.position.set(xOffset, 0, zPos);
      this.scene.add(bGroup);
      this.buildings.push(bGroup);
    }

    // 6. Giant Bundi Holographic Advertisements
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bbGroup = new THREE.Group();
      const tex = this.textures.billboardTextures[i % this.textures.billboardTextures.length];

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 5.75),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
        })
      );
      screen.position.y = 10.5;
      screen.rotation.y = side * -0.35;
      bbGroup.add(screen);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.28, 10.5, 8),
        archDarkMat
      );
      pole.position.y = 5.25;
      bbGroup.add(pole);

      bbGroup.position.set(side * 12.2, 0, -24 - i * 40);
      this.scene.add(bbGroup);
      this.billboards.push(bbGroup);
    }
  }

  private buildPlayer(): void {
    this.playerCar = createPlayerCar(this.textures, this.isSoftwareGl);
    this.playerCar.root.position.set(0, 0, 0);
    this.scene.add(this.playerCar.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildParticles(): void {
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: new THREE.Color(1, 1, 1),
      });
    }
    this.particlePositions = new Float32Array(this.MAX_PARTICLES * 3);
    this.particleColors = new Float32Array(this.MAX_PARTICLES * 3);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3)
    );
    this.particleGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.particleColors, 3)
    );

    const mat = new THREE.PointsMaterial({
      size: 0.45,
      map: this.textures.sparkSprite,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  private buildSpeedLines(): void {
    const count = this.isMobileDevice ? 55 : 90;
    this.speedLinePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.speedLinePositions[i * 3] = (Math.random() - 0.5) * 26;
      this.speedLinePositions[i * 3 + 1] = 0.6 + Math.random() * 8;
      this.speedLinePositions[i * 3 + 2] = -Math.random() * 140;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.speedLinePositions, 3)
    );
    const mat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.28,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.speedLines = new THREE.Points(geo, mat);
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);
  }

  private emitBurst(
    originX: number,
    originY: number,
    originZ: number,
    count: number,
    hexColor: number,
    spread = 9
  ): void {
    const targetCount = this.isMobileDevice ? Math.max(2, Math.ceil(count * 0.55)) : count;
    let spawned = 0;
    for (let i = 0; i < this.MAX_PARTICLES && spawned < targetCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.set(
          originX + (Math.random() - 0.5) * 0.6,
          originY + Math.random() * 0.4,
          originZ + (Math.random() - 0.5) * 0.6
        );
        p.vel.set(
          (Math.random() - 0.5) * spread,
          2.5 + Math.random() * spread * 0.65,
          (Math.random() - 0.5) * spread + 4
        );
        p.maxLife = 0.38 + Math.random() * 0.48;
        p.life = p.maxLife;
        p.color.setHex(hexColor);
        spawned++;
      }
    }
  }

  private spawnDiamondCelebrationRings(x: number, z: number): void {
    const colors = [0xfacc15, 0x00e5ff, 0xc084fc];
    colors.forEach((hex, idx) => {
      const geo = new THREE.TorusGeometry(0.75 + idx * 0.2, 0.07, 8, 28);
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, 0.35 + idx * 0.25, z);
      this.scene.add(mesh);
      this.celebrationRings.push({
        mesh,
        life: 0.62 + idx * 0.08,
        maxLife: 0.62 + idx * 0.08,
      });
    });
  }

  // ==================== PUBLIC CONTROLS & LIFECYCLE ====================

  public setControl(key: keyof ControlState, pressed: boolean): void {
    this.controls[key] = pressed;
  }

  public clearControls(): void {
    this.controls.left = false;
    this.controls.right = false;
    this.controls.accelerate = false;
    this.controls.brake = false;
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    this.pushHudSnapshot(true);
    return this.cameraMode;
  }

  public startGame(): void {
    this.audio.unlock();
    this.audio.clearVoiceQueue();
    this.clearDynamicEntities();

    const tuning = DIFFICULTY_TUNINGS[this.difficulty];
    this.playerX = 0;
    this.playerVx = 0;
    this.forwardSpeed = 0;
    this.distanceMeters = 0;
    this.score = 0;
    this.maxHealth = tuning.maxHealth;
    this.health = tuning.maxHealth;
    this.coins = 0;
    this.diamonds = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.topSpeedKmh = 0;

    this.currentLocation = 'बालचंद पाड़ा • बूंदी';
    this.discoveredLocations = [];
    this.unlockedLandmarkIds.clear();
    this.activeRaceSeconds = 0;
    this.nextLandmarkSpawnSeconds = 15;
    this.nextLandmarkIndex = 0;
    this.locationNotification = null;
    this.locationNotifTimer = 0;
    this.floatingScoreNotice = null;
    this.floatingScoreTimer = 0;

    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.luvWobbleTimer = 0;
    this.spawnDistanceAccum = 0;
    this.nextSpawnInterval = tuning.spawnBaseInterval;
    this.distanceSinceLastDiamond = 0;
    this.distanceSinceLastCoin = 0;
    this.distanceSinceLastRepair = 0;
    this.commentaryTimer = 1.8;
    this.recentCommentaryKeys = [];
    this.startSequenceTimer = 3.8;

    this.playerCar.root.position.set(0, 0, 0);
    this.playerCar.bodyGroup.rotation.set(0, 0, 0);
    this.playerCar.luvTorso.rotation.set(0, 0, 0);
    this.playerCar.luvHead.rotation.set(0, 0, 0);

    this.phase = 'starting';
    this.audio.playEngineRev();
    this.audio.startMusic();
    this.audio.setEngineState(true, 0.15, false);

    // Priority 5: Original Race Start Dialogue!
    this.audio.queueVoice('start', 5, () => {
      if (this.phase === 'starting' && !this.disposed) {
        this.beginActiveRace();
      }
    });

    this.pushHudSnapshot(true);
  }

  private beginActiveRace(): void {
    this.phase = 'playing';
    this.forwardSpeed = DIFFICULTY_TUNINGS[this.difficulty].initialSpeed;
    this.pushHudSnapshot(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.clearControls();
    this.audio.setEngineState(false, 0, false);
    this.pushHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.clock.getDelta();
    this.pushHudSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.pauseGame();
    else if (this.phase === 'paused') this.resumeGame();
  }

  public returnToMenu(): void {
    this.clearControls();
    this.clearDynamicEntities();
    this.audio.clearVoiceQueue();
    this.audio.stopMusic();
    this.audio.setEngineState(false, 0, false);

    this.phase = 'menu';
    this.playerX = 0;
    this.playerVx = 0;
    this.forwardSpeed = 0;
    this.locationNotification = null;
    this.floatingScoreNotice = null;
    this.playerCar.root.position.set(0, 0, 0);
    this.playerCar.bodyGroup.rotation.set(0, 0, 0);
    this.playerCar.luvTorso.rotation.set(0, 0, 0);
    this.playerCar.luvHead.rotation.set(0, 0, 0);
    this.pushHudSnapshot(true);
  }

  private clearDynamicEntities(): void {
    this.obstacles.forEach((o) => {
      this.scene.remove(o.group);
      o.dispose();
    });
    this.obstacles = [];

    this.collectibles.forEach((c) => {
      this.scene.remove(c.group);
      c.dispose();
    });
    this.collectibles = [];

    this.landmarkSigns.forEach((s) => {
      this.scene.remove(s.group);
      s.dispose();
    });
    this.landmarkSigns = [];

    this.celebrationRings.forEach((r) => {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    });
    this.celebrationRings = [];
  }

  // ==================== MAIN GAME LOOP ====================

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    this.updateScene(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateScene(dt: number): void {
    const elapsed = this.clock.elapsedTime;

    if (this.phase === 'paused') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.25);
      return;
    }

    if (this.phase === 'menu') {
      this.menuOrbitAngle += dt * 0.35;
      const scrollSpeed = 14;
      this.scrollEnvironment(scrollSpeed, dt);
      this.animateCarVisuals(scrollSpeed, 0, false, elapsed, dt);

      const portraitBoost = this.camera.aspect < 1 ? Math.min(18, (1 - this.camera.aspect) * 28) : 0;
      const orbitDist = 5.6 + (this.camera.aspect < 1 ? 1.5 : 0);
      _camTargetPos.set(
        Math.sin(this.menuOrbitAngle) * orbitDist,
        2.15 + Math.sin(elapsed * 0.9) * 0.22,
        Math.cos(this.menuOrbitAngle) * orbitDist
      );
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-4 * dt));
      _camLookAt.set(0, 0.85, -0.2);
      this.camera.lookAt(_camLookAt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54 + portraitBoost, 4, dt);
      this.camera.updateProjectionMatrix();
      this.updateParticles(dt);
      return;
    }

    if (this.phase === 'starting') {
      this.startSequenceTimer -= dt;
      const revSpeed = THREE.MathUtils.damp(this.forwardSpeed, 14, 2.5, dt);
      this.forwardSpeed = revSpeed;
      this.scrollEnvironment(revSpeed, dt);
      this.animateCarVisuals(revSpeed, 0, true, elapsed, dt);

      this.playerCar.luvHead.rotation.x = Math.sin(elapsed * 10) * 0.12;
      this.updateGameplayCamera(dt, false);
      this.updateParticles(dt);

      if (this.startSequenceTimer <= 0) {
        this.beginActiveRace();
      }
      return;
    }

    if (this.phase === 'gameover') {
      this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, 0, 2.8, dt);
      this.scrollEnvironment(this.forwardSpeed, dt);

      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.12;
        this.emitBurst(this.playerX, 0.9, -1.6, 2, 0x64748b, 2.2);
      }

      this.playerCar.luvTorso.rotation.x = THREE.MathUtils.damp(
        this.playerCar.luvTorso.rotation.x,
        0.38,
        5,
        dt
      );
      this.playerCar.luvHead.rotation.x = THREE.MathUtils.damp(
        this.playerCar.luvHead.rotation.x,
        0.55,
        5,
        dt
      );
      this.playerCar.luvHead.rotation.z = Math.sin(elapsed * 2.5) * 0.15;
      this.playerCar.bodyGroup.rotation.z = THREE.MathUtils.damp(
        this.playerCar.bodyGroup.rotation.z,
        0.09,
        4,
        dt
      );

      this.menuOrbitAngle += dt * 0.45;
      _camTargetPos.set(
        this.playerX + Math.sin(this.menuOrbitAngle) * 5.2,
        2.3,
        Math.cos(this.menuOrbitAngle) * 5.2
      );
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.5 * dt));
      _camLookAt.set(this.playerX, 0.85, 0);
      this.camera.lookAt(_camLookAt);
      this.updateParticles(dt);
      this.updateCelebrationRings(dt);
      return;
    }

    // ==================== ACTIVE GAMEPLAY ('playing') ====================
    const tuning = DIFFICULTY_TUNINGS[this.difficulty];
    const difficultyRatio = Math.min(1, this.distanceMeters / tuning.rampDistance);
    let baseCruise = tuning.initialSpeed + difficultyRatio * tuning.maxBonusSpeed;

    if (this.difficulty === 'easy') {
      // Easy Mode: Cruise steadily around ~200 KM/H for ~65s, then ramp up to ~350 KM/H
      if (this.activeRaceSeconds <= 65) {
        const earlyRamp = Math.min(1, this.activeRaceSeconds / 10);
        const holdDrift = this.activeRaceSeconds / 65;
        baseCruise = tuning.initialSpeed + earlyRamp * 4.5 + holdDrift * 3.0; // ~186 -> ~215 KM/H
      } else {
        const t = Math.min(1, (this.activeRaceSeconds - 65) / 65);
        const smooth = t * t * (3 - 2 * t);
        baseCruise = 56.5 + smooth * 35.6; // ~215 KM/H -> ~350 KM/H
      }
    }

    let targetSpeed = baseCruise;
    if (this.controls.accelerate) {
      targetSpeed =
        this.difficulty === 'easy'
          ? Math.min(92.6, baseCruise * 1.24)
          : targetSpeed * 1.3;
    } else if (this.controls.brake) {
      targetSpeed *= 0.56;
    }

    this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, targetSpeed, 4.2, dt);

    // Smooth steering physics scaled by difficulty
    const steerInput = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
    const easyLatFactor =
      this.difficulty === 'easy' ? Math.min(1, this.forwardSpeed / 88) : difficultyRatio;
    const maxLatSpeed =
      tuning.maxLatSpeed + easyLatFactor * (this.difficulty === 'easy' ? 3.2 : 2.8);
    const targetVx = steerInput * maxLatSpeed;
    this.playerVx = THREE.MathUtils.damp(
      this.playerVx,
      targetVx,
      tuning.steerResponse,
      dt
    );
    this.playerX += this.playerVx * dt;

    if (Math.abs(steerInput) > 0 && Math.abs(this.playerVx) > 4) {
      this.audio.playTireSwerve();
    }

    if (this.playerX < -TRACK_HALF_WIDTH) {
      this.playerX = -TRACK_HALF_WIDTH;
      this.playerVx = Math.max(0, this.playerVx);
    } else if (this.playerX > TRACK_HALF_WIDTH) {
      this.playerX = TRACK_HALF_WIDTH;
      this.playerVx = Math.min(0, this.playerVx);
    }

    this.playerCar.root.position.x = this.playerX;

    const distDelta = this.forwardSpeed * dt;
    const metersDelta = distDelta * 0.85;
    this.distanceMeters += metersDelta;
    this.distanceSinceLastDiamond += metersDelta;
    this.distanceSinceLastCoin += metersDelta;
    this.distanceSinceLastRepair += metersDelta;
    this.activeRaceSeconds += dt;
    this.score += distDelta * (1.2 + (this.controls.accelerate ? 0.6 : 0));

    const speedKmh = Math.round(this.forwardSpeed * 3.8);
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

    this.audio.setEngineState(
      true,
      this.forwardSpeed / 70,
      this.controls.accelerate
    );

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.luvWobbleTimer > 0) this.luvWobbleTimer -= dt;

    if (this.locationNotifTimer > 0) {
      this.locationNotifTimer -= dt;
      if (this.locationNotifTimer <= 0) {
        this.locationNotification = null;
      }
    }

    if (this.floatingScoreTimer > 0) {
      this.floatingScoreTimer -= dt;
      if (this.floatingScoreTimer <= 0) {
        this.floatingScoreNotice = null;
      }
    }

    // Continuous lively Hindi commentary (pauses briefly right before a landmark so landmark name speaks immediately)
    const landmarkApproaching =
      this.landmarkSigns.some((s) => !s.triggered) ||
      this.activeRaceSeconds >= this.nextLandmarkSpawnSeconds - 2.0;
    if (!this.audio.isVoiceBusy() && !landmarkApproaching) {
      this.commentaryTimer -= dt;
      if (this.commentaryTimer <= 0) {
        this.triggerRandomCommentary();
        this.commentaryTimer = 4.0 + Math.random() * 2.2;
      }
    }

    // Progressive Bundi Landmark Signboards & Location Discovery
    this.updateBundiLandmarkProgression(dt);

    // Scroll world & spawn waves
    this.scrollEnvironment(this.forwardSpeed, dt);
    this.spawnDistanceAccum += distDelta;
    if (this.spawnDistanceAccum >= this.nextSpawnInterval) {
      this.spawnDistanceAccum = 0;
      this.nextSpawnInterval =
        Math.max(
          tuning.spawnMinInterval,
          tuning.spawnBaseInterval - difficultyRatio * 10
        ) +
        Math.random() * 6;
      this.spawnWave(difficultyRatio, tuning);
    }

    this.updateObstaclesAndCollisions(dt, tuning);
    this.updateCollectibles(dt, tuning);
    this.animateCarVisuals(
      this.forwardSpeed,
      steerInput,
      this.controls.accelerate,
      elapsed,
      dt
    );
    this.updateGameplayCamera(dt, this.controls.accelerate);
    this.updateParticles(dt);
    this.updateCelebrationRings(dt);

    if (this.health <= 40) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.09;
        this.emitBurst(this.playerX, 0.85, -1.5, 1, 0x94a3b8, 1.8);
      }
    }

    this.pushHudSnapshot(false);
  }

  private triggerRandomCommentary(): void {
    const candidates = NORMAL_DRIVING_KEYS.filter(
      (k) => !this.recentCommentaryKeys.includes(k)
    );
    const pool = candidates.length > 0 ? candidates : NORMAL_DRIVING_KEYS;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.recentCommentaryKeys.push(chosen);
    if (this.recentCommentaryKeys.length > 4) {
      this.recentCommentaryKeys.shift();
    }
    this.audio.queueVoice(chosen, 1);
  }

  private updateBundiLandmarkProgression(dt: number): void {
    // Spawn next landmark signboard every ~20 seconds
    if (this.activeRaceSeconds >= this.nextLandmarkSpawnSeconds) {
      const lm = BUNDI_LANDMARKS[this.nextLandmarkIndex % BUNDI_LANDMARKS.length];
      this.nextLandmarkIndex++;
      this.nextLandmarkSpawnSeconds = this.activeRaceSeconds + 20;

      const tex = this.textures.landmarkTextures[lm.id];
      if (tex) {
        const built = createLandmarkSignboardMesh(tex);
        built.group.position.set(0, 0, -160);
        this.scene.add(built.group);
        this.landmarkSigns.push({
          group: built.group,
          dispose: built.dispose,
          z: -160,
          landmarkIndex: (this.nextLandmarkIndex - 1) % BUNDI_LANDMARKS.length,
          triggered: false,
        });
      }
    }

    // Move active landmark signboards toward camera and unlock Location Discovered as LUV passes under
    for (let i = this.landmarkSigns.length - 1; i >= 0; i--) {
      const sign = this.landmarkSigns[i];
      sign.z += this.forwardSpeed * dt;
      sign.group.position.z = sign.z;

      if (!sign.triggered && sign.z >= -4) {
        sign.triggered = true;
        // Keep exact ~20s cadence between reached landmarks
        this.nextLandmarkSpawnSeconds = Math.max(
          this.nextLandmarkSpawnSeconds,
          this.activeRaceSeconds + 15.5
        );
        const lm = BUNDI_LANDMARKS[sign.landmarkIndex];
        if (lm) {
          const isLastLandmark = sign.landmarkIndex === BUNDI_LANDMARKS.length - 1;
          this.currentLocation = isLastLandmark
            ? 'अरे वाह यार! कोटा पहुँच गए!'
            : lm.nameHi;
          if (!this.unlockedLandmarkIds.has(lm.id)) {
            this.unlockedLandmarkIds.add(lm.id);
            this.discoveredLocations = [...this.discoveredLocations, lm.nameHi];
          }
          this.locationNotification = {
            id: `${lm.id}_${Date.now()}`,
            landmarkName: isLastLandmark
              ? 'अरे वाह यार! तुम तो बहुत अच्छा खेल रहे हो, कोटा पहुँच गए!'
              : lm.nameHi,
            region: isLastLandmark
              ? `${lm.nameHi} • कोटा पहुँच गए!`
              : 'BALCHAND PARA • BUNDI, RAJASTHAN',
            timestamp: Date.now(),
          };
          this.locationNotifTimer = isLastLandmark ? 5.2 : 3.6;

          this.audio.playLocationUnlock();
          this.audio.queueLocationAnnouncement(
            lm.nameHi,
            lm.announcerSpeaker,
            lm.nameRoman,
            isLastLandmark
          );
          this.pushHudSnapshot(true);
        }
      }

      if (sign.z > 28) {
        this.scene.remove(sign.group);
        sign.dispose();
        this.landmarkSigns.splice(i, 1);
      }
    }
  }

  private scrollEnvironment(speed: number, dt: number): void {
    const move = speed * dt;

    this.textures.roadColor.offset.y += move * 0.014;
    this.textures.roadRoughness.offset.y += move * 0.014;

    for (const arch of this.arches) {
      arch.position.z += move;
      if (arch.position.z > 28) arch.position.z -= 256;
    }

    for (const lamp of this.streetLamps) {
      lamp.position.z += move;
      if (lamp.position.z > 28) lamp.position.z -= 240;
    }

    for (const b of this.buildings) {
      b.position.z += move;
      if (b.position.z > 35) b.position.z -= 240;
    }

    for (const bb of this.billboards) {
      bb.position.z += move;
      if (bb.position.z > 35) bb.position.z -= 240;
    }

    const speedFactor = Math.max(0.4, speed / 30);
    for (let i = 0; i < this.speedLinePositions.length; i += 3) {
      this.speedLinePositions[i + 2] += move * 1.9 * speedFactor;
      if (this.speedLinePositions[i + 2] > 14) {
        this.speedLinePositions[i] = (Math.random() - 0.5) * 26;
        this.speedLinePositions[i + 1] = 0.6 + Math.random() * 8;
        this.speedLinePositions[i + 2] = -130 - Math.random() * 20;
      }
    }
    this.speedLines.geometry.attributes.position.needsUpdate = true;
    const slMat = this.speedLines.material as THREE.PointsMaterial;
    slMat.opacity = Math.min(0.85, 0.2 + (speed / 85) * 0.65);
  }

  private spawnWave(difficultyRatio: number, tuning: DifficultyTuning): void {
    const laneIndices = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    let obstacleCount: number;
    if (this.difficulty === 'easy') {
      // Easy mode: brisk pace with 1-2 obstacles so dodging feels engaging
      const twoChance = 0.25 + difficultyRatio * 0.45;
      obstacleCount = Math.random() < twoChance ? 2 : 1;
    } else {
      const maxObs =
        difficultyRatio > 0.4
          ? tuning.maxWaveObstacles
          : Math.max(1, tuning.maxWaveObstacles - 1);
      obstacleCount = 1 + Math.floor(Math.random() * maxObs);
    }

    const occupiedLanes = new Set<number>();
    const spawnZ = -182;

    for (let i = 0; i < obstacleCount; i++) {
      const lane = laneIndices[i];
      occupiedLanes.add(lane);
      const laneX = LANE_CENTERS[lane];

      const roll = Math.random();
      let kind: ObstacleKind = 'car';
      if (roll < 0.28) kind = 'car';
      else if (roll < 0.46) kind = 'cyclist';
      else if (roll < 0.64) kind = 'barrier';
      else if (roll < 0.82) kind = 'energy_block';
      else if (
        roll < 0.92 &&
        (this.difficulty !== 'easy' ? difficultyRatio > 0.15 : difficultyRatio > 0.35)
      ) {
        kind = 'moving_drone';
      } else {
        kind = 'hazard';
      }

      const built = createObstacleMesh(
        kind,
        this.textures,
        i + Math.floor(Math.random() * 3)
      );
      built.group.position.set(laneX, 0, spawnZ - i * 8);
      this.scene.add(built.group);

      const relSpeed =
        kind === 'car'
          ? this.difficulty === 'easy'
            ? 10 + Math.random() * 4
            : 12 + Math.random() * 6
          : kind === 'cyclist'
          ? 5
          : 0;

      this.obstacles.push({
        id: this.nextObstacleId++,
        kind,
        group: built.group,
        dispose: built.dispose,
        x: laneX,
        baseX: laneX,
        z: spawnZ - i * 8,
        radiusX: built.radiusX * tuning.hitboxScale,
        radiusZ: built.radiusZ * tuning.hitboxScale,
        relativeSpeed: relSpeed,
        swayAmp: kind === 'moving_drone' ? 2.1 * tuning.droneSwayScale : 0,
        swayFreq: (1.8 + Math.random() * 1.0) * tuning.droneSwayScale,
        swayPhase: Math.random() * Math.PI * 2,
        hit: false,
      });
    }

    // Collectibles in free safe lanes:
    // Diamonds = VERY RARE special reward (~460m+ minimum spacing)
    // Coins = UNCOMMON (~170m+ minimum spacing, 1-2 per group)
    const freeLane = laneIndices.find((l) => !occupiedLanes.has(l));
    if (freeLane !== undefined) {
      const cx = LANE_CENTERS[freeLane];

      const canRepair =
        this.health < this.maxHealth * 0.65 &&
        this.distanceSinceLastRepair >= 240 &&
        Math.random() < 0.35;

      const canDiamond =
        this.distanceSinceLastDiamond >= 460 && Math.random() < 0.32;

      const canCoin =
        this.distanceSinceLastCoin >= 170 && Math.random() < 0.42;

      if (canRepair) {
        this.distanceSinceLastRepair = 0;
        const rep = createCollectibleMesh('repair');
        rep.group.position.set(cx, 0, spawnZ - 4);
        this.scene.add(rep.group);
        this.collectibles.push({
          kind: 'repair',
          group: rep.group,
          dispose: rep.dispose,
          x: cx,
          z: spawnZ - 4,
          collected: false,
        });
      } else if (canDiamond) {
        this.distanceSinceLastDiamond = 0;
        const dia = createCollectibleMesh('diamond');
        dia.group.position.set(cx, 0, spawnZ - 4);
        this.scene.add(dia.group);
        this.collectibles.push({
          kind: 'diamond',
          group: dia.group,
          dispose: dia.dispose,
          x: cx,
          z: spawnZ - 4,
          collected: false,
        });
      } else if (canCoin) {
        this.distanceSinceLastCoin = 0;
        const coinLineCount = 1 + Math.floor(Math.random() * 2);
        for (let c = 0; c < coinLineCount; c++) {
          const coin = createCollectibleMesh('coin');
          const cz = spawnZ - c * 4.8;
          coin.group.position.set(cx, 0, cz);
          this.scene.add(coin.group);
          this.collectibles.push({
            kind: 'coin',
            group: coin.group,
            dispose: coin.dispose,
            x: cx,
            z: cz,
            collected: false,
          });
        }
      }
    }
  }

  private updateObstaclesAndCollisions(dt: number, tuning: DifficultyTuning): void {
    const elapsed = this.clock.elapsedTime;
    const playerHalfW = 0.88 * tuning.hitboxScale;
    const playerHalfL = 1.98 * tuning.hitboxScale;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      const effectiveSpeed = Math.max(6, this.forwardSpeed - obs.relativeSpeed);
      obs.z += effectiveSpeed * dt;

      if (obs.kind === 'moving_drone') {
        obs.x = THREE.MathUtils.clamp(
          obs.baseX + Math.sin(elapsed * obs.swayFreq + obs.swayPhase) * obs.swayAmp,
          -TRACK_HALF_WIDTH + 0.5,
          TRACK_HALF_WIDTH - 0.5
        );
      }

      obs.group.position.set(obs.x, 0, obs.z);

      const spinPart = obs.group.getObjectByName('spinCore');
      if (spinPart) {
        spinPart.rotation.y += dt * 3.2;
      }

      if (!obs.hit && this.invulnTimer <= 0) {
        const dx = Math.abs(this.playerX - obs.x);
        const dz = Math.abs(obs.z);
        if (dx < playerHalfW + obs.radiusX && dz < playerHalfL + obs.radiusZ) {
          obs.hit = true;
          this.handleCollision(obs, tuning);
        }
      }

      if (obs.z > 24) {
        this.scene.remove(obs.group);
        obs.dispose();
        this.obstacles.splice(i, 1);
      }
    }
  }

  private handleCollision(obs: ActiveObstacle, tuning: DifficultyTuning): void {
    const baseDamage = obs.kind === 'car' ? 24 : obs.kind === 'moving_drone' ? 22 : 18;
    const damage = Math.max(6, Math.round(baseDamage * tuning.damageMultiplier));

    this.health = Math.max(0, this.health - damage);
    this.combo = 0;
    this.invulnTimer = tuning.invulnDuration;
    this.hitstopTimer = 0.045;
    this.shakeIntensity = 0.68;
    this.damageFlash = 1.0;
    this.luvWobbleTimer = 1.15;

    obs.x += this.playerX <= obs.x ? 2.4 : -2.4;
    obs.group.rotation.y = (Math.random() - 0.5) * 1.1;
    this.forwardSpeed = Math.max(tuning.initialSpeed * 0.8, this.forwardSpeed * 0.75);

    this.emitBurst(
      (this.playerX + obs.x) * 0.5,
      0.85,
      obs.z * 0.5 - 0.8,
      36,
      0xff9f1c,
      12
    );
    this.emitBurst(this.playerX, 0.7, -1.6, 18, 0x00e5ff, 9);

    const isCyclist = obs.kind === 'cyclist';
    this.audio.playCollision(isCyclist);

    if (this.health <= 0) {
      this.triggerGameOver();
    } else {
      // Priority 4: Collision Reactions (Original + Angry Cyclist dialogue!)
      let collisionKey: VoiceEventKey;
      if (isCyclist) {
        collisionKey = 'collision_cyclist';
      } else {
        collisionKey = COLLISION_KEYS[this.collisionToggle % COLLISION_KEYS.length];
        this.collisionToggle++;
      }
      this.audio.queueVoice(collisionKey, 4);
    }

    this.pushHudSnapshot(true);
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.clearControls();
    this.audio.setEngineState(false, 0, false);
    this.audio.stopMusic();
    this.audio.playGameOverSfx();

    // Priority 5: Original Game Over Dialogue!
    this.audio.queueVoice('gameover', 5);

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.saveBestScore(this.bestScore);
    }

    this.pushHudSnapshot(true);
  }

  private updateCollectibles(dt: number, tuning: DifficultyTuning): void {
    const playerHalfW = tuning.magnetRadius;
    const playerHalfL = 2.4;
    const elapsed = this.clock.elapsedTime;

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const item = this.collectibles[i];
      item.z += this.forwardSpeed * dt;
      item.group.position.z = item.z;
      item.group.rotation.y += dt * (item.kind === 'diamond' ? 2.8 : 3.4);
      item.group.position.y = Math.sin(elapsed * 5 + i) * 0.16;

      if (item.kind === 'diamond') {
        const ring = item.group.getObjectByName('diamondRing');
        if (ring) {
          ring.rotation.z += dt * 3.5;
          ring.rotation.y += dt * 2.2;
        }
      }

      if (!item.collected) {
        const dx = Math.abs(this.playerX - item.x);
        const dz = Math.abs(item.z);
        if (dx < playerHalfW && dz < playerHalfL) {
          item.collected = true;
          if (item.kind === 'diamond') {
            this.diamonds += 1;
            this.combo += 1;
            this.comboTimer = 4.2;
            const pts = 500 + Math.min(this.combo - 1, 4) * 75;
            this.score += pts;

            this.floatingScoreNotice = {
              id: this.nextNoticeId++,
              text: `+${pts} DIAMOND!`,
            };
            this.floatingScoreTimer = 1.85;

            this.audio.playDiamondCelebration();
            this.emitBurst(item.x, 1.0, item.z, 26, 0xfacc15, 11);
            this.emitBurst(item.x, 1.0, item.z, 24, 0x00e5ff, 10);
            this.spawnDiamondCelebrationRings(this.playerX, 0);

            // Priority 3: Male Diamond Praise Dialogue Only
            this.audio.queueVoice('diamond_1', 3);
          } else if (item.kind === 'coin') {
            this.coins += 1;
            this.combo += 1;
            this.comboTimer = 3.2;
            const pts = 100 * Math.min(this.combo, 5);
            this.score += pts;
            this.audio.playCoinPickup(this.combo);
            this.emitBurst(item.x, 0.9, item.z, 14, 0xfacc15, 7);
          } else {
            this.health = Math.min(this.maxHealth, this.health + 28);
            this.score += 150;
            this.audio.playRepairPickup();
            this.emitBurst(item.x, 0.9, item.z, 18, 0x34d399, 8);
          }
          this.scene.remove(item.group);
          item.dispose();
          this.collectibles.splice(i, 1);
          this.pushHudSnapshot(true);
          continue;
        }
      }

      if (item.z > 20) {
        this.scene.remove(item.group);
        item.dispose();
        this.collectibles.splice(i, 1);
      }
    }
  }

  private updateCelebrationRings(dt: number): void {
    for (let i = this.celebrationRings.length - 1; i >= 0; i--) {
      const r = this.celebrationRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.celebrationRings.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const scale = 1 + progress * 3.4;
      r.mesh.scale.set(scale, scale, 1);
      r.mesh.rotation.z += dt * 4;
      r.mesh.position.x = this.playerX;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.9;
    }
  }

  private animateCarVisuals(
    speed: number,
    steerInput: number,
    boosting: boolean,
    elapsed: number,
    dt: number
  ): void {
    const wheelSpin = (speed * dt) / 0.38;
    for (const w of this.playerCar.wheels) {
      w.rotation.x -= wheelSpin;
    }

    const targetWheelAngle = -steerInput * 0.28;
    for (const fp of this.playerCar.frontWheelPivots) {
      fp.rotation.y = THREE.MathUtils.damp(fp.rotation.y, targetWheelAngle, 14, dt);
    }
    this.playerCar.steeringWheel.rotation.z = THREE.MathUtils.damp(
      this.playerCar.steeringWheel.rotation.z,
      -steerInput * 0.65,
      14,
      dt
    );

    const targetRoll = -this.playerVx * 0.012;
    this.playerCar.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.playerCar.bodyGroup.rotation.z,
      targetRoll,
      12,
      dt
    );
    const targetPitch = boosting ? 0.032 : this.controls.brake ? -0.038 : 0;
    this.playerCar.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.playerCar.bodyGroup.rotation.x,
      targetPitch,
      8,
      dt
    );

    const speedRatio = Math.min(1, speed / 80);
    const targetNeedle = 1.2 - speedRatio * 2.4;
    this.playerCar.speedoNeedle.rotation.z = THREE.MathUtils.damp(
      this.playerCar.speedoNeedle.rotation.z,
      targetNeedle,
      10,
      dt
    );

    const flameScale =
      (0.55 + speedRatio * 0.8 + (boosting ? 0.65 : 0)) *
      (0.9 + Math.sin(elapsed * 45) * 0.14);
    for (const flame of this.playerCar.thrusterFlames) {
      flame.scale.set(1, 1, Math.max(0.25, flameScale));
    }

    if (this.damageFlash > 0.05) {
      this.playerCar.bodyPaintMat.emissive.setHex(0xef4444);
      this.playerCar.bodyPaintMat.emissiveIntensity = this.damageFlash * 1.4;
    } else {
      this.playerCar.bodyPaintMat.emissive.setHex(0x000000);
      this.playerCar.bodyPaintMat.emissiveIntensity = 0;
    }

    if (this.luvWobbleTimer > 0) {
      this.playerCar.luvHead.rotation.z = Math.sin(elapsed * 28) * 0.38;
      this.playerCar.luvHead.rotation.y = Math.cos(elapsed * 22) * 0.35;
      this.playerCar.luvTorso.rotation.z = Math.sin(elapsed * 18) * 0.18;
    } else {
      this.playerCar.luvTorso.rotation.z = THREE.MathUtils.damp(
        this.playerCar.luvTorso.rotation.z,
        -steerInput * 0.18,
        10,
        dt
      );
      this.playerCar.luvTorso.rotation.x = THREE.MathUtils.damp(
        this.playerCar.luvTorso.rotation.x,
        boosting ? -0.1 : 0,
        8,
        dt
      );
      this.playerCar.luvHead.rotation.z = THREE.MathUtils.damp(
        this.playerCar.luvHead.rotation.z,
        -steerInput * 0.2 + Math.sin(elapsed * 5) * 0.04,
        10,
        dt
      );
      this.playerCar.luvHead.rotation.y = THREE.MathUtils.damp(
        this.playerCar.luvHead.rotation.y,
        -steerInput * 0.24,
        10,
        dt
      );
    }
  }

  private updateGameplayCamera(dt: number, boosting: boolean): void {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    }
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.7;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.5;

    const portraitBoost = this.camera.aspect < 1 ? Math.min(18, (1 - this.camera.aspect) * 30) : 0;

    if (this.cameraMode === 'cockpit') {
      _camTargetPos.set(
        this.playerX + shakeX * 0.45,
        1.52 + shakeY * 0.45,
        0.16
      );
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-22 * dt));
      _camLookAt.set(this.playerX + this.playerVx * 0.12, 1.08, -18);
      this.camera.lookAt(_camLookAt);
      this.camera.rotation.z = THREE.MathUtils.damp(
        this.camera.rotation.z,
        -this.playerVx * 0.008,
        10,
        dt
      );
      const targetFov = (boosting ? 80 : 72) + portraitBoost * 0.65;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const portraitZOffset = this.camera.aspect < 1 ? 1.35 : 0;
    _camTargetPos.set(
      this.playerX * 0.82 + shakeX,
      2.65 + shakeY,
      6.45 + portraitZOffset + (boosting ? 0.6 : 0)
    );
    this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-10 * dt));
    _camLookAt.set(this.playerX * 0.9, 1.05, -10);
    this.camera.lookAt(_camLookAt);
    this.camera.rotation.z = THREE.MathUtils.damp(
      this.camera.rotation.z,
      -this.playerVx * 0.006,
      8,
      dt
    );

    const targetFov =
      60 + portraitBoost + Math.min(18, (this.forwardSpeed / 80) * 14) + (boosting ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this.particlePositions[i * 3] = 0;
        this.particlePositions[i * 3 + 1] = -100;
        this.particlePositions[i * 3 + 2] = 0;
        continue;
      }
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -100;
        continue;
      }

      p.vel.y -= 12 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.05) {
        p.pos.y = 0.05;
        p.vel.y *= -0.45;
      }

      const alpha = p.life / p.maxLife;
      this.particlePositions[i * 3] = p.pos.x;
      this.particlePositions[i * 3 + 1] = p.pos.y;
      this.particlePositions[i * 3 + 2] = p.pos.z;

      this.particleColors[i * 3] = p.color.r * alpha;
      this.particleColors[i * 3 + 1] = p.color.g * alpha;
      this.particleColors[i * 3 + 2] = p.color.b * alpha;
    }

    if (anyActive || this.particleGeo.attributes.position.needsUpdate === false) {
      this.particleGeo.attributes.position.needsUpdate = true;
      this.particleGeo.attributes.color.needsUpdate = true;
    }
  }

  private pushHudSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 50) return;
    this.lastHudPush = now;

    this.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      difficulty: this.difficulty,
      speedKmh: Math.round(this.forwardSpeed * 3.8),
      distanceMeters: Math.floor(this.distanceMeters),
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      coins: this.coins,
      diamonds: this.diamonds,
      combo: this.combo,
      boostActive: this.controls.accelerate && this.phase === 'playing',
      damageFlash: this.damageFlash,
      topSpeedKmh: this.topSpeedKmh,
      currentLocation: this.currentLocation,
      discoveredLocations: this.discoveredLocations,
      locationNotification: this.locationNotification,
      floatingScoreNotice: this.floatingScoreNotice,
      activeDialogue: this.activeDialogue,
    });
  }

  private handleResize = (): void => {
    if (this.disposed || !this.container) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.audio.setVoiceDisplayListener(null);

    this.clearDynamicEntities();
    this.playerCar.dispose();
    this.textures.dispose();
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.speedLines.geometry.dispose();
    (this.speedLines.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
