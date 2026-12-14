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
      color: 0x0b1736,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );

  const carbonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.35,
      roughness: 0.68,
    })
  );

  const neonBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const neonPurpleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const canopyGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x99f6ff,
      metalness: 0.05,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.92,
      ior: 1.48,
      thickness: 0.3,
      depthWrite: false,
      clearcoat: 1.0,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f121a,
      roughness: 0.88,
      metalness: 0.08,
    })
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.92,
    })
  );

  // 1. Contact Shadow grounded at Y = 0.02
  const shadowGeo = track(new THREE.PlaneGeometry(3.2, 5.6));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // 2. Sculpted Extruded Side Silhouette Chassis
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.35, 0.22);
  sideShape.lineTo(2.25, 0.22);
  sideShape.lineTo(2.4, 0.42);
  sideShape.lineTo(1.75, 0.68);
  sideShape.lineTo(0.85, 0.78);
  sideShape.lineTo(0.35, 1.16);
  sideShape.lineTo(-0.95, 1.18);
  sideShape.lineTo(-1.85, 0.84);
  sideShape.lineTo(-2.38, 0.76);
  sideShape.closePath();

  const chassisGeo = track(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    })
  );
  chassisGeo.translate(0, 0, -0.86);
  chassisGeo.rotateY(Math.PI / 2);
  chassisGeo.computeVertexNormals();

  const chassisMesh = new THREE.Mesh(chassisGeo, bodyPaintMat);
  chassisMesh.castShadow = !isSoftwareGl;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // 3. Carbon Lower Aero Splitter & Side Skirts
  const splitterGeo = track(new THREE.BoxGeometry(2.08, 0.12, 4.95));
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.21, 0.05);
  splitter.castShadow = !isSoftwareGl;
  bodyGroup.add(splitter);

  const sideLedGeo = track(new THREE.BoxGeometry(0.06, 0.07, 4.1));
  [-1.04, 1.04].forEach((x) => {
    const strip = new THREE.Mesh(sideLedGeo, neonBlueMat);
    strip.position.set(x, 0.3, 0);
    bodyGroup.add(strip);
  });

  const hoodStripGeo = track(new THREE.BoxGeometry(0.06, 0.04, 1.65));
  [-0.45, 0.45].forEach((x, idx) => {
    const strip = new THREE.Mesh(hoodStripGeo, neonBlueMat);
    strip.position.set(x, 0.76, -1.35);
    strip.rotation.y = idx === 0 ? -0.14 : 0.14;
    strip.rotation.x = 0.14;
    bodyGroup.add(strip);
  });

  const headlightGeo = track(new THREE.BoxGeometry(0.46, 0.1, 0.12));
  [-0.65, 0.65].forEach((x) => {
    const pod = new THREE.Mesh(headlightGeo, neonBlueMat);
    pod.position.set(x, 0.52, -2.36);
    bodyGroup.add(pod);
  });

  const wingGeo = track(new THREE.BoxGeometry(2.26, 0.08, 0.48));
  const wing = new THREE.Mesh(wingGeo, carbonMat);
  wing.position.set(0, 1.24, 2.08);
  wing.rotation.x = 0.12;
  bodyGroup.add(wing);

  const wingEdgeGeo = track(new THREE.BoxGeometry(2.28, 0.04, 0.06));
  const wingEdge = new THREE.Mesh(wingEdgeGeo, neonBlueMat);
  wingEdge.position.set(0, 1.25, 2.31);
  bodyGroup.add(wingEdge);

  const strutGeo = track(new THREE.BoxGeometry(0.08, 0.44, 0.24));
  [-0.68, 0.68].forEach((x) => {
    const strut = new THREE.Mesh(strutGeo, carbonMat);
    strut.position.set(x, 1.0, 2.02);
    bodyGroup.add(strut);
  });

  const thrusterGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 16));
  thrusterGeo.rotateX(Math.PI / 2);
  const flameGeo = track(new THREE.ConeGeometry(0.15, 0.85, 12));
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 0.42);
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
    })
  );

  const thrusterFlames: THREE.Mesh[] = [];
  [-0.48, 0.48].forEach((x) => {
    const nozzle = new THREE.Mesh(thrusterGeo, rimMat);
    nozzle.position.set(x, 0.48, 2.36);
    bodyGroup.add(nozzle);

    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.18, 0.025, 8, 20)),
      neonBlueMat
    );
    ring.position.set(x, 0.48, 2.52);
    bodyGroup.add(ring);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 0.48, 2.5);
    bodyGroup.add(flame);
    thrusterFlames.push(flame);
  });

  const tailBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.75, 0.09, 0.08)),
    neonPurpleMat
  );
  tailBar.position.set(0, 0.72, 2.39);
  bodyGroup.add(tailBar);

  // 4. Open Futuristic Cockpit Interior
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
    track(new THREE.BoxGeometry(1.16, 0.28, 0.42)),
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
    track(new THREE.PlaneGeometry(0.92, 0.26)),
    dashScreenMat
  );
  dashScreen.position.set(0, 1.0, -0.47);
  dashScreen.rotation.x = -0.3;
  bodyGroup.add(dashScreen);

  const speedoNeedle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.025, 0.11, 0.015)),
    neonBlueMat
  );
  speedoNeedle.geometry.translate(0, 0.045, 0);
  speedoNeedle.position.set(0, 0.96, -0.455);
  speedoNeedle.rotation.z = 1.1;
  bodyGroup.add(speedoNeedle);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.01, -0.35);
  steeringWheel.rotation.x = -0.32;
  bodyGroup.add(steeringWheel);

  const wheelRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.19, 0.026, 10, 24)),
    carbonMat
  );
  steeringWheel.add(wheelRim);

  const wheelGlowArc = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.19, 0.015, 8, 16, Math.PI * 0.7)),
    neonBlueMat
  );
  wheelGlowArc.rotation.z = Math.PI * 0.15;
  steeringWheel.add(wheelGlowArc);

  const wheelHub = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.07, 0.04)),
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
      roughness: 0.55,
      metalness: 0.2,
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

  // 6. Aerodynamic Glass Canopy Bubble
  const canopyGeo = track(new THREE.SphereGeometry(0.72, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5));
  canopyGeo.scale(1.02, 0.85, 1.78);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
  canopyMesh.position.set(0, 0.96, -0.02);
  canopyMesh.renderOrder = 2;
  bodyGroup.add(canopyMesh);

  const archGeo = track(new THREE.TorusGeometry(0.68, 0.04, 8, 24, Math.PI));
  const arch = new THREE.Mesh(archGeo, carbonMat);
  arch.position.set(0, 0.94, 0.42);
  bodyGroup.add(arch);

  // 7. 4 Futuristic Wheels
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-1.08, 0.38, -1.48, true],
    [1.08, 0.38, -1.48, true],
    [-1.12, 0.4, 1.46, false],
    [1.12, 0.4, 1.46, false],
  ];

  const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 24));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 16));
  hubGeo.rotateZ(Math.PI / 2);
  const rimRingGeo = track(new THREE.TorusGeometry(0.26, 0.028, 8, 24));
  rimRingGeo.rotateY(Math.PI / 2);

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

    const outerGlow = new THREE.Mesh(rimRingGeo, neonBlueMat);
    outerGlow.position.x = wx < 0 ? -0.175 : 0.175;
    wheelGroup.add(outerGlow);
  });

  let headlightL: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightL = new THREE.SpotLight(0x67e8f9, 18, 55, Math.PI / 4, 0.6, 1.3);
    headlightL.position.set(0, 0.65, -2.3);
    headlightL.target.position.set(0, 0, -22);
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
