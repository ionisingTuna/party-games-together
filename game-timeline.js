// Timeline: five events, oldest first. Each player builds the order on their own,
// then the years come out.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, shuffle } from './play.js';

const ROUNDS = 3;
const PER_ROUND = 5;

const EVENTS = [
  { name: 'The Great Fire of London', year: 1666 },
  { name: 'The French Revolution begins', year: 1789 },
  { name: 'The first public railway opens', year: 1825 },
  { name: 'The Eiffel Tower opens', year: 1889 },
  { name: 'The first modern Olympics', year: 1896 },
  { name: "The Wright brothers' first flight", year: 1903 },
  { name: 'The Titanic sinks', year: 1912 },
  { name: 'The First World War ends', year: 1918 },
  { name: 'Penicillin is discovered', year: 1928 },
  { name: 'The first football World Cup', year: 1930 },
  { name: 'Mount Everest is first climbed', year: 1953 },
  { name: 'Sputnik is launched', year: 1957 },
  { name: 'The Berlin Wall goes up', year: 1961 },
  { name: 'The first Moon landing', year: 1969 },
  { name: 'The first text message is sent', year: 1992 },
  { name: 'The Channel Tunnel opens', year: 1994 },
  { name: 'The first Harry Potter book is published', year: 1997 },
  { name: 'Euro notes and coins enter circulation', year: 2002 },
  { name: 'YouTube launches', year: 2005 },
  { name: 'The first iPhone goes on sale', year: 2007 },
  { name: 'Same-sex marriage becomes legal in Germany', year: 2017 },
];

function drawSet(used) {
  const pool = shuffle(EVENTS.filter((event) => !used.includes(event.name)));
  const picked = [];
  const years = new Set();
  for (const event of pool) {
    if (years.has(event.year)) continue;
    years.add(event.year);
    picked.push(event);
    if (picked.length === PER_ROUND) break;
  }
  return picked;
}

export default {
  id: 'timeline',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      used: [],
      events: [],
      turn: 0,
      arrangements: [],
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.events = drawSet(state.used);
      state.used.push(...state.events.map((event) => event.name));
      state.turn = 0;
      state.arrangements = state.players.map(() => shuffle(state.events));
      state.gains = new Map();
      state.step = 'handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'Timeline',
        sub: 'Five events, oldest first. Everyone builds the order on their own.',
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
        sub: 'No help from the group on this one.',
        name: player.name,
        note: 'Put the five events in order, oldest first.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'arrange';
          render();
        },
      });
    }

    function renderArrange() {
      const player = state.players[state.turn];
      const list = el('ul', { class: 'arrange-list' });

      function paint() {
        clear(list);
        state.arrangements[state.turn].forEach((event, index) => {
          list.append(
            el(
              'li',
              { class: 'arrange-row' },
              el('span', { class: 'order-index', text: String(index + 1) }),
              el('span', { class: 'order-text', text: event.name }),
              el(
                'span',
                { class: 'arrange-buttons' },
                el('button', {
                  class: 'icon-btn',
                  type: 'button',
                  'aria-label': `Move ${event.name} up`,
                  text: '↑',
                  disabled: index === 0,
                  onclick: () => {
                    const next = [...state.arrangements[state.turn]];
                    [next[index - 1], next[index]] = [next[index], next[index - 1]];
                    state.arrangements[state.turn] = next;
                    paint();
                  },
                }),
                el('button', {
                  class: 'icon-btn',
                  type: 'button',
                  'aria-label': `Move ${event.name} down`,
                  text: '↓',
                  disabled: index === state.arrangements[state.turn].length - 1,
                  onclick: () => {
                    const next = [...state.arrangements[state.turn]];
                    [next[index + 1], next[index]] = [next[index], next[index + 1]];
                    state.arrangements[state.turn] = next;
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
          title: `${player.name}, oldest first`,
          sub: 'Move them until the order looks right.',
          round: state.round,
          rounds: ROUNDS,
        }),
        list,
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: 'Lock it in',
            onclick: () => {
              state.turn += 1;
              if (state.turn >= state.players.length) {
                score();
              } else {
                state.step = 'handoff';
              }
              render();
            },
          }),
        ),
      ];
    }

    function score() {
      const truth = [...state.events].sort((a, b) => a.year - b.year);
      state.truth = truth;
      state.gains = new Map();
      state.arrangements.forEach((arrangement, index) => {
        const points = arrangement.filter((event, position) => event.year === truth[position].year).length;
        state.gains.set(state.players[index].name, points);
        state.players[index].score += points;
      });
      state.step = 'scores';
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      const truth = state.truth;

      return [
        roundHead({
          title: 'The real order',
          sub: 'One point for every event in the right place.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'ol',
          { class: 'order-list' },
          truth.map((event, index) =>
            el(
              'li',
              { class: 'order-item' },
              el('span', { class: 'order-index', text: String(index + 1) }),
              el('span', { class: 'order-text', text: event.name }),
              el('span', { class: 'order-year', text: String(event.year) }),
            ),
          ),
        ),
        el(
          'ul',
          { class: 'score-list' },
          state.arrangements.map((arrangement, index) =>
            el(
              'li',
              { class: 'score-row', dataset: { leader: String((state.gains.get(state.players[index].name) || 0) === PER_ROUND) } },
              el('span', { class: 'score-name', text: state.players[index].name }),
              el('span', {
                class: 'score-points',
                text: `${state.gains.get(state.players[index].name) || 0} of ${PER_ROUND}`,
              }),
            ),
          ),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score)),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next five',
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
