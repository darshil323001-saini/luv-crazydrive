import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface PlayerCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  steeringWheel: THREE.Group;
  speedoNeedle: THREE.Mesh;
  luvTorso: THREE.Group;
  luvHead: THREE.Group;
  thrusterFlames: THREE.Mesh[];
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  headlightL: THREE.SpotLight | null;
  dispose: () => void;
}

export type ObstacleKind =
  | 'car'
  | 'barrier'
  | 'energy_block'
  | 'moving_drone'
  | 'hazard'
  | 'cyclist';

export type CollectibleKind = 'coin' | 'repair' | 'diamond';

export function createPlayerCar(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): PlayerCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const bodyPaintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x091638,
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.45,
      iridescenceIOR: 1.35,
    })
  );

  const carbonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d1322,
      metalness: 0.45,
      roughness: 0.62,
    })
  );

  const titaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.92,
      roughness: 0.22,
    })
  );

  const neonBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00d8ff,
      emissiveIntensity: 2.8,
      roughness: 0.18,
      metalness: 0.12,
    })
  );

  const neonPurpleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.12,
    })
  );

  const holoHudMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const underglowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const canopyGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x99f6ff,
      metalness: 0.05,
      roughness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.8,
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 0.92,
      ior: 1.5,
      thickness: 0.3,
      depthWrite: false,
      clearcoat: 1.0,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      roughness: 0.88,
      metalness: 0.08,
    })
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.22,
      metalness: 0.94,
    })
  );

  // 1. Contact Shadow & Neon Underglow grounded at Y = 0.02 / 0.04
  const shadowGeo = track(new THREE.PlaneGeometry(3.3, 5.7));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const underglowPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.55, 5.1)),
    underglowMat
  );
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.y = 0.04;
  bodyGroup.add(underglowPlane);

  // 2. Sleek Cyber-Hypercar Extruded Chassis Silhouette
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.42, 0.22);
  sideShape.lineTo(2.3, 0.22);
  sideShape.lineTo(2.48, 0.38);
  sideShape.lineTo(1.88, 0.64);
  sideShape.lineTo(0.88, 0.76);
  sideShape.lineTo(0.32, 1.15);
  sideShape.lineTo(-0.98, 1.17);
  sideShape.lineTo(-1.92, 0.84);
  sideShape.lineTo(-2.44, 0.78);
  sideShape.closePath();

  const chassisGeo = track(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.66,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.09,
      bevelSegments: 4,
    })
  );
  chassisGeo.translate(0, 0, -0.83);
  chassisGeo.rotateY(Math.PI / 2);
  chassisGeo.computeVertexNormals();

  const chassisMesh = new THREE.Mesh(chassisGeo, bodyPaintMat);
  chassisMesh.castShadow = !isSoftwareGl;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // 3. High-Tech Carbon Splitter, Front Canards, Side Aero Pods & Energy Vents
  const splitterGeo = track(new THREE.BoxGeometry(2.16, 0.1, 5.12));
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.2, 0.04);
  splitter.castShadow = !isSoftwareGl;
  bodyGroup.add(splitter);

  // Front cyber-splitter blade & glowing nose grille
  const frontLip = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.24, 0.045, 0.22)),
    neonBlueMat
  );
  frontLip.position.set(0, 0.22, -2.54);
  bodyGroup.add(frontLip);

  const frontIntake = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.14, 0.14)),
    carbonMat
  );
  frontIntake.position.set(0, 0.34, -2.46);
  bodyGroup.add(frontIntake);

  [-1.08, 1.08].forEach((x) => {
    const canard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.14, 0.55)),
      titaniumMat
    );
    canard.position.set(x, 0.32, -2.28);
    canard.rotation.y = x < 0 ? 0.25 : -0.25;
    bodyGroup.add(canard);

    const canardEdge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.05, 0.58)),
      neonPurpleMat
    );
    canardEdge.position.set(x * 1.04, 0.35, -2.28);
    canardEdge.rotation.y = x < 0 ? 0.25 : -0.25;
    bodyGroup.add(canardEdge);

    // Side aero intake pods & dual neon energy veins
    const aeroPod = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.32, 2.35)),
      titaniumMat
    );
    aeroPod.position.set(x * 0.96, 0.45, 0.15);
    bodyGroup.add(aeroPod);

    const sideStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.06, 4.2)),
      neonBlueMat
    );
    sideStrip.position.set(x * 1.02, 0.28, 0.02);
    bodyGroup.add(sideStrip);

    const ventGlow = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.08, 1.45)),
      neonPurpleMat
    );
    ventGlow.position.set(x * 1.07, 0.52, 0.2);
    bodyGroup.add(ventGlow);
  });

  // Swept Laser Hood Blades & Cyber Reactor Core Strip
  const hoodStripGeo = track(new THREE.BoxGeometry(0.055, 0.04, 1.78));
  [-0.44, 0.44].forEach((x, idx) => {
    const strip = new THREE.Mesh(hoodStripGeo, neonBlueMat);
    strip.position.set(x, 0.74, -1.42);
    strip.rotation.y = idx === 0 ? -0.16 : 0.16;
    strip.rotation.x = 0.15;
    bodyGroup.add(strip);
  });

  const hoodCenterReactor = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.045, 0.95)),
    neonPurpleMat
  );
  hoodCenterReactor.position.set(0, 0.72, -1.48);
  hoodCenterReactor.rotation.x = 0.14;
  bodyGroup.add(hoodCenterReactor);

  // Split Laser-Blade Headlights
  [-0.68, 0.68].forEach((x) => {
    const mainBeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.5, 0.075, 0.14)),
      neonBlueMat
    );
    mainBeam.position.set(x, 0.5, -2.42);
    mainBeam.rotation.y = x < 0 ? 0.18 : -0.18;
    bodyGroup.add(mainBeam);

    const browBeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.035, 0.1)),
      neonPurpleMat
    );
    browBeam.position.set(x * 0.92, 0.58, -2.35);
    browBeam.rotation.y = x < 0 ? 0.22 : -0.22;
    bodyGroup.add(browBeam);
  });

  // Dorsal Cyber Shark-Fin Spine & Twin-Tier Active Rear Spoiler
  const dorsalFin = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.32, 1.28)),
    titaniumMat
  );
  dorsalFin.position.set(0, 1.05, 1.38);
  dorsalFin.rotation.x = -0.22;
  bodyGroup.add(dorsalFin);

  const dorsalGlow = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.035, 0.05, 1.15)),
    neonBlueMat
  );
  dorsalGlow.position.set(0, 1.2, 1.38);
  dorsalGlow.rotation.x = -0.22;
  bodyGroup.add(dorsalGlow);

  const mainWing = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.38, 0.07, 0.52)),
    carbonMat
  );
  mainWing.position.set(0, 1.3, 2.12);
  mainWing.rotation.x = 0.14;
  bodyGroup.add(mainWing);

  const upperWing = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.96, 0.045, 0.26)),
    titaniumMat
  );
  upperWing.position.set(0, 1.44, 2.22);
  upperWing.rotation.x = 0.18;
  bodyGroup.add(upperWing);

  const wingEdge = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 0.038, 0.06)),
    neonBlueMat
  );
  wingEdge.position.set(0, 1.31, 2.36);
  bodyGroup.add(wingEdge);

  const upperWingEdge = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.98, 0.03, 0.05)),
    neonPurpleMat
  );
  upperWingEdge.position.set(0, 1.45, 2.34);
  bodyGroup.add(upperWingEdge);

  [-0.72, 0.72].forEach((x) => {
    const strut = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.54, 0.24)),
      titaniumMat
    );
    strut.position.set(x, 1.05, 2.06);
    strut.rotation.x = 0.12;
    bodyGroup.add(strut);
  });

  [-1.18, 1.18].forEach((x) => {
    const endplate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.36, 0.62)),
      carbonMat
    );
    endplate.position.set(x, 1.34, 2.15);
    bodyGroup.add(endplate);

    const endplateGlow = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 0.045, 0.58)),
      neonBlueMat
    );
    endplateGlow.position.set(x, 1.19, 2.15);
    bodyGroup.add(endplateGlow);
  });

  // Quad Plasma Thruster Array + Rear Cyber Diffuser
  const rearDiffuser = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.85, 0.18, 0.22)),
    carbonMat
  );
  rearDiffuser.position.set(0, 0.28, 2.42);
  bodyGroup.add(rearDiffuser);

  const thrusterGeo = track(new THREE.CylinderGeometry(0.15, 0.19, 0.36, 16));
  thrusterGeo.rotateX(Math.PI / 2);
  const flameGeo = track(new THREE.ConeGeometry(0.13, 0.92, 12));
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 0.46);
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    })
  );

  const thrusterFlames: THREE.Mesh[] = [];
  const thrusterConfigs: Array<{ x: number; y: number; scale: number; isOuter: boolean }> = [
    { x: -0.44, y: 0.5, scale: 1.0, isOuter: false },
    { x: 0.44, y: 0.5, scale: 1.0, isOuter: false },
    { x: -0.78, y: 0.42, scale: 0.72, isOuter: true },
    { x: 0.78, y: 0.42, scale: 0.72, isOuter: true },
  ];

  thrusterConfigs.forEach(({ x, y, scale, isOuter }) => {
    const nozzle = new THREE.Mesh(thrusterGeo, rimMat);
    nozzle.scale.setScalar(scale);
    nozzle.position.set(x, y, 2.38);
    bodyGroup.add(nozzle);

    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.16 * scale, 0.024 * scale, 8, 20)),
      isOuter ? neonPurpleMat : neonBlueMat
    );
    ring.position.set(x, y, 2.55);
    bodyGroup.add(ring);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.scale.setScalar(scale);
    flame.position.set(x, y, 2.52);
    bodyGroup.add(flame);
    thrusterFlames.push(flame);
  });

  const tailBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.88, 0.075, 0.08)),
    neonPurpleMat
  );
  tailBar.position.set(0, 0.72, 2.42);
  bodyGroup.add(tailBar);

  const tailAccent = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.12, 0.035, 0.09)),
    neonBlueMat
  );
  tailAccent.position.set(0, 0.72, 2.43);
  bodyGroup.add(tailAccent);

  // 4. Open Futuristic Cockpit + Holo Windshield Projection + Cyber Yoke Wheel
  const cockpitWell = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.24, 0.35, 1.75)),
    carbonMat
  );
  cockpitWell.position.set(0, 0.72, -0.05);
  bodyGroup.add(cockpitWell);

  const seatBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.68, 0.78, 0.16)),
    carbonMat
  );
  seatBack.position.set(0, 1.05, 0.48);
  seatBack.rotation.x = -0.18;
  bodyGroup.add(seatBack);

  const seatStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.1, 0.18)),
    neonBlueMat
  );
  seatStripe.position.set(0, 1.32, 0.43);
  seatStripe.rotation.x = -0.18;
  bodyGroup.add(seatStripe);

  const dashBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.18, 0.28, 0.44)),
    carbonMat
  );
  dashBody.position.set(0, 0.94, -0.68);
  dashBody.rotation.x = -0.25;
  bodyGroup.add(dashBody);

  const dashScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.dashboardTexture,
    })
  );
  const dashScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.94, 0.27)),
    dashScreenMat
  );
  dashScreen.position.set(0, 1.0, -0.47);
  dashScreen.rotation.x = -0.3;
  bodyGroup.add(dashScreen);

  // Floating Holographic Cockpit Visor Screen above dash
  const holoHudPane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.76, 0.22)),
    holoHudMat
  );
  holoHudPane.position.set(0, 1.24, -0.58);
  holoHudPane.rotation.x = -0.18;
  bodyGroup.add(holoHudPane);

  const holoFrameBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.78, 0.015, 0.015)),
    neonBlueMat
  );
  holoFrameBar.position.set(0, 1.13, -0.56);
  bodyGroup.add(holoFrameBar);

  const speedoNeedle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.025, 0.11, 0.015)),
    neonBlueMat
  );
  speedoNeedle.geometry.translate(0, 0.045, 0);
  speedoNeedle.position.set(0, 0.96, -0.455);
  speedoNeedle.rotation.z = 1.1;
  bodyGroup.add(speedoNeedle);

  // Futuristic F1/Cyber Yoke Steering Wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.01, -0.35);
  steeringWheel.rotation.x = -0.32;
  bodyGroup.add(steeringWheel);

  const yokeBarTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.036, 0.03)),
    carbonMat
  );
  yokeBarTop.position.y = 0.12;
  steeringWheel.add(yokeBarTop);

  const yokeLedStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.018, 0.034)),
    neonBlueMat
  );
  yokeLedStrip.position.y = 0.125;
  steeringWheel.add(yokeLedStrip);

  const yokeBarBottom = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.034, 0.03)),
    carbonMat
  );
  yokeBarBottom.position.y = -0.12;
  steeringWheel.add(yokeBarBottom);

  [-0.16, 0.16].forEach((gx) => {
    const grip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.048, 0.24, 0.04)),
      titaniumMat
    );
    grip.position.x = gx;
    steeringWheel.add(grip);

    const gripNeon = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.018, 0.16, 0.045)),
      neonPurpleMat
    );
    gripNeon.position.x = gx;
    steeringWheel.add(gripNeon);
  });

  const wheelHub = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.2, 0.09, 0.045)),
    rimMat
  );
  steeringWheel.add(wheelHub);

  // 5. LUV — Male Driver Character seated inside the cockpit
  const luvTorso = new THREE.Group();
  luvTorso.position.set(0, 0.88, 0.22);
  bodyGroup.add(luvTorso);

  const jacketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.48,
      metalness: 0.28,
    })
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd99b66,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.75,
      metalness: 0.05,
    })
  );

  const torsoMesh = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.2, 0.28, 6, 12)),
    jacketMat
  );
  torsoMesh.position.y = 0.24;
  luvTorso.add(torsoMesh);

  const collarGlow = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.15, 0.025, 8, 16)),
    neonBlueMat
  );
  collarGlow.rotation.x = Math.PI / 2;
  collarGlow.position.y = 0.44;
  luvTorso.add(collarGlow);

  [-0.22, 0.22].forEach((x) => {
    const arm = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.058, 0.36, 4, 8)),
      jacketMat
    );
    arm.position.set(x, 0.26, -0.24);
    arm.rotation.x = Math.PI * 0.44;
    arm.rotation.z = x < 0 ? -0.18 : 0.18;
    luvTorso.add(arm);

    const glove = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.062, 10, 10)),
      carbonMat
    );
    glove.position.set(x * 0.72, 0.14, -0.49);
    luvTorso.add(glove);
  });

  const luvHead = new THREE.Group();
  luvHead.position.set(0, 0.58, -0.02);
  luvTorso.add(luvHead);

  const headMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.165, 16, 16)),
    skinMat
  );
  luvHead.add(headMesh);

  const visorMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.26, 0.075, 0.12)),
    neonBlueMat
  );
  visorMesh.position.set(0, 0.03, -0.12);
  luvHead.add(visorMesh);

  const hairBase = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.172, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    hairMat
  );
  hairBase.position.y = 0.02;
  hairBase.rotation.x = 0.22;
  luvHead.add(hairBase);

  const spikeGeo = track(new THREE.ConeGeometry(0.055, 0.14, 6));
  [-0.08, 0, 0.08].forEach((sx, idx) => {
    const spike = new THREE.Mesh(spikeGeo, hairMat);
    spike.position.set(sx, 0.17, -0.04 + (idx === 1 ? -0.03 : 0.02));
    spike.rotation.x = -0.35;
    spike.rotation.z = -sx * 2.2;
    luvHead.add(spike);
  });

  // 6. Aerodynamic Glass Canopy + Titanium Halo Roll-Frame
  const canopyGeo = track(new THREE.SphereGeometry(0.72, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5));
  canopyGeo.scale(1.02, 0.85, 1.78);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
  canopyMesh.position.set(0, 0.96, -0.02);
  canopyMesh.renderOrder = 2;
  bodyGroup.add(canopyMesh);

  const archGeo = track(new THREE.TorusGeometry(0.68, 0.042, 8, 24, Math.PI));
  const arch = new THREE.Mesh(archGeo, titaniumMat);
  arch.position.set(0, 0.94, 0.42);
  bodyGroup.add(arch);

  const haloSpine = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, 0.055, 1.25)),
    titaniumMat
  );
  haloSpine.position.set(0, 1.48, -0.22);
  haloSpine.rotation.x = 0.24;
  bodyGroup.add(haloSpine);

  const haloGlow = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.025, 0.025, 1.18)),
    neonBlueMat
  );
  haloGlow.position.set(0, 1.51, -0.22);
  haloGlow.rotation.x = 0.24;
  bodyGroup.add(haloGlow);

  // 7. 4 High-Tech Turbine Energy Wheels
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-1.1, 0.38, -1.52, true],
    [1.1, 0.38, -1.52, true],
    [-1.15, 0.4, 1.48, false],
    [1.15, 0.4, 1.48, false],
  ];

  const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.36, 24));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 16));
  hubGeo.rotateZ(Math.PI / 2);
  const rimRingGeo = track(new THREE.TorusGeometry(0.28, 0.028, 8, 24));
  rimRingGeo.rotateY(Math.PI / 2);
  const innerRingGeo = track(new THREE.TorusGeometry(0.15, 0.018, 8, 20));
  innerRingGeo.rotateY(Math.PI / 2);
  const spokeGeo = track(new THREE.BoxGeometry(0.39, 0.04, 0.44));

  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    bodyGroup.add(pivot);
    if (isFront) frontWheelPivots.push(pivot);

    const wheelGroup = new THREE.Group();
    pivot.add(wheelGroup);
    wheels.push(wheelGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    wheelGroup.add(tire);

    const hub = new THREE.Mesh(hubGeo, rimMat);
    wheelGroup.add(hub);

    // Turbine spoke blades so wheel rotation looks ultra-sharp
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, carbonMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      wheelGroup.add(spoke);
    }

    const sideX = wx < 0 ? -0.185 : 0.185;
    const outerGlow = new THREE.Mesh(rimRingGeo, neonBlueMat);
    outerGlow.position.x = sideX;
    wheelGroup.add(outerGlow);

    const innerGlow = new THREE.Mesh(innerRingGeo, neonPurpleMat);
    innerGlow.position.x = sideX * 1.02;
    wheelGroup.add(innerGlow);
  });

  let headlightL: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightL = new THREE.SpotLight(0x67e8f9, 20, 60, Math.PI / 4, 0.58, 1.25);
    headlightL.position.set(0, 0.65, -2.35);
    headlightL.target.position.set(0, 0, -24);
    bodyGroup.add(headlightL);
    bodyGroup.add(headlightL.target);
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    steeringWheel,
    speedoNeedle,
    luvTorso,
    luvHead,
    thrusterFlames,
    bodyPaintMat,
    headlightL,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createObstacleMesh(
  kind: ObstacleKind,
  textures: ProceduralTextureSet,
  variant = 0
): { group: THREE.Group; radiusX: number; radiusZ: number; dispose: () => void } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  if (kind === 'car') {
    const colors = [0xef4444, 0x9333ea, 0xf59e0b];
    const emissives = [0xff2e63, 0xc026d3, 0xf97316];
    const bodyColor = colors[variant % colors.length];
    const glowColor = emissives[variant % emissives.length];

    const paintMat = track(
      new THREE.MeshStandardMaterial({
        color: bodyColor,
        metalness: 0.72,
        roughness: 0.26,
      })
    );
    const darkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.25,
        roughness: 0.75,
      })
    );
    const glowMat = track(
      new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 2.0,
      })
    );

    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(1.95, 0.62, 4.2)), paintMat);
    hull.position.y = 0.56;
    hull.castShadow = true;
    group.add(hull);

    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.46, 2.0)), darkMat);
    cabin.position.set(0, 1.05, 0.15);
    group.add(cabin);

    const tailLight = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.14, 0.1)), glowMat);
    tailLight.position.set(0, 0.65, 2.12);
    group.add(tailLight);

    const frontTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.1, 0.1)), glowMat);
    frontTrim.position.set(0, 0.42, -2.12);
    group.add(frontTrim);

    const wheelGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14));
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-0.98, 0.34, -1.25],
      [0.98, 0.34, -1.25],
      [-0.98, 0.34, 1.25],
      [0.98, 0.34, 1.25],
    ].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(x, y, z);
      group.add(w);
    });

    return { group, radiusX: 1.0, radiusZ: 2.1, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  if (kind === 'cyclist') {
    const frameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.7,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    const wheelRimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.6,
      })
    );
    const kurtaMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.65,
      })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xc68642,
        roughness: 0.6,
      })
    );

    const wheelGeo = track(new THREE.TorusGeometry(0.38, 0.045, 8, 18));
    wheelGeo.rotateY(Math.PI / 2);
    [-0.62, 0.62].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, wheelRimMat);
      w.position.set(0, 0.4, wz);
      group.add(w);
    });

    const crossbar = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, 1.25)), frameMat);
    crossbar.position.set(0, 0.72, 0);
    group.add(crossbar);

    const handlebar = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.07, 0.08)), frameMat);
    handlebar.position.set(0, 1.05, -0.45);
    group.add(handlebar);

    const riderBody = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.2, 0.42, 6, 10)), kurtaMat);
    riderBody.position.set(0, 1.18, 0.12);
    riderBody.rotation.x = -0.25;
    group.add(riderBody);

    const riderHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 12)), skinMat);
    riderHead.position.set(0, 1.62, -0.02);
    group.add(riderHead);

    return { group, radiusX: 0.65, radiusZ: 1.0, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  if (kind === 'barrier') {
    const baseMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1f2937,
        roughness: 0.7,
        metalness: 0.3,
      })
    );
    const chevMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.hazardChevron,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      })
    );
    const beaconMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xff5500,
        emissiveIntensity: 2.4,
      })
    );

    const board = new THREE.Mesh(track(new THREE.BoxGeometry(2.65, 0.88, 0.48)), chevMat);
    board.position.y = 0.72;
    board.castShadow = true;
    group.add(board);

    [-1.05, 1.05].forEach((x) => {
      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.55, 0.7)), baseMat);
      leg.position.set(x, 0.28, 0);
      group.add(leg);

      const beacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.2, 10)), beaconMat);
      beacon.position.set(x, 1.26, 0);
      group.add(beacon);
    });

    return { group, radiusX: 1.32, radiusZ: 0.45, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  if (kind === 'energy_block') {
    const coreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0xd946ef,
        emissiveIntensity: 1.6,
        roughness: 0.18,
        metalness: 0.4,
      })
    );
    const frameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.85,
        roughness: 0.25,
      })
    );

    const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.92, 0)), coreMat);
    core.position.y = 1.05;
    core.name = 'spinCore';
    group.add(core);

    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.1, 0.26, 8)), frameMat);
    base.position.y = 0.13;
    group.add(base);

    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.05, 0.07, 8, 24)), coreMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    group.add(ring);

    return { group, radiusX: 1.0, radiusZ: 1.0, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  if (kind === 'moving_drone') {
    const hullMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    const eyeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xff1e42,
        emissiveIntensity: 2.5,
      })
    );

    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.85, 0.55, 0.42, 12)), hullMat);
    body.position.y = 1.05;
    group.add(body);

    const halo = new THREE.Mesh(track(new THREE.TorusGeometry(1.12, 0.06, 8, 24)), eyeMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.05;
    halo.name = 'spinCore';
    group.add(halo);

    const beam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.35, 0.9, 0.9, 12)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xff2244,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        })
      )
    );
    beam.position.y = 0.45;
    group.add(beam);

    return { group, radiusX: 1.0, radiusZ: 1.0, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  const padMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.7,
      metalness: 0.4,
    })
  );
  const spikeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    })
  );
  const pad = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.14, 0.85)), padMat);
  pad.position.y = 0.07;
  group.add(pad);

  const spikeGeo = track(new THREE.ConeGeometry(0.18, 0.65, 6));
  [-0.85, -0.28, 0.28, 0.85].forEach((sx) => {
    const spike = new THREE.Mesh(spikeGeo, spikeMat);
    spike.position.set(sx, 0.42, 0);
    group.add(spike);
  });

  return { group, radiusX: 1.2, radiusZ: 0.55, dispose: () => disposables.forEach((d) => d.dispose()) };
}

