// a strange picture to caption. drawn on a canvas so there are no assets to fetch.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTES = [
  { sky: '#dfe9f3', ground: '#c8b89a', shapes: ['#e8574a', '#2f6f8f', '#f2c14e', '#3c2a4d'] },
  { sky: '#f6e7c1', ground: '#a8b89a', shapes: ['#d1495b', '#1f4e5f', '#edae49', '#2b2118'] },
  { sky: '#e6e1f5', ground: '#b9a3c9', shapes: ['#4b3f72', '#ff7b54', '#8ac926', '#1982c4'] },
];

export function weirdPicture(seed = Date.now()) {
  const random = rng(seed);
  const palette = PALETTES[Math.floor(random() * PALETTES.length)];
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, 900, 600);

  // horizon and ground
  const horizon = 300 + random() * 120;
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, horizon, 900, 600 - horizon);

  // soft blobs
  for (let i = 0; i < 6; i += 1) {
    const x = random() * 900;
    const y = random() * horizon;
    const r = 40 + random() * 130;
    ctx.globalAlpha = 0.35 + random() * 0.35;
    ctx.fillStyle = palette.shapes[Math.floor(random() * palette.shapes.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + random()), random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // blocky things standing on the ground
  const blocks = 2 + Math.floor(random() * 3);
  for (let i = 0; i < blocks; i += 1) {
    const w = 50 + random() * 140;
    const h = 40 + random() * 190;
    const x = 60 + random() * (780 - w);
    ctx.fillStyle = palette.shapes[Math.floor(random() * palette.shapes.length)];
    ctx.fillRect(x, horizon - h, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + w * 0.15, horizon - h * 0.8, w * 0.3, h * 0.25);
  }

  // a wonky line across it
  ctx.strokeStyle = palette.shapes[0];
  ctx.lineWidth = 3 + random() * 4;
  ctx.beginPath();
  ctx.moveTo(-20, 120 + random() * 200);
  for (let x = 0; x <= 920; x += 60) {
    ctx.lineTo(x, 100 + random() * 320);
  }
  ctx.stroke();

  // dots
  for (let i = 0; i < 24; i += 1) {
    ctx.fillStyle = palette.shapes[Math.floor(random() * palette.shapes.length)];
    ctx.beginPath();
    ctx.arc(random() * 900, random() * 600, 4 + random() * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // vignette so it reads as a photo
  const gradient = ctx.createRadialGradient(450, 300, 120, 450, 300, 620);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 900, 600);

  return canvas.toDataURL('image/jpeg', 0.82);
}
