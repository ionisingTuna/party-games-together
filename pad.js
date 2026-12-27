// finger drawing pad, shared by the drawing games

import { el } from './dom.js';

export const INKS = ['#1b1b25', '#ff5fa2', '#2f7bff', '#2f9e44'];

export function createPad(onChange = () => {}) {
  const canvas = el('canvas', { class: 'pad', 'aria-label': 'Drawing area' });
  const ctx = canvas.getContext('2d');
  let strokes = [];
  let current = null;
  let colour = INKS[0];
  let dpr = 1;

  function sizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    redraw();
  }

  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokes) {
      ctx.strokeStyle = stroke.colour;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      stroke.points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
    }
  }

  function pointFrom(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointers cannot be captured */
    }
    current = { colour, width: 4, points: [pointFrom(event)] };
    strokes.push(current);
    redraw();
    onChange();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!current) return;
    event.preventDefault();
    current.points.push(pointFrom(event));
    redraw();
  });

  function endStroke(event) {
    if (!current) return;
    current = null;
    if (event && canvas.hasPointerCapture?.(event.pointerId)) {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        /* nothing to release */
      }
    }
    onChange();
  }

  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('pointerleave', endStroke);

  const observer = new ResizeObserver(() => sizeCanvas());
  observer.observe(canvas);
  requestAnimationFrame(sizeCanvas);

  return {
    canvas,
    get empty() {
      return strokes.length === 0;
    },
    setColour(next) {
      colour = next;
    },
    undo() {
      strokes.pop();
      redraw();
      onChange();
    },
    wipe() {
      strokes = [];
      redraw();
      onChange();
    },
    toDataURL() {
      return canvas.toDataURL('image/png');
    },
    destroy() {
      observer.disconnect();
    },
  };
}

export function inkPicker(onPick) {
  const tools = el('div', { class: 'pad-tools' });
  INKS.forEach((ink, index) => {
    tools.append(
      el('button', {
        class: `ink${index === 0 ? ' is-active' : ''}`,
        type: 'button',
        'aria-label': `Pen colour ${index + 1}`,
        style: `background:${ink}`,
        onclick: (event) => {
          onPick(ink);
          tools.querySelectorAll('.ink').forEach((btn) => btn.classList.remove('is-active'));
          event.currentTarget.classList.add('is-active');
        },
      }),
    );
  });
  return tools;
}
