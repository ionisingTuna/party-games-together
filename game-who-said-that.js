// Who Said That: everyone answers the same question in secret,
// then the group guesses who wrote each answer.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, shuffle, pick } from './play.js';

const ROUNDS = 2;
const PROMPTS = [
  'The worst thing to hear from your landlord',
  'A hill you would happily die on',
  'The most useless fact you know',
  'Something you would never do again',
  'The best thing about being an adult',
  'A rule you always break',
  'The worst way to start a Monday',
  'Something everyone pretends to enjoy',
  'The strangest thing in your kitchen',
  'A skill you wish you had',
  'The worst gift you have received',
  'Something you would queue two hours for',
  'A thing you own that you never use',
  'The most overrated food',
  'Your most irrational fear',
  'A place you would go back to tomorrow',
];

export default {
  id: 'who-said-that',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      prompt: '',
      used: [],
      answers: [],
      turn: 0,
      queue: [],
      qIndex: 0,
      rotation: 0,
      guesser: 0,
      gains: new Map(),
      lastResult: null,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.prompt = pick(PROMPTS, state.used);
      state.used.push(state.prompt);
      state.answers = [];
      state.turn = 0;
      state.queue = [];
      state.qIndex = 0;
      state.rotation = 0;
      state.gains = new Map();
      state.lastResult = null;
      state.step = 'handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'Who Said That',
        sub: 'Same question, secret answers. Then guess who wrote each one.',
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
        sub: 'Answer honestly, nobody sees it yet.',
        name: player.name,
        note: 'Everyone answers the same question.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'answer';
          render();
        },
      });
    }

    function renderAnswer() {
      const player = state.players[state.turn];
      const input = el('textarea', {
        placeholder: 'Your answer',
        'aria-label': `Answer from ${player.name}`,
        maxlength: '80',
        rows: '3',
        autocapitalize: 'sentences',
      });
      const submit = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Lock it in',
        disabled: true,
      });

      input.addEventListener('input', () => {
        submit.disabled = input.value.trim().length === 0;
      });

      submit.addEventListener('click', () => {
        const text = input.value.trim();
        if (!text) return;
        state.answers.push({ player: state.turn, text });
        state.turn += 1;
        if (state.turn >= state.players.length) {
          state.queue = shuffle(state.answers.map((entry) => entry.player));
          state.qIndex = 0;
          state.rotation = 0;
          startGuess();
        } else {
          state.step = 'handoff';
          render();
        }
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `Round ${state.round} of ${ROUNDS}`,
          sub: `${player.name} is answering`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el('div', { class: 'panel' }, el('p', { class: 'prompt', text: state.prompt })),
        el('label', { class: 'field' }, 'Your answer', input),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function answerAt(playerIndex) {
      return state.answers.find((entry) => entry.player === playerIndex);
    }

    function startGuess() {
      const author = state.queue[state.qIndex];
      let guesser = state.rotation % state.players.length;
      let guard = 0;
      while (guesser === author && guard < state.players.length) {
        guesser = (guesser + 1) % state.players.length;
        guard += 1;
      }
      state.guesser = guesser;
      state.rotation = (guesser + 1) % state.players.length;
      state.step = 'guess-handoff';
      render();
    }

    function renderGuessHandoff() {
      const guesser = state.players[state.guesser];
      return handoffScreen({
        title: 'Who wrote it?',
        sub: `Answer ${state.qIndex + 1} of ${state.queue.length}`,
        name: guesser.name,
        note: 'You get the answer on the next screen.',
        cta: `I am ${guesser.name}`,
        onReady: () => {
          state.step = 'guess';
          render();
        },
      });
    }

    function renderGuess() {
      const guesser = state.players[state.guesser];
      const author = state.queue[state.qIndex];
      const entry = answerAt(author);

      return [
        roundHead({
          title: `${guesser.name}, who wrote this?`,
          sub: state.prompt,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel quote' },
          el('p', { class: 'quote-text', text: entry.text }),
        ),
        el(
          'ul',
          { class: 'name-vote-list' },
          state.players.map((player, index) =>
            el(
              'li',
              {},
              el('button', {
                class: 'btn btn-block',
                type: 'button',
                text: player.name,
                disabled: index === state.guesser,
                onclick: () => resolveGuess(index),
              }),
            ),
          ),
        ),
      ];
    }

    function resolveGuess(picked) {
      const author = state.queue[state.qIndex];
      const correct = picked === author;
      state.gains = new Map();

      if (correct) {
        for (const [index, player] of state.players.entries()) {
          if (index !== author) state.gains.set(player.name, 1);
        }
      } else {
        state.gains.set(state.players[author].name, 1);
      }

      for (const player of state.players) {
        player.score += state.gains.get(player.name) || 0;
      }

      state.lastResult = {
        correct,
        author,
        picked,
        text: answerAt(author).text,
      };
      state.step = 'result';
      render();
    }

    function renderResult() {
      const { correct, author, picked } = state.lastResult;
      const last = state.qIndex + 1 >= state.queue.length;

      return [
        roundHead({
          title: correct ? 'Got it' : 'Fooled you',
          sub: correct
            ? `That was ${state.players[author].name}. Everyone except ${state.players[author].name} scores.`
            : `It was ${state.players[author].name}. ${state.players[picked].name} took the blame.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel quote' },
          el('p', { class: 'quote-text', text: state.lastResult.text }),
          el('p', { class: 'hint', text: `Written by ${state.players[author].name}` }),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Round scores' : 'Next answer',
            onclick: () => {
              if (last) {
                state.step = 'scores';
                render();
              } else {
                state.qIndex += 1;
                startGuess();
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
          sub: last ? 'Last round.' : 'One more round to go.',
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
      else if (state.step === 'handoff') parts = renderHandoff();
      else if (state.step === 'answer') parts = renderAnswer();
      else if (state.step === 'guess-handoff') parts = renderGuessHandoff();
      else if (state.step === 'guess') parts = renderGuess();
      else if (state.step === 'result') parts = renderResult();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('textarea, .btn-primary');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      clear(root);
    };
  },
};