export function createCollectibleMesh(
  kind: CollectibleKind
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  if (kind === 'diamond') {
    const diamondGeo = track(new THREE.OctahedronGeometry(0.66, 0));
    diamondGeo.scale(0.88, 1.32, 0.88);
    const diamondMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x22d3ee,
        emissive: 0x9333ea,
        emissiveIntensity: 1.35,
        metalness: 0.35,
        roughness: 0.08,
        clearcoat: 1.0,
      })
    );
    const crystal = new THREE.Mesh(diamondGeo, diamondMat);
    crystal.position.y = 1.1;
    crystal.name = 'diamondCrystal';
    group.add(crystal);

    const goldRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.7,
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    const equatorRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.76, 0.055, 10, 24)),
      goldRingMat
    );
    equatorRing.position.y = 1.1;
    equatorRing.rotation.x = Math.PI / 3;
    equatorRing.name = 'diamondRing';
    group.add(equatorRing);

    const baseGlow = new THREE.Mesh(
      track(new THREE.RingGeometry(0.45, 0.72, 24)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.y = 0.04;
    group.add(baseGlow);

    return { group, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  if (kind === 'coin') {
    const outerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        metalness: 0.88,
        roughness: 0.18,
      })
    );
    const coreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 2.2,
      })
    );

    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.54, 0.11, 10, 24)), outerMat);
    ring.position.y = 0.88;
    group.add(ring);

    const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.28, 0)), coreMat);
    core.position.y = 0.88;
    group.add(core);
  } else {
    const shellMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x34d399,
        emissiveIntensity: 1.8,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    const crossMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xa7f3d0,
        emissiveIntensity: 1.5,
      })
    );

    const orb = new THREE.Mesh(track(new THREE.TorusGeometry(0.55, 0.1, 10, 24)), shellMat);
    orb.position.y = 0.92;
    group.add(orb);

    const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.56, 0.18)), crossMat);
    vBar.position.y = 0.92;
    group.add(vBar);

    const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.18, 0.18)), crossMat);
    hBar.position.y = 0.92;
    group.add(hBar);
  }

  return { group, dispose: () => disposables.forEach((d) => d.dispose()) };
}

