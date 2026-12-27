// The Price Is Wrong: everyone guesses what an odd object costs.
// Closest guess takes the most points. Prices are rough typical prices in euro.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, pick } from './play.js';

const ROUNDS = 4;

const ITEMS = [
  { name: 'a jar of honey', emoji: '🍯', price: 5 },
  { name: 'a rubber duck', emoji: '🦆', price: 3 },
  { name: 'a disco ball', emoji: '🪩', price: 25 },
  { name: 'a garden gnome', emoji: '🧙', price: 20 },
  { name: 'a cinema ticket in Berlin', emoji: '🎟️', price: 12 },
  { name: 'a pineapple', emoji: '🍍', price: 2.5 },
  { name: 'a decent umbrella', emoji: '☂️', price: 15 },
  { name: 'a bike lock', emoji: '🔒', price: 35 },
  { name: 'a houseplant', emoji: '🪴', price: 15 },
  { name: 'a coffee in Berlin', emoji: '☕', price: 3.5 },
  { name: 'a hot air balloon ride', emoji: '🎈', price: 250 },
  { name: 'a second hand fridge', emoji: '🧊', price: 120 },
  { name: 'a pair of novelty socks', emoji: '🧦', price: 8 },
  { name: 'a tub of ice cream', emoji: '🍨', price: 4 },
  { name: 'a karaoke room for an hour', emoji: '🎤', price: 30 },
  { name: 'a taxi across Berlin', emoji: '🚕', price: 25 },
  { name: 'a haircut', emoji: '💇', price: 25 },
  { name: 'a pint of beer in Berlin', emoji: '🍺', price: 4 },
  { name: 'a 12 pack of toilet roll', emoji: '🧻', price: 5 },
  { name: 'a decent olive oil', emoji: '🫒', price: 12 },
  { name: 'a gym day pass', emoji: '🏋️', price: 12 },
  { name: 'a garden chair', emoji: '🪑', price: 40 },
  { name: 'a jar of Marmite', emoji: '🫙', price: 6 },
  { name: 'a single avocado', emoji: '🥑', price: 1.5 },
];

function euro(value) {
  const rounded = Math.round(value * 100) / 100;
  return `€${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}

export default {
  id: 'price-is-wrong',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      item: null,
      turn: 0,
      guesses: [],
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.item = pick(ITEMS, state.used.map((entry) => entry.name));
      state.used.push(state.item);
      state.turn = 0;
      state.guesses = [];
      state.gains = new Map();
      state.step = 'handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'The Price Is Wrong',
        sub: 'Everyone guesses what an odd object costs. Closest guess scores most.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.used = [];
          beginRound();
        },
      });
    }

    function renderHandoff() {
      const player = state.players[state.turn];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Guess in secret, no peeking.',
        name: player.name,
        note: 'Rough prices, in euro.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'guess';
          render();
        },
      });
    }

    function renderGuess() {
      const player = state.players[state.turn];
      const input = el('input', {
        type: 'number',
        inputmode: 'decimal',
        min: '0',
        step: '0.5',
        placeholder: '0',
        class: 'price-input',
        'aria-label': `Price guess from ${player.name} in euro`,
      });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Lock guess',
        disabled: true,
      });

      input.addEventListener('input', () => {
        const value = Number(input.value);
        submit.disabled = !(value > 0);
      });

      submit.addEventListener('click', () => {
        const value = Number(input.value);
        if (!(value > 0)) return;
        state.guesses.push({ player: state.turn, value });
        state.turn += 1;
        if (state.turn >= state.players.length) {
          score();
        } else {
          state.step = 'handoff';
        }
        render();
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `${player.name}, what does it cost?`,
          sub: 'Closest guess wins the round.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel item-card' },
          el('span', { class: 'item-emoji', 'aria-hidden': 'true', text: state.item.emoji }),
          el('p', { class: 'prompt', text: state.item.name }),
        ),
        el(
          'label',
          { class: 'field price-field' },
          'Your guess in euro',
          el('span', { class: 'price-wrap' }, el('span', { class: 'price-euro', text: '€' }), input),
        ),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function score() {
      const rows = state.guesses.map((guess) => ({
        ...guess,
        error: Math.abs(guess.value - state.item.price) / state.item.price,
      }));
      const uniqueErrors = [...new Set(rows.map((row) => row.error))].sort((a, b) => a - b);
      const pointsByError = new Map();
      uniqueErrors.forEach((error, index) => {
        pointsByError.set(error, [3, 2, 1][index] ?? 0);
      });

      state.gains = new Map();
      for (const row of rows) {
        row.points = pointsByError.get(row.error) || 0;
        const name = state.players[row.player].name;
        state.gains.set(name, row.points);
        state.players[row.player].score += row.points;
      }
      state.rows = rows.sort((a, b) => a.error - b.error);
      state.step = 'scores';
    }

    function renderScores() {
      const last = state.round >= ROUNDS;

      return [
        roundHead({
          title: `It costs ${euro(state.item.price)}`,
          sub: `${state.item.emoji} ${state.item.name}`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'ul',
          { class: 'score-list' },
          state.rows.map((row) =>
            el(
              'li',
              { class: 'score-row', dataset: { leader: String(row.points === 3) } },
              el('span', { class: 'score-name', text: state.players[row.player].name }),
              el('span', {
                class: 'score-points',
                text: `${euro(row.value)} · ${Math.round(row.error * 100)}% off · ${row.points} pts`,
              }),
            ),
          ),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next item',
            onclick: () => {
              if (last) {
                state.step = 'final';
                render();
              } else {
                state.round += 1;
                beginRound();
              }
            },
          }),
        ),
      ];
    }

    function renderFinal() {
      const sorted = [...state.players].sort((a, b) => b.score - a.score);
      const best = sorted[0] ? sorted[0].score : 0;
      const winners = sorted.filter((player) => player.score === best).map((player) => player.name);

      return [
        roundHead({
          title: winners.length > 1 ? 'Shared win' : `${winners[0]} wins`,
          sub: winners.length > 1 ? winners.join(', ') : `On ${best} points.`,
        }),
        scoreList(sorted),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary',
            type: 'button',
            text: 'Play again',
            onclick: () => {
              for (const player of state.players) player.score = 0;
              state.round = 1;
              state.used = [];
              beginRound();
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
      clear(stage);
      let parts;
      if (state.step === 'setup') parts = renderSetup();
      else if (state.step === 'handoff') parts = renderHandoff();
      else if (state.step === 'guess') parts = renderGuess();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('input[type="number"], .btn-primary');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      clear(root);
    };
  },
};
