// Sketch Relay: look at a drawing for three seconds, then copy it from memory.
// The drawing travels round the group and slowly falls apart.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList } from './play.js';
import { createPad, inkPicker } from './pad.js';
import { originalSketch, sketchName, similarity } from './sketches.js';

const PEEK_MS = 3000;

export default {
  id: 'sketch-relay',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      index: 0,
      original: '',
      shape: '',
      chain: [],
      sims: [],
      gains: new Map(),
      counting: PEEK_MS,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);
    let pad = null;
    let countdown = null;

    function stopCountdown() {
      if (countdown) {
        clearInterval(countdown);
        countdown = null;
      }
    }

    function startGame(players) {
      state.players = players.map((name) => ({ name, score: 0 }));
      const seed = Math.floor(Math.random() * 8);
      state.original = originalSketch(seed);
      state.shape = sketchName(seed);
      state.chain = [];
      state.index = 0;
      state.sims = [];
      state.gains = new Map();
      state.step = 'peek-handoff';
      render();
    }

    function sourceFor(index) {
      if (index === 0) return state.original;
      return state.chain[index - 1].data;
    }

    function renderSetup() {
      return setupScreen({
        title: 'Sketch Relay',
        sub: 'One drawing gets copied from memory, player to player, and falls apart on the way.',
        rounds: 1,
        minPlayers: 3,
        onStart: startGame,
      });
    }

    function renderPeekHandoff() {
      const player = state.players[state.index];
      return handoffScreen({
        title: 'Sketch Relay',
        sub: `Copy number ${state.index + 1} of ${state.players.length}`,
        name: player.name,
        note: 'You get three seconds to look, then you draw it from memory.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'peek';
          render();
        },
      });
    }

    function renderPeek() {
      const player = state.players[state.index];
      const timer = el('span', { class: 'clock', text: '3' });

      stopCountdown();
      let left = 3;
      countdown = setInterval(() => {
        left -= 1;
        timer.textContent = String(Math.max(0, left));
        if (left <= 0) {
          stopCountdown();
          state.step = 'draw';
          render();
        }
      }, 1000);

      return [
        roundHead({
          title: `${player.name}, memorise this`,
          sub: 'Three seconds. Then it disappears.',
        }),
        el(
          'figure',
          { class: 'picture peek' },
          el('img', { src: sourceFor(state.index), alt: 'Drawing to copy' }),
        ),
        el('div', { class: 'clock-wrap' }, timer),
      ];
    }

    function renderDraw() {
      const player = state.players[state.index];
      const done = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Done',
        disabled: true,
      });
      const holder = el('div', { class: 'pad-holder' });
      const tools = el('div', { class: 'pad-tools' });

      requestAnimationFrame(() => {
        pad = createPad(() => {
          done.disabled = pad.empty;
        });
        holder.append(pad.canvas);
        tools.append(inkPicker((ink) => pad.setColour(ink)));
        tools.append(
          el('button', { class: 'btn btn-ghost', type: 'button', text: 'Undo', onclick: () => pad.undo() }),
          el('button', { class: 'btn btn-ghost', type: 'button', text: 'Clear', onclick: () => pad.wipe() }),
        );
      });

      done.addEventListener('click', () => {
        if (!pad || pad.empty) return;
        state.chain.push({ player: state.index, data: pad.toDataURL() });
        pad.destroy();
        pad = null;
        state.index += 1;
        if (state.index >= state.players.length) {
          state.step = 'scoring';
          scoreAll();
        } else {
          state.step = 'peek-handoff';
        }
        render();
      });

      return [
        roundHead({
          title: `${player.name}, copy it from memory`,
          sub: 'No peeking at the last one.',
        }),
        holder,
        tools,
        el('div', { class: 'btn-row' }, done),
      ];
    }

    async function scoreAll() {
      const sims = [];
      for (const entry of state.chain) {
        sims.push(await similarity(state.original, entry.data));
      }
      state.sims = sims;
      const sorted = [...sims].sort((a, b) => b - a);
      const unique = [...new Set(sorted.map((value) => Math.round(value * 1000)))];
      const pointsByValue = new Map(unique.map((value, index) => [value, [3, 2, 1][index] ?? 0]));
      state.gains = new Map();
      sims.forEach((value, index) => {
        const points = pointsByValue.get(Math.round(value * 1000)) || 0;
        const name = state.players[state.chain[index].player].name;
        state.gains.set(name, points);
        state.players[state.chain[index].player].score += points;
      });
      state.step = 'reveal';
      render();
    }

    function renderScoring() {
      return [roundHead({ title: 'Scoring the copies', sub: 'One second.' })];
    }

    function renderReveal() {
      return [
        roundHead({
          title: 'The relay',
          sub: `It started as a ${state.shape}.`,
        }),
        el(
          'div',
          { class: 'chain' },
          el(
            'figure',
            { class: 'chain-item' },
            el('img', { src: state.original, alt: 'Original drawing' }),
            el('figcaption', { text: 'original' }),
          ),
          state.chain.map((entry, index) =>
            el(
              'figure',
              { class: 'chain-item' },
              el('img', { src: entry.data, alt: `Copy by ${state.players[entry.player].name}` }),
              el('figcaption', {
                text: `${state.players[entry.player].name} · ${Math.round(state.sims[index] * 100)}% match`,
              }),
            ),
          ),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary',
            type: 'button',
            text: 'Play again',
            onclick: () => {
              for (const player of state.players) player.score = 0;
              startGame(state.players.map((player) => player.name));
            },
          }),
          el('button', {
            class: 'btn btn-ghost',
            type: 'button',
            text: 'All games',
            onclick: ctx.goHome,
          }),
        ),
      ];
    }

    function render() {
      if (state.step !== 'peek') stopCountdown();
      if (state.step !== 'draw' && pad) {
        pad.destroy();
        pad = null;
      }
      clear(stage);
      let parts;
      if (state.step === 'setup') parts = renderSetup();
      else if (state.step === 'peek-handoff') parts = renderPeekHandoff();
      else if (state.step === 'peek') parts = renderPeek();
      else if (state.step === 'draw') parts = renderDraw();
      else if (state.step === 'scoring') parts = renderScoring();
      else parts = renderReveal();

      append(stage, parts);
      const focusable = stage.querySelector('.btn-primary, input');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      stopCountdown();
      if (pad) pad.destroy();
      clear(root);
    };
  },
};
