// Wavelength Dial: one player sees where the target sits between two extremes
// and gives a clue. Everyone else slides the dial to where they think it is.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, pick } from './play.js';

const ROUNDS = 3;
const SPECTRUMS = [
  ['freezing', 'boiling'],
  ['useless', 'essential'],
  ['boring', 'terrifying'],
  ['cheap', 'fancy'],
  ['underrated', 'overrated'],
  ['quiet', 'chaotic'],
  ['healthy', 'unhealthy'],
  ['common', 'rare'],
  ['bad idea', 'great idea'],
  ['childish', 'grown up'],
  ['tastes great', 'tastes awful'],
  ['safe', 'dangerous'],
  ['old fashioned', 'futuristic'],
  ['overrated', 'underrated'],
];

function pointsFor(distance) {
  if (distance <= 5) return 4;
  if (distance <= 10) return 3;
  if (distance <= 20) return 2;
  if (distance <= 35) return 1;
  return 0;
}

function spectrumBar({ low, high, target, guesses = [] }) {
  return el(
    'div',
    { class: 'spectrum' },
    el(
      'div',
      { class: 'spectrum-track' },
      target !== undefined
        ? el('span', { class: 'spectrum-target', style: `left:${target}%` })
        : null,
      guesses.map((guess) =>
        el('span', {
          class: 'spectrum-pin',
          style: `left:${guess.position}%`,
          title: guess.label,
        }),
      ),
    ),
    el(
      'div',
      { class: 'spectrum-labels' },
      el('span', { text: low }),
      el('span', { text: high }),
    ),
  );
}

export default {
  id: 'wavelength-dial',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      low: '',
      high: '',
      target: 50,
      psychic: 0,
      clue: '',
      guesses: [],
      turn: 0,
      value: 50,
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      const pair = pick(SPECTRUMS, state.used);
      state.used.push(pair);
      state.low = pair[0];
      state.high = pair[1];
      state.target = 12 + Math.floor(Math.random() * 76);
      state.psychic = Math.floor(Math.random() * state.players.length);
      state.clue = '';
      state.guesses = [];
      state.turn = 0;
      state.value = 50;
      state.gains = new Map();
      state.step = 'psychic-handoff';
      render();
    }

    function guessers() {
      return state.players.map((player, index) => index).filter((index) => index !== state.psychic);
    }

    function renderSetup() {
      return setupScreen({
        title: 'Wavelength Dial',
        sub: 'One player sees the target and gives a clue. Everyone else slides the dial to it.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.used = [];
          beginRound();
        },
      });
    }

    function renderPsychicHandoff() {
      const psychic = state.players[state.psychic];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'You are the clue giver this round.',
        name: psychic.name,
        note: 'Do not show the screen to anyone.',
        cta: `I am ${psychic.name}`,
        onReady: () => {
          state.step = 'psychic';
          render();
        },
      });
    }

    function renderPsychic() {
      const psychic = state.players[state.psychic];
      const input = el('input', {
        type: 'text',
        placeholder: 'One clue, two or three words',
        maxlength: '48',
        autocomplete: 'off',
        'aria-label': 'Your clue',
      });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Give the clue',
        disabled: true,
      });

      input.addEventListener('input', () => {
        submit.disabled = input.value.trim().length === 0;
      });

      submit.addEventListener('click', () => {
        const text = input.value.trim();
        if (!text) return;
        state.clue = text;
        state.turn = 0;
        state.step = 'guess-handoff';
        render();
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `${psychic.name}, place the target`,
          sub: 'The dial shows where it sits. Write a clue that lands the group there.',
          round: state.round,
          rounds: ROUNDS,
        }),
        spectrumBar({ low: state.low, high: state.high, target: state.target }),
        el('label', { class: 'field' }, 'Your clue', input),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function renderGuessHandoff() {
      const order = guessers();
      const player = state.players[order[state.turn]];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Guess where the clue sits.',
        name: player.name,
        note: 'Slide the dial, then lock it in.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.value = 50;
          state.step = 'guess';
          render();
        },
      });
    }

    function renderGuess() {
      const order = guessers();
      const playerIndex = order[state.turn];
      const player = state.players[playerIndex];
      const slider = el('input', {
        class: 'dial',
        type: 'range',
        min: '0',
        max: '100',
        step: '1',
        value: String(state.value),
        'aria-label': `Dial between ${state.low} and ${state.high}`,
      });
      slider.addEventListener('input', () => {
        state.value = Number(slider.value);
      });

      const lock = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Lock guess',
        onclick: () => {
          state.guesses.push({ player: playerIndex, position: state.value });
          state.turn += 1;
          if (state.turn >= guessers().length) {
            score();
          } else {
            state.step = 'guess-handoff';
          }
          render();
        },
      });

      return [
        roundHead({
          title: `${player.name}, where is it?`,
          sub: `The clue: "${state.clue}"`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          spectrumBar({ low: state.low, high: state.high }),
          slider,
        ),
        el('div', { class: 'btn-row' }, lock),
      ];
    }

    function score() {
      state.gains = new Map();
      let best = 0;
      for (const guess of state.guesses) {
        const distance = Math.abs(guess.position - state.target);
        const points = pointsFor(distance);
        guess.distance = distance;
        guess.points = points;
        best = Math.max(best, points);
        const name = state.players[guess.player].name;
        state.gains.set(name, points);
      }
      const psychicPoints = best >= 4 ? 3 : best === 3 ? 2 : best === 2 ? 1 : 0;
      state.gains.set(state.players[state.psychic].name, psychicPoints);

      for (const player of state.players) {
        player.score += state.gains.get(player.name) || 0;
      }
      state.step = 'scores';
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      const psychic = state.players[state.psychic];

      return [
        roundHead({
          title: 'Where it really was',
          sub: `${state.low} to ${state.high}, and the target was here.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        spectrumBar({
          low: state.low,
          high: state.high,
          target: state.target,
          guesses: state.guesses.map((guess) => ({
            position: guess.position,
            label: state.players[guess.player].name,
          })),
        }),
        el(
          'ul',
          { class: 'score-list' },
          state.guesses.map((guess) =>
            el(
              'li',
              { class: 'score-row' },
              el('span', { class: 'score-name', text: state.players[guess.player].name }),
              el('span', {
                class: 'score-points',
                text: `${guess.distance} away · ${guess.points} pts`,
              }),
            ),
          ),
        ),
        el('p', {
          class: 'hint',
          text: `Clue from ${psychic.name}: "${state.clue}"`,
        }),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next spectrum',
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
      else if (state.step === 'psychic-handoff') parts = renderPsychicHandoff();
      else if (state.step === 'psychic') parts = renderPsychic();
      else if (state.step === 'guess-handoff') parts = renderGuessHandoff();
      else if (state.step === 'guess') parts = renderGuess();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('input[type="text"], .btn-primary');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      clear(root);
    };
  },
};
