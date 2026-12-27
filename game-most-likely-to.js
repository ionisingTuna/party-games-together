// Most Likely To: everyone secretly votes for the friend who fits the prompt.
// Every vote you receive is a point.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, pick, tally } from './play.js';

const ROUNDS = 5;
const PROMPTS = [
  'Most likely to cry at a wedding',
  'Most likely to become famous by accident',
  'Most likely to get us kicked out of a bar',
  'Most likely to reply all by mistake',
  'Most likely to survive a zombie film',
  'Most likely to move to another country on a whim',
  'Most likely to be late to their own party',
  'Most likely to own a horse one day',
  'Most likely to fall asleep in a cinema',
  'Most likely to start a business selling something odd',
  'Most likely to know a random stranger everywhere',
  'Most likely to win a pub quiz on their own',
  'Most likely to lose their keys tonight',
  'Most likely to write a book',
  'Most likely to argue with a bouncer',
  'Most likely to be a millionaire in ten years',
];

export default {
  id: 'most-likely-to',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      prompt: '',
      used: [],
      votes: [],
      voter: 0,
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.prompt = pick(PROMPTS, state.used);
      state.used.push(state.prompt);
      state.votes = [];
      state.voter = 0;
      state.gains = new Map();
      state.step = 'handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'Most Likely To',
        sub: 'A prompt, then everyone votes in secret for the friend it fits. Every vote you get is a point.',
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
      const voter = state.players[state.voter];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Vote in secret, nobody sees it.',
        name: voter.name,
        note: 'Pick the friend who fits the prompt.',
        cta: `I am ${voter.name}`,
        onReady: () => {
          state.step = 'vote';
          render();
        },
      });
    }

    function renderVote() {
      const voter = state.players[state.voter];
      return [
        roundHead({
          title: `${voter.name}, who is it?`,
          sub: state.prompt,
          round: state.round,
          rounds: ROUNDS,
        }),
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
                disabled: index === state.voter,
                onclick: () => castVote(index),
              }),
            ),
          ),
        ),
        el('p', { class: 'hint', text: 'You cannot vote for yourself.' }),
      ];
    }

    function castVote(target) {
      state.votes.push({ voter: state.voter, target });
      state.voter += 1;
      if (state.voter >= state.players.length) {
        const counts = tally(state.votes, 'target');
        state.gains = new Map();
        for (const [index, count] of counts.entries()) {
          state.gains.set(state.players[index].name, count);
        }
        for (const player of state.players) {
          player.score += state.gains.get(player.name) || 0;
        }
        state.step = 'result';
      } else {
        state.step = 'handoff';
      }
      render();
    }

    function renderResult() {
      const counts = tally(state.votes, 'target');
      const top = Math.max(0, ...counts.values());
      const last = state.round >= ROUNDS;
      const leaders = state.players
        .map((player, index) => ({ player, votes: counts.get(index) || 0 }))
        .filter((entry) => entry.votes === top && top > 0)
        .map((entry) => entry.player.name);

      return [
        roundHead({
          title: leaders.length ? `Most likely: ${leaders.join(' and ')}` : 'No votes',
          sub: `${state.prompt}.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'ul',
          { class: 'score-list' },
          state.players
            .map((player, index) => ({ player, votes: counts.get(index) || 0 }))
            .sort((a, b) => b.votes - a.votes)
            .map(({ player, votes }) =>
              el(
                'li',
                { class: 'score-row', dataset: { leader: String(votes === top && top > 0) } },
                el('span', { class: 'score-name', text: player.name }),
                el('span', {
                  class: 'score-points',
                  text: votes === 1 ? '1 vote' : `${votes} votes`,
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
            text: last ? 'Final scores' : 'Next prompt',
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
      else if (state.step === 'vote') parts = renderVote();
      else if (state.step === 'result') parts = renderResult();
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
