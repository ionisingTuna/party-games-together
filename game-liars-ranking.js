// Liar's Ranking: the group puts five things in order.
// One player secretly has a different order and wants the group to land on theirs.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, shuffle, pick } from './play.js';

const ROUNDS = 3;

const CATEGORIES = [
  {
    title: 'These cities, north to south',
    items: ['Copenhagen', 'Berlin', 'London', 'Paris', 'Rome'],
  },
  {
    title: 'These films, oldest first',
    items: ['Jaws', 'Alien', 'Blade Runner', 'Jurassic Park', 'Parasite'],
  },
  {
    title: 'These planets, closest to the sun first',
    items: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter'],
  },
  {
    title: 'These animals, heaviest first',
    items: ['Blue whale', 'African elephant', 'Giraffe', 'Polar bear', 'Tiger'],
  },
  {
    title: 'These countries, most people first',
    items: ['India', 'China', 'United States', 'Indonesia', 'Brazil'],
  },
  {
    title: 'These inventions, oldest first',
    items: ['Telephone', 'Light bulb', 'Radio', 'Aeroplane', 'Television'],
  },
];

function differentOrder(items) {
  let attempt = shuffle(items);
  let guard = 0;
  while (attempt.join('|') === items.join('|') && guard < 20) {
    attempt = shuffle(items);
    guard += 1;
  }
  return attempt;
}

export default {
  id: 'liars-ranking',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      category: null,
      truth: [],
      secret: [],
      saboteur: 0,
      peekTurn: 0,
      arrangement: [],
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.category = pick(CATEGORIES, state.used.map((entry) => entry.title));
      state.used.push(state.category);
      state.truth = [...state.category.items];
      state.secret = differentOrder(state.truth);
      state.saboteur = Math.floor(Math.random() * state.players.length);
      state.peekTurn = 0;
      state.arrangement = [...state.truth];
      state.gains = new Map();
      state.step = 'peek-handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: "Liar's Ranking",
        sub: 'The group puts five things in order. One player has a secret different order and will try to steer you there.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.used = [];
          beginRound();
        },
      });
    }

    function orderList(items, { marks = [] } = {}) {
      return el(
        'ol',
        { class: 'order-list' },
        items.map((item, index) =>
          el(
            'li',
            { class: 'order-item' },
            el('span', { class: 'order-index', text: String(index + 1) }),
            el('span', { class: 'order-text', text: item }),
            marks[index] ? el('span', { class: `order-mark ${marks[index]}`, text: marks[index] === 'ok' ? '✓' : '✗' }) : null,
          ),
        ),
      );
    }

    function renderPeekHandoff() {
      const player = state.players[state.peekTurn];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Memorise the order, then pass it on.',
        name: player.name,
        note: 'Nobody else looks at this screen.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'peek';
          render();
        },
      });
    }

    function renderPeek() {
      const player = state.players[state.peekTurn];
      const isSaboteur = state.peekTurn === state.saboteur;
      const shown = isSaboteur ? state.secret : state.truth;
      const last = state.peekTurn + 1 >= state.players.length;

      return [
        roundHead({
          title: `${player.name}, the order`,
          sub: state.category.title,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: `panel${isSaboteur ? ' is-secret' : ''}` },
          orderList(shown),
          el('p', {
            class: 'hint',
            text: isSaboteur
              ? 'This is your order. Get the group to end up here without getting caught.'
              : 'Remember this. The group will build it together.',
          }),
        ),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Start ranking' : 'Got it, pass on',
            onclick: () => {
              state.peekTurn += 1;
              if (state.peekTurn >= state.players.length) {
                state.arrangement = shuffle(state.truth);
                state.step = 'arrange';
              } else {
                state.step = 'peek-handoff';
              }
              render();
            },
          }),
        ),
      ];
    }

    function renderArrange() {
      const list = el('ul', { class: 'arrange-list' });

      function paint() {
        clear(list);
        state.arrangement.forEach((item, index) => {
          list.append(
            el(
              'li',
              { class: 'arrange-row' },
              el('span', { class: 'order-index', text: String(index + 1) }),
              el('span', { class: 'order-text', text: item }),
              el(
                'span',
                { class: 'arrange-buttons' },
                el('button', {
                  class: 'icon-btn',
                  type: 'button',
                  'aria-label': `Move ${item} up`,
                  text: '↑',
                  disabled: index === 0,
                  onclick: () => {
                    const next = [...state.arrangement];
                    [next[index - 1], next[index]] = [next[index], next[index - 1]];
                    state.arrangement = next;
                    paint();
                  },
                }),
                el('button', {
                  class: 'icon-btn',
                  type: 'button',
                  'aria-label': `Move ${item} down`,
                  text: '↓',
                  disabled: index === state.arrangement.length - 1,
                  onclick: () => {
                    const next = [...state.arrangement];
                    [next[index + 1], next[index]] = [next[index], next[index + 1]];
                    state.arrangement = next;
                    paint();
                  },
                }),
              ),
            ),
          );
        });
      }

      paint();

      return [
        roundHead({
          title: 'Rank them together',
          sub: state.category.title,
          round: state.round,
          rounds: ROUNDS,
        }),
        el('p', { class: 'hint', text: 'Talk it out loud, then lock the order.' }),
        list,
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: 'Lock the order',
            onclick: () => {
              score();
              render();
            },
          }),
        ),
      ];
    }

    function score() {
      state.gains = new Map();
      for (const [index, player] of state.players.entries()) {
        const target = index === state.saboteur ? state.secret : state.truth;
        const points = state.arrangement.filter((item, position) => item === target[position]).length;
        state.gains.set(player.name, points);
        player.score += points;
      }
      state.step = 'scores';
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      const saboteur = state.players[state.saboteur];
      const marks = state.arrangement.map((item, index) => (item === state.truth[index] ? 'ok' : 'bad'));

      return [
        roundHead({
          title: 'The truth',
          sub: state.category.title,
          round: state.round,
          rounds: ROUNDS,
        }),
        orderList(state.truth),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'hint', text: 'What you locked in' }),
          orderList(state.arrangement, { marks }),
        ),
        el(
          'div',
          { class: 'panel' },
          el('p', { class: 'hint', text: `The liar was ${saboteur.name}. Their order was:` }),
          orderList(state.secret),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next category',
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
      else if (state.step === 'peek-handoff') parts = renderPeekHandoff();
      else if (state.step === 'peek') parts = renderPeek();
      else if (state.step === 'arrange') parts = renderArrange();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('.btn-primary, input');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      clear(root);
    };
  },
};