export function createLandmarkSignboardMesh(
  texture: THREE.CanvasTexture
): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const pillarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      metalness: 0.78,
      roughness: 0.28,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      metalness: 0.85,
      roughness: 0.2,
    })
  );
  const cyanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.0,
    })
  );

  // Twin roadside cyber-Rajasthani gantry columns spanning the track
  const colGeo = track(new THREE.BoxGeometry(0.65, 8.8, 0.65));
  const domeGeo = track(new THREE.SphereGeometry(0.55, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  [-7.55, 7.55].forEach((x) => {
    const col = new THREE.Mesh(colGeo, pillarMat);
    col.position.set(x, 4.4, 0);
    group.add(col);

    const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.24, 0.92)), goldMat);
    collar.position.set(x, 8.75, 0);
    group.add(collar);

    const chhatriDome = new THREE.Mesh(domeGeo, goldMat);
    chhatriDome.position.set(x, 8.85, 0);
    group.add(chhatriDome);

    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 7.8, 0.18)), cyanMat);
    strip.position.set(x > 0 ? x - 0.35 : x + 0.35, 4.2, 0.25);
    group.add(strip);
  });

  // Large Overhead Illuminated Hindi Landmark Board
  const backing = new THREE.Mesh(
    track(new THREE.BoxGeometry(15.6, 5.1, 0.42)),
    pillarMat
  );
  backing.position.set(0, 9.2, 0);
  group.add(backing);

  const boardFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14.8, 4.6)),
    track(
      new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.DoubleSide,
      })
    )
  );
  boardFace.position.set(0, 9.2, 0.24);
  group.add(boardFace);

  // Top & bottom neon trim bars
  const trimGeo = track(new THREE.BoxGeometry(15.8, 0.16, 0.5));
  const topTrim = new THREE.Mesh(trimGeo, goldMat);
  topTrim.position.set(0, 11.78, 0);
  group.add(topTrim);

  const botTrim = new THREE.Mesh(trimGeo, cyanMat);
  botTrim.position.set(0, 6.62, 0);
  group.add(botTrim);

  return { group, dispose: () => disposables.forEach((d) => d.dispose()) };
}

