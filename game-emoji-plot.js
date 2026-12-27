// Emoji Plot: one player describes a film in emoji only, everyone else guesses it
// from four options.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, shuffle, pick } from './play.js';
import { FILMS } from './films.js';

const ROUNDS = 3;


export default {
  id: 'emoji-plot',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      film: '',
      director: 0,
      emoji: '',
      turn: 0,
      guessers: [],
      options: [],
      gains: new Map(),
      lastResult: null,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.film = pick(FILMS, state.used);
      state.used.push(state.film);
      state.director = (state.round - 1) % state.players.length;
      state.emoji = '';
      state.turn = 0;
      state.guessers = state.players
        .map((player, index) => index)
        .filter((index) => index !== state.director);
      state.gains = new Map();
      state.lastResult = null;
      state.step = 'director-handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'Emoji Plot',
        sub: 'Describe a film using only emoji. Everyone else guesses the title.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.used = [];
          beginRound();
        },
      });
    }

    function renderDirectorHandoff() {
      const director = state.players[state.director];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'You get a film to describe.',
        name: director.name,
        note: 'Emoji only. No letters, no numbers.',
        cta: `I am ${director.name}`,
        onReady: () => {
          state.step = 'director';
          render();
        },
      });
    }

    function renderDirector() {
      const director = state.players[state.director];
      const input = el('input', {
        type: 'text',
        class: 'emoji-input',
        placeholder: '🦈 🌊 🚤',
        maxlength: '40',
        autocomplete: 'off',
        inputmode: 'text',
        'aria-label': 'Your emoji description',
      });
      const error = el('p', { class: 'hint error', hidden: true, text: 'Emoji only, no letters or numbers.' });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Send it to the group',
        disabled: true,
      });

      function validate() {
        const value = input.value.trim();
        const hasLetters = /[a-z0-9]/i.test(value);
        error.hidden = !hasLetters;
        submit.disabled = value.length === 0 || hasLetters;
      }

      input.addEventListener('input', validate);
      submit.addEventListener('click', () => {
        const value = input.value.trim();
        if (!value || /[a-z0-9]/i.test(value)) return;
        state.emoji = value;
        state.options = shuffle([
          state.film,
          ...shuffle(FILMS.filter((film) => film !== state.film)).slice(0, 3),
        ]);
        state.turn = 0;
        state.step = 'guess-handoff';
        render();
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `${director.name}, your film`,
          sub: 'Describe it in emoji only.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'prompt', text: state.film }),
          el('p', { class: 'hint', text: 'Do not say the title out loud.' }),
        ),
        el('label', { class: 'field' }, 'Emoji description', input, error),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function renderGuessHandoff() {
      const player = state.players[state.guessers[state.turn]];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Which film is this?',
        name: player.name,
        note: 'One guess each.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'guess';
          render();
        },
      });
    }

    function renderGuess() {
      const playerIndex = state.guessers[state.turn];
      const player = state.players[playerIndex];

      return [
        roundHead({
          title: `${player.name}, which film?`,
          sub: 'Four options, one guess.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el('div', { class: 'emoji-plot', 'aria-label': 'Emoji description' }, state.emoji),
        el(
          'ul',
          { class: 'name-vote-list' },
          state.options.map((title) =>
            el(
              'li',
              {},
              el('button', {
                class: 'btn btn-block',
                type: 'button',
                text: title,
                onclick: () => resolveGuess(title),
              }),
            ),
          ),
        ),
      ];
    }

    function resolveGuess(picked) {
      const correct = picked === state.film;
      const name = state.players[state.guessers[state.turn]].name;
      state.gains = new Map([[name, correct ? 1 : 0]]);
      if (correct) {
        state.players[state.guessers[state.turn]].score += 1;
        const directorName = state.players[state.director].name;
        state.gains.set(directorName, (state.gains.get(directorName) || 0) + 1);
        state.players[state.director].score += 1;
      }
      state.lastResult = { correct, name, picked };
      state.step = 'result';
      render();
    }

    function renderResult() {
      const last = state.turn + 1 >= state.guessers.length;
      return [
        roundHead({
          title: state.lastResult.correct ? 'Correct' : 'Wrong film',
          sub: `It was ${state.film}.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          el('div', { class: 'emoji-plot', 'aria-label': 'Emoji description' }, state.emoji),
          el('p', {
            class: 'hint',
            text: state.lastResult.correct
              ? `${state.lastResult.name} got it. Both of you score.`
              : `${state.lastResult.name} said ${state.lastResult.picked}.`,
          }),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Round scores' : 'Next guess',
            onclick: () => {
              if (last) {
                state.step = 'scores';
                render();
              } else {
                state.turn += 1;
                state.step = 'guess-handoff';
                render();
              }
            },
          }),
        ),
      ];
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      return [
        roundHead({
          title: `Round ${state.round} done`,
          sub: last ? 'Last round.' : 'Next director steps up.',
          round: state.round,
          rounds: ROUNDS,
        }),
        scoreList([...state.players].sort((a, b) => b.score - a.score)),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next round',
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
      else if (state.step === 'director-handoff') parts = renderDirectorHandoff();
      else if (state.step === 'director') parts = renderDirector();
      else if (state.step === 'guess-handoff') parts = renderGuessHandoff();
      else if (state.step === 'guess') parts = renderGuess();
      else if (state.step === 'result') parts = renderResult();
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
