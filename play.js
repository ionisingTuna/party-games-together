// shared pieces for pass-and-play games: setup, handoffs, progress, scoreboards

import { el, append, clear } from './dom.js';

export function progress(round, rounds) {
  return el(
    'ol',
    { class: 'progress', 'aria-label': `Round ${Math.min(round, rounds)} of ${rounds}` },
    Array.from({ length: rounds }, (_, i) => el('li', { dataset: { done: String(i < round) } })),
  );
}

export function roundHead({ title, sub, round, rounds, onQuit }) {
  return el(
    'div',
    { class: 'game-head-wrap' },
    el(
      'div',
      { class: 'game-head' },
      el(
        'div',
        {},
        el('h1', { class: 'game-title', text: title }),
        sub ? el('p', { class: 'game-sub', text: sub }) : null,
      ),
      onQuit
        ? el('button', {
            class: 'icon-btn',
            type: 'button',
            'aria-label': 'Leave game',
            text: '✕',
            onclick: onQuit,
          })
        : null,
    ),
    round ? el('div', { class: 'round-strip' }, progress(round, rounds)) : null,
  );
}

export function setupScreen({ title, sub, rounds, minPlayers = 3, maxPlayers = 8, onStart }) {
  const state = { count: 4, names: ['', '', '', ''] };

  const countValue = el('span', { class: 'stepper-value', text: String(state.count) });
  const list = el('ul', { class: 'name-list' });

  function paintNames() {
    clear(list);
    for (let i = 0; i < state.count; i += 1) {
      append(
        list,
        el(
          'li',
          { class: 'name-row' },
          el('span', { class: 'name-index', text: String(i + 1) }),
          el('input', {
            type: 'text',
            value: state.names[i] || '',
            placeholder: `Player ${i + 1}`,
            autocomplete: 'off',
            autocapitalize: 'words',
            maxlength: '18',
            'aria-label': `Name for player ${i + 1}`,
            oninput: (event) => {
              state.names[i] = event.target.value;
            },
          }),
        ),
      );
    }
  }

  function setCount(delta) {
    const next = Math.min(maxPlayers, Math.max(minPlayers, state.count + delta));
    if (next === state.count) return;
    state.count = next;
    while (state.names.length < next) state.names.push('');
    state.names.length = next;
    countValue.textContent = String(next);
    paintNames();
  }

  paintNames();

  return [
    roundHead({ title, sub }),
    el(
      'div',
      { class: 'panel' },
      el(
        'div',
        { class: 'stepper' },
        el('button', {
          class: 'icon-btn',
          type: 'button',
          'aria-label': 'One fewer player',
          text: '−',
          onclick: () => setCount(-1),
        }),
        el('div', {}, countValue, el('div', { class: 'hint', text: 'players' })),
        el('button', {
          class: 'icon-btn',
          type: 'button',
          'aria-label': 'One more player',
          text: '+',
          onclick: () => setCount(1),
        }),
      ),
      el('p', { class: 'hint', text: 'Names are optional. Blank ones become numbers.' }),
      list,
    ),
    el(
      'div',
      { class: 'btn-row' },
      el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: rounds && rounds > 1 ? `Start ${rounds} rounds` : 'Start',
        onclick: () => {
          const players = Array.from({ length: state.count }, (_, i) => {
            const typed = (state.names[i] || '').trim();
            return typed || `Player ${i + 1}`;
          });
          onStart(players);
        },
      }),
    ),
  ];
}

export function handoffScreen({ title, sub, name, note, cta, onReady }) {
  return [
    roundHead({ title, sub }),
    el(
      'div',
      { class: 'panel handoff' },
      el('p', { class: 'hint', text: 'Pass the phone to' }),
      el('p', { class: 'prompt', text: name }),
      note ? el('p', { class: 'hint', text: note }) : null,
    ),
    el(
      'div',
      { class: 'btn-row' },
      el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: cta || `I am ${name}`,
        onclick: onReady,
      }),
    ),
  ];
}

export function scoreList(players, gains = new Map()) {
  const best = players.reduce((top, player) => Math.max(top, player.score), 0);
  return el(
    'ul',
    { class: 'score-list' },
    players.map((player) => {
      const gain = gains.get(player.name) || 0;
      return el(
        'li',
        { class: 'score-row', dataset: { leader: String(player.score === best && best > 0) } },
        el('span', { class: 'score-name', text: player.name }),
        el(
          'span',
          { class: 'score-points' },
          gain > 0 ? el('span', { class: 'score-gain', text: `+${gain} ` }) : null,
          `${player.score}`,
        ),
      );
    }),
  );
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick(list, exclude = []) {
  const left = list.filter((item) => !exclude.includes(item));
  const pool = left.length ? left : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const LETTERS = 'ABCDEFGH';

export function tally(votes, key) {
  const counts = new Map();
  for (const vote of votes) {
    const value = vote[key];
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}

export function topKey(counts) {
  let best = null;
  let bestCount = 0;
  let tie = false;
  for (const [key, count] of counts.entries()) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
      tie = false;
    } else if (count === bestCount) {
      tie = true;
    }
  }
  return { key: best, count: bestCount, tie };
}
