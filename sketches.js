// simple line drawings for the sketch relay, drawn on a canvas so there are no assets

function canvasOf(size = 600) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#1b1b25';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  return { canvas, ctx };
}

function line(ctx, points, close = false) {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (close) ctx.closePath();
  ctx.stroke();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

const SHAPES = {
  house(ctx) {
    line(ctx, [[150, 285], [150, 500], [450, 500], [450, 285]], true);
    line(ctx, [[120, 285], [300, 150], [480, 285]], true);
    line(ctx, [[270, 500], [270, 390], [340, 390], [340, 500]]);
    line(ctx, [[330, 330], [400, 330], [400, 400], [330, 400]], true);
    line(ctx, [[380, 190], [380, 250], [425, 250], [425, 215]]);
  },
  cat(ctx) {
    circle(ctx, 300, 330, 150);
    line(ctx, [[195, 235], [225, 120], [285, 200]], true);
    line(ctx, [[405, 235], [375, 120], [315, 200]], true);
    circle(ctx, 255, 300, 20);
    circle(ctx, 345, 300, 20);
    line(ctx, [[285, 345], [315, 345], [300, 365]], true);
    line(ctx, [[300, 365], [300, 380]]);
    line(ctx, [[300, 380], [275, 395]]);
    line(ctx, [[300, 380], [325, 395]]);
    line(ctx, [[170, 330], [90, 310]]);
    line(ctx, [[170, 355], [85, 355]]);
    line(ctx, [[430, 330], [510, 310]]);
    line(ctx, [[430, 355], [515, 355]]);
  },
  rocket(ctx) {
    line(ctx, [[300, 80], [230, 250], [230, 420], [370, 420], [370, 250]], true);
    line(ctx, [[230, 330], [150, 430], [230, 430]]);
    line(ctx, [[370, 330], [450, 430], [370, 430]]);
    circle(ctx, 300, 250, 45);
    line(ctx, [[260, 430], [300, 520], [340, 430]]);
    line(ctx, [[300, 430], [300, 470]]);
  },
  fish(ctx) {
    ctx.beginPath();
    ctx.ellipse(320, 300, 180, 100, 0, 0, Math.PI * 2);
    ctx.stroke();
    line(ctx, [[140, 300], [60, 220], [60, 380]], true);
    circle(ctx, 420, 270, 16);
    line(ctx, [[320, 200], [360, 260]]);
    line(ctx, [[320, 400], [360, 340]]);
    circle(ctx, 500, 180, 14);
    circle(ctx, 540, 140, 9);
  },
  flower(ctx) {
    line(ctx, [[300, 500], [300, 270]]);
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      circle(ctx, 300 + Math.cos(angle) * 80, 220 + Math.sin(angle) * 80, 55);
    }
    circle(ctx, 300, 220, 42);
    ctx.beginPath();
    ctx.ellipse(215, 400, 70, 34, -0.5, 0, Math.PI * 2);
    ctx.stroke();
  },
  boat(ctx) {
    line(ctx, [[120, 380], [480, 380], [420, 470], [180, 470]], true);
    line(ctx, [[300, 380], [300, 110]]);
    line(ctx, [[300, 130], [440, 340], [300, 340]], true);
    line(ctx, [[300, 130], [180, 330], [300, 330]]);
    line(ctx, [[90, 520], [510, 520]]);
  },
  cactus(ctx) {
    line(ctx, [[270, 500], [270, 180], [330, 180], [330, 500]]);
    line(ctx, [[270, 300], [200, 300], [200, 240]]);
    line(ctx, [[330, 350], [400, 350], [400, 280]]);
    line(ctx, [[150, 500], [450, 500]]);
    line(ctx, [[250, 180], [350, 180]]);
  },
};

const NAMES = Object.keys(SHAPES);

export function originalSketch(seed = 0) {
  const name = NAMES[seed % NAMES.length];
  const { canvas, ctx } = canvasOf();
  SHAPES[name](ctx);
  return canvas.toDataURL('image/png');
}

export function sketchName(seed = 0) {
  return NAMES[seed % NAMES.length];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sample(src) {
  return loadImage(src).then((img) => {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 48, 48);
    ctx.drawImage(img, 0, 0, 48, 48);
    const { data } = ctx.getImageData(0, 0, 48, 48);
    const grey = new Float32Array(48 * 48);
    for (let i = 0; i < grey.length; i += 1) {
      const offset = i * 4;
      grey[i] = (data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114);
    }
    return grey;
  });
}

export async function similarity(a, b) {
  const [first, second] = await Promise.all([sample(a), sample(b)]);
  let total = 0;
  for (let i = 0; i < first.length; i += 1) {
    total += Math.abs(first[i] - second[i]);
  }
  const mean = total / first.length;
  return Math.max(0, 1 - mean / 255);
}
