// Movie in 3 Words: one player describes a film in exactly three words,
// everyone else types a guess.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, pick } from './play.js';
import { FILMS } from './films.js';

const ROUNDS = 3;

const STOP_WORDS = ['the', 'a', 'an', 'of', 'and', 'in', 'to'];

function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesGuess(guess, title) {
  const g = normalise(guess);
  const t = normalise(title);
  if (!g || !t) return false;
  if (g === t) return true;
  const titleWords = t.split(' ').filter((word) => !STOP_WORDS.includes(word));
  const guessWords = g.split(' ').filter((word) => !STOP_WORDS.includes(word));
  if (!titleWords.length) return false;
  const hits = titleWords.filter((word) => guessWords.includes(word)).length;
  if (hits / titleWords.length >= 0.6) return true;
  if (g.length >= 4 && (t.includes(g) || g.includes(t))) return true;
  return false;
}

export default {
  id: 'movie-three-words',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      film: '',
      director: 0,
      words: '',
      guessers: [],
      turn: 0,
      gains: new Map(),
      lastResult: null,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.film = pick(FILMS, state.used);
      state.used.push(state.film);
      state.director = (state.round - 1) % state.players.length;
      state.words = '';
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
        title: 'Movie in 3 Words',
        sub: 'Describe a film in exactly three words. Everyone else types a guess.',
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
        note: 'Three words only, and none of them from the title.',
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
        placeholder: 'three words',
        maxlength: '40',
        autocomplete: 'off',
        'aria-label': 'Your three word description',
      });
      const error = el('p', { class: 'hint error', hidden: true });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Send it to the group',
        disabled: true,
      });

      function validate() {
        const value = input.value.trim();
        const words = value.split(/\s+/).filter(Boolean);
        const titleWords = normalise(state.film).split(' ');
        const usesTitle = words.some((word) => titleWords.includes(normalise(word)));
        let message = '';
        if (value && words.length !== 3) message = 'Exactly three words.';
        else if (value && usesTitle) message = 'None of the words can come from the title.';
        error.textContent = message;
        error.hidden = !message;
        submit.disabled = !value || Boolean(message);
      }

      input.addEventListener('input', validate);
      submit.addEventListener('click', () => {
        const value = input.value.trim();
        const words = value.split(/\s+/).filter(Boolean);
        if (words.length !== 3) return;
        state.words = value;
        state.turn = 0;
        state.step = 'guess-handoff';
        render();
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `${director.name}, your film`,
          sub: 'Three words. No title words.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'prompt', text: state.film }),
          el('p', { class: 'hint', text: 'Do not say the title out loud.' }),
        ),
        el('label', { class: 'field' }, 'Your three words', input, error),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function renderGuessHandoff() {
      const player = state.players[state.guessers[state.turn]];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Which film is it?',
        name: player.name,
        note: 'Type your guess, spelling does not have to be perfect.',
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
      const input = el('input', {
        type: 'text',
        placeholder: 'Film title',
        maxlength: '60',
        autocomplete: 'off',
        autocapitalize: 'words',
        'aria-label': `Guess from ${player.name}`,
      });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Lock guess',
        disabled: true,
      });

      input.addEventListener('input', () => {
        submit.disabled = input.value.trim().length === 0;
      });

      submit.addEventListener('click', () => {
        const value = input.value.trim();
        if (!value) return;
        resolveGuess(playerIndex, value);
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `${player.name}, which film?`,
          sub: `The clue: "${state.words}"`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el('div', { class: 'panel' }, el('p', { class: 'prompt', text: state.words })),
        el('label', { class: 'field' }, 'Your guess', input),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function resolveGuess(playerIndex, guess) {
      const correct = matchesGuess(guess, state.film);
      const name = state.players[playerIndex].name;
      state.gains = new Map();
      if (correct) {
        state.gains.set(name, 2);
        state.players[playerIndex].score += 2;
        const directorName = state.players[state.director].name;
        state.gains.set(directorName, 1);
        state.players[state.director].score += 1;
      }
      state.lastResult = { correct, name, guess };
      state.step = 'result';
      render();
    }

    function renderResult() {
      const last = state.turn + 1 >= state.guessers.length;
      return [
        roundHead({
          title: state.lastResult.correct ? 'Correct' : 'Nope',
          sub: `The film was ${state.film}.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'prompt', text: state.words }),
          el('p', {
            class: 'hint',
            text: state.lastResult.correct
              ? `${state.lastResult.name} got it. Two points for them, one for the clue giver.`
              : `${state.lastResult.name} guessed ${state.lastResult.guess}.`,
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
          sub: last ? 'Last round.' : 'Next clue giver steps up.',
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
