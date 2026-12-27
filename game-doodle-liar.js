// Doodle Liar: everyone draws the same word except one player.
// Draw pass and play, then vote on who was faking it.

import { el, append, clear } from './dom.js';
import {
  roundHead,
  setupScreen,
  handoffScreen,
  scoreList,
  shuffle,
  pick,
  LETTERS,
  tally,
  topKey,
} from './play.js';
import { createPad, inkPicker } from './pad.js';

const ROUNDS = 3;
const WORDS = [
  'lighthouse',
  'umbrella',
  'bicycle',
  'toaster',
  'octopus',
  'cactus',
  'sandwich',
  'roller skate',
  'windmill',
  'telescope',
  'pineapple',
  'traffic cone',
  'accordion',
  'hedgehog',
  'spaceship',
  'mermaid',
  'wheelbarrow',
  'kettle',
];

export default {
  id: 'doodle-liar',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      word: '',
      faker: 0,
      usedWords: [],
      drawings: [],
      order: [],
      votes: [],
      voter: 0,
      selection: null,
      gains: new Map(),
      outcome: null,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);
    let pad = null;

    function beginRound() {
      state.word = pick(WORDS, state.usedWords);
      state.usedWords.push(state.word);
      state.faker = Math.floor(Math.random() * state.players.length);
      state.drawings = [];
      state.votes = [];
      state.voter = 0;
      state.selection = null;
      state.gains = new Map();
      state.outcome = null;
      state.step = 'handoff';
      state.turn = 0;
      render();
    }

    function drawingFor(index) {
      return state.drawings.find((entry) => entry.player === index);
    }

    function letterFor(playerIndex) {
      const entry = drawingFor(playerIndex);
      return entry ? entry.letter : '?';
    }

    // ---- screens -----------------------------------------------------------

    function renderSetup() {
      return setupScreen({
        title: 'Doodle Liar',
        sub: 'Everyone draws the same word, except one player who has no idea. Find the faker.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.usedWords = [];
          beginRound();
        },
      });
    }

    function renderHandoff() {
      const player = state.players[state.turn];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Draw in secret. Nobody else looks.',
        name: player.name,
        note:
          state.turn === state.faker
            ? 'Draw something convincing.'
            : 'You get the word on the next screen.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'draw';
          render();
        },
      });
    }

    function renderDraw() {
      const player = state.players[state.turn];
      const isFaker = state.turn === state.faker;
      const done = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Done drawing',
        disabled: true,
      });

      const padHolder = el('div', { class: 'pad-holder' });
      const tools = el('div', { class: 'pad-tools' });

      requestAnimationFrame(() => {
        pad = createPad(() => {
          done.disabled = pad.empty;
        });
        padHolder.append(pad.canvas);

        tools.append(inkPicker((ink) => pad.setColour(ink)));

        tools.append(
          el('button', {
            class: 'btn btn-ghost',
            type: 'button',
            text: 'Undo',
            onclick: () => pad.undo(),
          }),
          el('button', {
            class: 'btn btn-ghost',
            type: 'button',
            text: 'Clear',
            onclick: () => pad.wipe(),
          }),
        );
      });

      done.addEventListener('click', () => {
        if (!pad || pad.empty) return;
        state.drawings.push({ player: state.turn, data: pad.toDataURL(), letter: '' });
        pad.destroy();
        pad = null;
        state.turn += 1;
        if (state.turn >= state.players.length) {
          state.order = shuffle(state.drawings.map((entry) => entry.player));
          state.order.forEach((playerIndex, position) => {
            const entry = drawingFor(playerIndex);
            if (entry) entry.letter = LETTERS[position];
          });
          state.step = 'reveal';
        } else {
          state.step = 'handoff';
        }
        render();
      });

      return [
        roundHead({
          title: `Round ${state.round} of ${ROUNDS}`,
          sub: `${player.name} is drawing`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: `role-banner${isFaker ? ' is-faker' : ''}` },
          el('span', { class: 'role-label', text: isFaker ? 'You are the liar' : 'Your word' }),
          el('span', { class: 'role-word', text: isFaker ? 'You do not get one' : state.word }),
          el('span', {
            class: 'hint',
            text: isFaker
              ? 'Fake it. Copy what the others might draw.'
              : 'Do not say it out loud.',
          }),
        ),
        padHolder,
        tools,
        el('div', { class: 'btn-row' }, done),
      ];
    }

    function renderReveal() {
      const gallery = el(
        'ul',
        { class: 'doodle-grid' },
        state.order.map((playerIndex) => {
          const entry = drawingFor(playerIndex);
          return el(
            'li',
            { class: 'doodle' },
            el('img', { src: entry.data, alt: `Drawing ${entry.letter}` }),
            el('span', { class: 'doodle-letter', text: entry.letter }),
          );
        }),
      );

      return [
        roundHead({
          title: 'All the drawings',
          sub: 'One of these had no idea what the word was.',
          round: state.round,
          rounds: ROUNDS,
        }),
        gallery,
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: 'Vote for the faker',
            onclick: () => {
              state.voter = 0;
              state.step = 'vote-handoff';
              render();
            },
          }),
        ),
      ];
    }

    function renderVoteHandoff() {
      const voter = state.players[state.voter];
      return handoffScreen({
        title: 'Vote',
        sub: 'Pick the drawing you think was faked.',
        name: voter.name,
        note: 'Your own drawing is locked.',
        cta: `I am ${voter.name}`,
        onReady: () => {
          state.selection = null;
          state.step = 'vote';
          render();
        },
      });
    }

    function renderVote() {
      const voter = state.players[state.voter];
      const lock = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: 'Lock vote',
        disabled: true,
      });

      const grid = el(
        'ul',
        { class: 'doodle-grid is-voting' },
        state.order.map((playerIndex) => {
          const entry = drawingFor(playerIndex);
          const own = playerIndex === state.voter;
          const button = el(
            'button',
            {
              class: 'doodle doodle-pick',
              type: 'button',
              disabled: own,
              'aria-label': own ? `Your drawing, ${entry.letter}` : `Vote for drawing ${entry.letter}`,
              onclick: () => {
                state.selection = playerIndex;
                grid.querySelectorAll('.doodle-pick').forEach((node) => {
                  node.classList.toggle('is-picked', node === button);
                });
                lock.disabled = false;
              },
            },
            el('img', { src: entry.data, alt: '' }),
            el('span', { class: 'doodle-letter', text: own ? 'yours' : entry.letter }),
          );
          return el('li', {}, button);
        }),
      );

      lock.addEventListener('click', () => {
        if (state.selection === null) return;
        state.votes.push({ voter: state.voter, target: state.selection });
        state.voter += 1;
        if (state.voter >= state.players.length) {
          score();
        } else {
          state.step = 'vote-handoff';
        }
        render();
      });

      return [
        roundHead({
          title: `${voter.name}, who is the liar?`,
          sub: 'Tap a drawing, then lock it in.',
          round: state.round,
          rounds: ROUNDS,
        }),
        grid,
        el('div', { class: 'btn-row' }, lock),
      ];
    }

    function score() {
      const counts = tally(state.votes, 'target');
      const { key, tie } = topKey(counts);
      const caught = !tie && key === state.faker;
      state.gains = new Map();

      if (caught) {
        for (const vote of state.votes) {
          if (vote.target === state.faker) {
            const name = state.players[vote.voter].name;
            state.gains.set(name, (state.gains.get(name) || 0) + 1);
          }
        }
      } else {
        const name = state.players[state.faker].name;
        state.gains.set(name, 2);
      }

      for (const player of state.players) {
        player.score += state.gains.get(player.name) || 0;
      }

      state.outcome = {
        caught,
        tie,
        fakerName: state.players[state.faker].name,
        fakerLetter: letterFor(state.faker),
      };
      state.step = 'scores';
    }

    function renderScores() {
      const { caught, tie, fakerName, fakerLetter } = state.outcome;
      const last = state.round >= ROUNDS;

      return [
        roundHead({
          title: caught ? 'Caught' : 'The liar got away',
          sub: caught
            ? `${fakerName} was drawing ${fakerLetter} and got rumbled.`
            : tie
              ? `The vote was split, so ${fakerName} walks.`
              : `${fakerName} was drawing ${fakerLetter}. Nobody picked it.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'hint', text: `The word was "${state.word}".` }),
          el('p', { class: 'hint', text: `${fakerName} was the liar.` }),
        ),
        scoreList(
          [...state.players].sort((a, b) => b.score - a.score),
          state.gains,
        ),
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
              state.usedWords = [];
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

    // ---- render ------------------------------------------------------------

    function render() {
      if (pad) {
        pad.destroy();
        pad = null;
      }
      clear(stage);
      let parts;
      if (state.step === 'setup') parts = renderSetup();
      else if (state.step === 'handoff') parts = renderHandoff();
      else if (state.step === 'draw') parts = renderDraw();
      else if (state.step === 'reveal') parts = renderReveal();
      else if (state.step === 'vote-handoff') parts = renderVoteHandoff();
      else if (state.step === 'vote') parts = renderVote();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('.btn-primary, input');
      if (focusable && !stage.querySelector('textarea')) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      if (pad) pad.destroy();
      clear(root);
    };
  },
};
