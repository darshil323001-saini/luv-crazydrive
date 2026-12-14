import * as THREE from 'three';
import { BUNDI_LANDMARKS } from './dialogueConfig';

export interface ProceduralTextureSet {
  roadColor: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  buildingTextures: THREE.CanvasTexture[];
  billboardTextures: THREE.CanvasTexture[];
  landmarkTextures: Record<string, THREE.CanvasTexture>;
  dashboardTexture: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  hazardChevron: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];
  const register = (tex: THREE.CanvasTexture, isColor = true): THREE.CanvasTexture => {
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Futuristic Wet Neon Asphalt Road Texture (4 lanes with Bundi gold + cyan + purple strips)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 1024;
  const rctx = roadCanvas.getContext('2d')!;
  rctx.fillStyle = '#090d1a';
  rctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const shade = 14 + Math.floor(Math.random() * 20);
    rctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 16})`;
    rctx.fillRect(x, y, 2, 3);
  }

  rctx.strokeStyle = 'rgba(0, 212, 255, 0.08)';
  rctx.lineWidth = 2;
  for (let y = 0; y < 1024; y += 64) {
    rctx.beginPath();
    rctx.moveTo(28, y);
    rctx.lineTo(484, y);
    rctx.stroke();
  }

  const leftGrad = rctx.createLinearGradient(0, 0, 38, 0);
  leftGrad.addColorStop(0, '#f59e0b');
  leftGrad.addColorStop(0.55, '#00e5ff');
  leftGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
  rctx.fillStyle = leftGrad;
  rctx.fillRect(0, 0, 38, 1024);

  const rightGrad = rctx.createLinearGradient(474, 0, 512, 0);
  rightGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
  rightGrad.addColorStop(0.45, '#00e5ff');
  rightGrad.addColorStop(1, '#f59e0b');
  rctx.fillStyle = rightGrad;
  rctx.fillRect(474, 0, 38, 1024);

  rctx.fillStyle = '#22d3ee';
  rctx.fillRect(22, 0, 6, 1024);
  rctx.fillRect(484, 0, 6, 1024);

  const laneX = [139, 256, 373];
  for (const lx of laneX) {
    for (let y = 18; y < 1024; y += 128) {
      rctx.fillStyle = lx === 256 ? '#facc15' : '#38bdf8';
      rctx.fillRect(lx - 4, y, 8, 68);
    }
  }

  const roadColor = register(new THREE.CanvasTexture(roadCanvas), true);
  roadColor.wrapS = THREE.ClampToEdgeWrapping;
  roadColor.wrapT = THREE.RepeatWrapping;
  roadColor.repeat.set(1, 3);

  // Road roughness map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rgctx = roughCanvas.getContext('2d')!;
  const rgGrad = rgctx.createLinearGradient(0, 0, 256, 0);
  rgGrad.addColorStop(0, '#999999');
  rgGrad.addColorStop(0.25, '#3a3a3a');
  rgGrad.addColorStop(0.5, '#262626');
  rgGrad.addColorStop(0.75, '#3a3a3a');
  rgGrad.addColorStop(1, '#999999');
  rgctx.fillStyle = rgGrad;
  rgctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 35 + Math.floor(Math.random() * 65);
    rgctx.fillStyle = `rgb(${v},${v},${v})`;
    rgctx.fillRect(x, y, 4, 8);
  }
  const roadRoughness = register(new THREE.CanvasTexture(roughCanvas), false);
  roadRoughness.wrapS = THREE.ClampToEdgeWrapping;
  roadRoughness.wrapT = THREE.RepeatWrapping;
  roadRoughness.repeat.set(1, 3);

  // 2. Futuristic Bundi Haveli & Rajasthani Street Facade Textures (4 variants)
  const bundiPalettes = [
    { wall: '#1f1629', trim: '#f59e0b', glow: '#00e5ff', shop: '#be185d' },
    { wall: '#141c2e', trim: '#fbbf24', glow: '#a855f7', shop: '#0284c7' },
    { wall: '#231922', trim: '#38bdf8', glow: '#f59e0b', shop: '#7c3aed' },
    { wall: '#18152b', trim: '#22d3ee', glow: '#ec4899', shop: '#d97706' },
  ];

  const buildingTextures = bundiPalettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle sandstone block texture
    ctx.fillStyle = 'rgba(255, 220, 160, 0.045)';
    for (let y = 0; y < 512; y += 24) {
      ctx.fillRect(0, y, 256, 2);
    }

    // Rajasthani arched jharokha windows on upper floors
    for (let y = 26; y < 370; y += 64) {
      for (let x = 22; x < 230; x += 56) {
        // Golden arch border
        ctx.fillStyle = pal.trim;
        ctx.beginPath();
        ctx.arc(x + 18, y + 18, 16, Math.PI, 0);
        ctx.lineTo(x + 34, y + 42);
        ctx.lineTo(x + 2, y + 42);
        ctx.closePath();
        ctx.fill();

        // Lit neon inner window
        ctx.fillStyle = Math.random() > 0.25 ? pal.glow : '#111827';
        ctx.beginPath();
        ctx.arc(x + 18, y + 19, 11, Math.PI, 0);
        ctx.lineTo(x + 29, y + 38);
        ctx.lineTo(x + 7, y + 38);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Ground floor vibrant Bundi bazaar shopfront
    ctx.fillStyle = pal.shop;
    ctx.fillRect(10, 410, 236, 92);
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(22, 424, 92, 68);
    ctx.fillRect(142, 424, 92, 68);

    // Neon shop sign bar
    ctx.fillStyle = pal.glow;
    ctx.fillRect(10, 396, 236, 8);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(0, 190, 256, 5);

    const tex = register(new THREE.CanvasTexture(c), true);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  });

  // 3. Giant Bundi + Futuristic Holographic Advertisements
  const ads = [
    { title: 'BALCHAND PARA', sub: 'BUNDI • RAJASTHAN 2099', primary: '#facc15', secondary: '#00e5ff' },
    { title: 'LUV TURBO', sub: 'SAOON × 9000 HYPERCAR', primary: '#00f0ff', secondary: '#7c3aed' },
    { title: 'BUNDI KACHORI', sub: 'HOT & NEON • CHHOTU LAL', primary: '#fb923c', secondary: '#22d3ee' },
    { title: 'LUV SENA', sub: 'JALDI WAHAN SE HATO!', primary: '#c084fc', secondary: '#facc15' },
  ];

  const billboardTextures = ads.map((ad) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, '#090b24');
    bg.addColorStop(1, '#200f3a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 512, 2);
    }

    ctx.strokeStyle = ad.primary;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.strokeStyle = ad.secondary;
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 472, 216);

    ctx.textAlign = 'center';
    ctx.fillStyle = ad.primary;
    ctx.font = '900 50px Orbitron, sans-serif';
    ctx.fillText(ad.title, 256, 122);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 26px "Chakra Petch", sans-serif';
    ctx.fillText(ad.sub, 256, 182);

    return register(new THREE.CanvasTexture(c), true);
  });

  // 4. Individual Bundi Landmark Roadside Signboard Textures (All 8 landmarks)
  const landmarkTextures: Record<string, THREE.CanvasTexture> = {};
  for (const lm of BUNDI_LANDMARKS) {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 320;
    const ctx = c.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 768, 320);
    grad.addColorStop(0, '#060c22');
    grad.addColorStop(0.5, '#130c32');
    grad.addColorStop(1, '#061428');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 320);

    // Outer cyan glow border + inner golden Rajasthani border
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 744, 296);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 716, 268);

    // Corner decorative diamonds
    [
      [42, 42],
      [726, 42],
      [42, 278],
      [726, 278],
    ].forEach(([dx, dy]) => {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 10);
      ctx.lineTo(dx + 10, dy);
      ctx.lineTo(dx, dy + 10);
      ctx.lineTo(dx - 10, dy);
      ctx.closePath();
      ctx.fill();
    });

    // Top kicker
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 24px "Chakra Petch", sans-serif';
    ctx.fillText(`BALCHAND PARA • BUNDI LANDMARK #${lm.index}`, 384, 72);

    // Main Large Hindi Landmark Name (clamped inside golden border for longer names)
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 18;
    ctx.font = '800 54px "Noto Sans Devanagari", system-ui, sans-serif';
    ctx.fillText(lm.nameHi, 384, 178, 660);
    ctx.shadowBlur = 0;

    // Bottom badge strip (special Kota message on final landmark)
    const isLast = lm.index === BUNDI_LANDMARKS.length;
    ctx.fillStyle = isLast ? '#34d399' : '#c084fc';
    ctx.font = isLast
      ? '800 24px "Noto Sans Devanagari", system-ui, sans-serif'
      : '700 22px Orbitron, sans-serif';
    ctx.fillText(
      isLast
        ? 'अरे वाह यार! तुम तो बहुत अच्छा खेल रहे हो, कोटा पहुँच गए!'
        : 'RAJASTHAN • INDIA',
      384,
      256,
      660
    );

    landmarkTextures[lm.id] = register(new THREE.CanvasTexture(c), true);
  }

  // 5. Cockpit Dashboard Console Texture
  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512;
  dashCanvas.height = 256;
  const dctx = dashCanvas.getContext('2d')!;
  dctx.fillStyle = '#050b18';
  dctx.fillRect(0, 0, 512, 256);

  dctx.strokeStyle = '#00e5ff';
  dctx.lineWidth = 8;
  dctx.beginPath();
  dctx.arc(256, 150, 88, Math.PI * 0.85, Math.PI * 2.15);
  dctx.stroke();

  dctx.strokeStyle = '#facc15';
  dctx.lineWidth = 5;
  dctx.beginPath();
  dctx.arc(256, 150, 70, Math.PI * 0.9, Math.PI * 2.1);
  dctx.stroke();

  dctx.fillStyle = '#22d3ee';
  for (let i = 0; i < 6; i++) {
    dctx.fillRect(36, 56 + i * 24, 96 - i * 8, 12);
    dctx.fillRect(380 + i * 8, 56 + i * 24, 96 - i * 8, 12);
  }
  dctx.fillStyle = '#e0f2fe';
  dctx.font = 'bold 24px Orbitron, sans-serif';
  dctx.textAlign = 'center';
  dctx.fillText('LUV BUNDI', 256, 212);
  const dashboardTexture = register(new THREE.CanvasTexture(dashCanvas), true);

  // 6. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sgrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  sgrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.38)');
  sgrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = register(new THREE.CanvasTexture(shadowCanvas), true);

  // 7. Spark Sprite
  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 64;
  sparkCanvas.height = 64;
  const spctx = sparkCanvas.getContext('2d')!;
  const spgrad = spctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spgrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  spgrad.addColorStop(0.35, 'rgba(0, 229, 255, 0.9)');
  spgrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
  spctx.fillStyle = spgrad;
  spctx.fillRect(0, 0, 64, 64);
  const sparkSprite = register(new THREE.CanvasTexture(sparkCanvas), true);

  // 8. Hazard Chevron Barrier Texture
  const chevCanvas = document.createElement('canvas');
  chevCanvas.width = 256;
  chevCanvas.height = 128;
  const hctx = chevCanvas.getContext('2d')!;
  hctx.fillStyle = '#18181b';
  hctx.fillRect(0, 0, 256, 128);
  hctx.fillStyle = '#f59e0b';
  for (let x = -128; x < 384; x += 48) {
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x + 24, 0);
    hctx.lineTo(x + 74, 128);
    hctx.lineTo(x + 50, 128);
    hctx.closePath();
    hctx.fill();
  }
  const hazardChevron = register(new THREE.CanvasTexture(chevCanvas), true);

  return {
    roadColor,
    roadRoughness,
    buildingTextures,
    billboardTextures,
    landmarkTextures,
    dashboardTexture,
    contactShadow,
    sparkSprite,
    hazardChevron,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