export function createBundiBuilding(
  textures: ProceduralTextureSet,
  index: number
): THREE.Group {
  const bGroup = new THREE.Group();
  const width = 9.5 + ((index * 7) % 7);
  const depth = 11.5 + ((index * 5) % 7);
  const height = 18 + ((index * 11) % 24);
  const tex = textures.buildingTextures[index % textures.buildingTextures.length];

  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.48,
    metalness: 0.42,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  body.position.y = height / 2;
  bGroup.add(body);

  // Rajasthani sandstone cornice + Chhatri rooftop dome
  const goldAccent = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.65,
  });

  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.6, 0.5, depth + 0.6),
    goldAccent
  );
  cornice.position.y = height + 0.25;
  bGroup.add(cornice);

  // Rooftop Chhatri dome pavilion
  const chhatri = new THREE.Mesh(
    new THREE.SphereGeometry(Math.min(width, depth) * 0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    goldAccent
  );
  chhatri.position.y = height + 0.5;
  bGroup.add(chhatri);

  const spireColor = index % 3 === 0 ? 0x00e5ff : index % 3 === 1 ? 0xa855f7 : 0xfacc15;
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 2.2, 8),
    new THREE.MeshStandardMaterial({
      color: spireColor,
      emissive: spireColor,
      emissiveIntensity: 2.2,
    })
  );
  spire.position.y = height + 2.4;
  bGroup.add(spire);

  return bGroup;
}
