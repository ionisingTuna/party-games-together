// shell: header, hub of games, hash router

import { el, append } from './dom.js';
import { GAMES, SOON } from './games.js';

const VERSION = 'v0.1.0';

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const versionEl = document.getElementById('version');
let cleanup = null;
let routeToken = 0;

versionEl.textContent = VERSION;

function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function gameCard(game) {
  const card = el(
    'button',
    {
      class: 'game-card',
      type: 'button',
      style: `--card-accent:${game.accent}`,
      onclick: () => {
        location.hash = `#/play/${game.id}`;
      },
    },
    el('h3', { class: 'game-card-name', text: game.name }),
    el('p', { class: 'game-card-blurb', text: game.blurb }),
    el(
      'div',
      { class: 'game-card-meta' },
      el('span', { class: 'pill pill-live', text: game.players }),
      el('span', { class: 'pill', text: game.length }),
    ),
  );
  return el('li', {}, card);
}

function soonCard(game) {
  return el(
    'li',
    {},
    el(
      'div',
      { class: 'game-card', 'aria-disabled': 'true' },
      el('h3', { class: 'game-card-name', text: game.name }),
      el('p', { class: 'game-card-blurb', text: game.blurb }),
      el(
        'div',
        { class: 'game-card-meta' },
        el('span', { class: 'pill', text: 'real time' }),
        el('span', { class: 'pill', text: 'not built yet' }),
      ),
    ),
  );
}

function renderHub() {
  document.title = 'party games together';
  append(app, [
    el(
      'p',
      { class: 'lede' },
      el('strong', { text: `${GAMES.length} games ready` }),
      ', one phone, passed round the group. Pick a game and hand the phone on when it says so.',
    ),
    el('h2', { class: 'section-title', text: 'Play now' }),
    GAMES.length
      ? el('ul', { class: 'game-grid' }, GAMES.map(gameCard))
      : el('p', { class: 'hint', text: 'The first games land here as they are finished.' }),
    el('h2', { class: 'section-title', text: 'On the way' }),
    el(
      'p',
      { class: 'hint' },
      'These seven run in real time with everyone on their own phone, so they need a room server. Next up once the rooms are in.',
    ),
    el('ul', { class: 'game-grid' }, SOON.map(soonCard)),
  ]);
}

async function renderGame(id) {
  const meta = GAMES.find((game) => game.id === id);
  if (!meta) {
    location.hash = '#/';
    return;
  }

  document.title = `${meta.name} · party games together`;
  const root = el('section', { class: 'game' });
  app.append(root);

  const token = routeToken;
  const module = await import(meta.module);
  if (token !== routeToken) return;

  const instance = module.default;
  cleanup = instance.mount(root, {
    goHome: () => {
      location.hash = '#/';
    },
  });
}

function route() {
  routeToken += 1;
  if (typeof cleanup === 'function') {
    cleanup();
    cleanup = null;
  }
  app.replaceChildren();

  const hash = location.hash || '#/';
  const match = hash.match(/^#\/play\/([a-z0-9-]+)$/);

  if (match) {
    renderGame(match[1]);
  } else {
    renderHub();
  }
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

// full screen, where the browser allows it

const fullscreenBtn = document.getElementById('fullscreen-btn');

if (document.fullscreenEnabled) {
  fullscreenBtn.hidden = false;
  fullscreenBtn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch {
      toast('This browser will not go full screen');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const on = Boolean(document.fullscreenElement);
    fullscreenBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Go full screen');
    fullscreenBtn.querySelector('span').textContent = on ? '⤢' : '⛶';
  });
}

window.addEventListener('hashchange', route);
route();
