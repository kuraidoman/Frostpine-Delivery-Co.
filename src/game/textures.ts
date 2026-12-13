import * as THREE from 'three';

export interface ProceduralTextures {
  snowBump: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  spurColor: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Snow micro-relief bump map (linear data map)
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256;
  snowCanvas.height = 256;
  const sCtx = snowCanvas.getContext('2d')!;
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 1 + (i % 4);
    const v = 105 + ((i * 29) % 55);
    sCtx.fillStyle = `rgb(${v},${v},${v})`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  const snowBump = new THREE.CanvasTexture(snowCanvas);
  snowBump.wrapS = snowBump.wrapT = THREE.RepeatWrapping;
  snowBump.repeat.set(22, 22);
  snowBump.colorSpace = THREE.NoColorSpace;

  // 2. Main Loop winter cleared asphalt/gravel road texture with snowy edges & clean center dashes
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#363f4b';
  rCtx.fillRect(0, 0, 256, 256);

  // Tire tracks (slightly darker compacted asphalt)
  rCtx.fillStyle = 'rgba(18, 23, 30, 0.44)';
  rCtx.fillRect(60, 0, 36, 256);
  rCtx.fillRect(160, 0, 36, 256);

  // Crisp subtle dashed center line (warm amber winter road stripe)
  rCtx.fillStyle = 'rgba(235, 186, 102, 0.56)';
  rCtx.fillRect(125, 20, 6, 84);
  rCtx.fillRect(125, 148, 6, 84);

  // Snowy slush borders on both edges
  const leftGrad = rCtx.createLinearGradient(0, 0, 38, 0);
  leftGrad.addColorStop(0, 'rgba(232, 241, 248, 0.96)');
  leftGrad.addColorStop(0.55, 'rgba(208, 223, 236, 0.6)');
  leftGrad.addColorStop(1, 'rgba(208, 223, 236, 0)');
  rCtx.fillStyle = leftGrad;
  rCtx.fillRect(0, 0, 38, 256);

  const rightGrad = rCtx.createLinearGradient(218, 0, 256, 0);
  rightGrad.addColorStop(0, 'rgba(208, 223, 236, 0)');
  rightGrad.addColorStop(0.45, 'rgba(208, 223, 236, 0.6)');
  rightGrad.addColorStop(1, 'rgba(232, 241, 248, 0.96)');
  rCtx.fillStyle = rightGrad;
  rCtx.fillRect(218, 0, 38, 256);

  for (let i = 0; i < 1200; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(15,20,28,0.11)';
    rCtx.fillRect(x, y, 2, 2);
  }

  const roadColor = new THREE.CanvasTexture(roadCanvas);
  roadColor.wrapS = THREE.ClampToEdgeWrapping;
  roadColor.wrapT = THREE.RepeatWrapping;
  roadColor.colorSpace = THREE.SRGBColorSpace;
  roadColor.anisotropy = maxAnisotropy;

  // 2b. Unmarked Shortcut Spur Road Texture (matching asphalt without crossing dashed stripes)
  const spurCanvas = document.createElement('canvas');
  spurCanvas.width = 256;
  spurCanvas.height = 256;
  const spCtx = spurCanvas.getContext('2d')!;
  spCtx.fillStyle = '#3b4552';
  spCtx.fillRect(0, 0, 256, 256);
  spCtx.fillStyle = 'rgba(18, 23, 30, 0.36)';
  spCtx.fillRect(64, 0, 34, 256);
  spCtx.fillRect(158, 0, 34, 256);
  spCtx.fillStyle = leftGrad;
  spCtx.fillRect(0, 0, 38, 256);
  spCtx.fillStyle = rightGrad;
  spCtx.fillRect(218, 0, 38, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    spCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(15,20,28,0.10)';
    spCtx.fillRect(x, y, 2, 2);
  }
  const spurColor = new THREE.CanvasTexture(spurCanvas);
  spurColor.wrapS = THREE.ClampToEdgeWrapping;
  spurColor.wrapT = THREE.RepeatWrapping;
  spurColor.colorSpace = THREE.SRGBColorSpace;
  spurColor.anisotropy = maxAnisotropy;

  const roadBump = new THREE.CanvasTexture(roadCanvas);
  roadBump.wrapS = THREE.ClampToEdgeWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  roadBump.colorSpace = THREE.NoColorSpace;

  // 3. Cozy horizontal timber plank siding texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#c89b6e';
  wCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const shade = (row % 3) * 8 - 8;
    wCtx.fillStyle = `rgb(${198 + shade}, ${152 + shade}, ${106 + shade})`;
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = 'rgba(42, 26, 14, 0.45)';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  const woodColor = new THREE.CanvasTexture(woodCanvas);
  woodColor.wrapS = woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.anisotropy = maxAnisotropy;

  // 4. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(12, 22, 36, 0.72)');
  shGrad.addColorStop(0.65, 'rgba(12, 22, 36, 0.34)');
  shGrad.addColorStop(1, 'rgba(12, 22, 36, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 5. Soft circular snowflake sprite
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 64;
  flakeCanvas.height = 64;
  const fCtx = flakeCanvas.getContext('2d')!;
  const fGrad = fCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fGrad.addColorStop(0.45, 'rgba(235, 245, 255, 0.8)');
  fGrad.addColorStop(1, 'rgba(235, 245, 255, 0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 64, 64);
  const snowflake = new THREE.CanvasTexture(flakeCanvas);
  snowflake.colorSpace = THREE.SRGBColorSpace;

  return {
    snowBump,
    roadColor,
    spurColor,
    roadBump,
    woodColor,
    contactShadow,
    snowflake,
    dispose: () => {
      snowBump.dispose();
      roadColor.dispose();
      spurColor.dispose();
      roadBump.dispose();
      woodColor.dispose();
      contactShadow.dispose();
      snowflake.dispose();
    },
  };
}
