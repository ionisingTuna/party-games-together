// Bad Captions: one strange picture, everyone writes a caption in secret,
// then the group votes for the funniest one.

import { el, append, clear } from './dom.js';
import {
  roundHead,
  setupScreen,
  handoffScreen,
  scoreList,
  shuffle,
  LETTERS,
  tally,
} from './play.js';
import { weirdPicture } from './picture.js';

const ROUNDS = 3;
const MAX_CAPTION = 90;

export default {
  id: 'bad-captions',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      picture: '',
      captions: [],
      order: [],
      votes: [],
      voter: 0,
      turn: 0,
      selection: null,
      gains: new Map(),
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);

    function beginRound() {
      state.picture = weirdPicture(Date.now() + state.round * 977);
      state.captions = [];
      state.order = [];
      state.votes = [];
      state.voter = 0;
      state.turn = 0;
      state.selection = null;
      state.gains = new Map();
      state.step = 'handoff';
      render();
    }

    function captionFor(playerIndex) {
      return state.captions.find((entry) => entry.player === playerIndex);
    }

    function renderSetup() {
      return setupScreen({
        title: 'Bad Captions',
        sub: 'Everyone writes a caption for the same odd picture, then you vote for the best one.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          beginRound();
        },
      });
    }

    function renderHandoff() {
      const player = state.players[state.turn];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Write it in secret, nobody peeks.',
        name: player.name,
        note: 'You get the picture on the next screen.',
        cta: `I am ${player.name}`,
        onReady: () => {
          state.step = 'caption';
          render();
        },
      });
    }

    function renderCaption() {
      const player = state.players[state.turn];
      const input = el('textarea', {
        placeholder: 'Type a caption',
        'aria-label': `Caption from ${player.name}`,
        maxlength: String(MAX_CAPTION),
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
        state.captions.push({ player: state.turn, text, letter: '' });
        state.turn += 1;
        if (state.turn >= state.players.length) {
          state.order = shuffle(state.captions.map((entry) => entry.player));
          state.order.forEach((playerIndex, position) => {
            const entry = captionFor(playerIndex);
            if (entry) entry.letter = LETTERS[position];
          });
          state.step = 'reveal';
        } else {
          state.step = 'handoff';
        }
        render();
      });

      setTimeout(() => input.focus(), 40);

      return [
        roundHead({
          title: `Round ${state.round} of ${ROUNDS}`,
          sub: `${player.name} is writing`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'figure',
          { class: 'picture' },
          el('img', { src: state.picture, alt: 'A strange generated picture to caption' }),
        ),
        el('label', { class: 'field' }, 'Your caption', input),
        el('div', { class: 'btn-row' }, submit),
      ];
    }

    function renderReveal() {
      return [
        roundHead({
          title: 'The captions',
          sub: 'Read them out. Nobody knows who wrote what yet.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'figure',
          { class: 'picture picture-small' },
          el('img', { src: state.picture, alt: '' }),
        ),
        el(
          'ul',
          { class: 'answer-list' },
          state.order.map((playerIndex) => {
            const entry = captionFor(playerIndex);
            return el(
              'li',
              { class: 'answer' },
              el('span', { class: 'answer-who', text: entry.letter }),
              el('span', { class: 'answer-what', text: entry.text }),
            );
          }),
        ),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: 'Vote for the best',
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
        sub: 'Pick the caption you liked most. You cannot vote for your own.',
        name: voter.name,
        note: 'Tap one, then lock it in.',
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

      const list = el('ul', { class: 'vote-list' });

      for (const playerIndex of state.order) {
        const entry = captionFor(playerIndex);
        const own = playerIndex === state.voter;
        const button = el(
          'button',
          {
            class: 'vote-card',
            type: 'button',
            disabled: own,
            onclick: () => {
              state.selection = playerIndex;
              list.querySelectorAll('.vote-card').forEach((node) => {
                node.classList.toggle('is-picked', node === button);
              });
              lock.disabled = false;
            },
          },
          el('span', { class: 'vote-letter', text: entry.letter }),
          el('span', { class: 'vote-text', text: entry.text }),
          own ? el('span', { class: 'vote-own', text: 'yours' }) : null,
        );
        list.append(el('li', {}, button));
      }

      lock.addEventListener('click', () => {
        if (state.selection === null) return;
        state.votes.push({ voter: state.voter, target: state.selection });
        state.voter += 1;
        if (state.voter >= state.players.length) {
          tallyVotes();
        } else {
          state.step = 'vote-handoff';
        }
        render();
      });

      return [
        roundHead({
          title: `${voter.name}, best caption?`,
          sub: 'Tap a card, then lock it in.',
          round: state.round,
          rounds: ROUNDS,
        }),
        list,
        el('div', { class: 'btn-row' }, lock),
      ];
    }

    function tallyVotes() {
      const counts = tally(state.votes, 'target');
      state.gains = new Map();
      for (const [playerIndex, count] of counts.entries()) {
        const name = state.players[playerIndex].name;
        state.gains.set(name, count);
      }
      for (const player of state.players) {
        player.score += state.gains.get(player.name) || 0;
      }
      state.step = 'scores';
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      const counts = tally(state.votes, 'target');
      const winningVotes = Math.max(0, ...counts.values());

      return [
        roundHead({
          title: 'Votes are in',
          sub: 'The authors are revealed below.',
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'ul',
          { class: 'answer-list' },
          state.order.map((playerIndex) => {
            const entry = captionFor(playerIndex);
            const votes = counts.get(playerIndex) || 0;
            return el(
              'li',
              { class: 'answer', dataset: { matched: String(votes > 0 && votes === winningVotes) } },
              el('span', {
                class: 'answer-who',
                text: `${entry.letter} · ${state.players[playerIndex].name}`,
              }),
              el('span', { class: 'answer-what', text: entry.text }),
              el('span', {
                class: 'hint',
                text: votes === 1 ? '1 vote' : `${votes} votes`,
              }),
            );
          }),
        ),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next picture',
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
      else if (state.step === 'caption') parts = renderCaption();
      else if (state.step === 'reveal') parts = renderReveal();
      else if (state.step === 'vote-handoff') parts = renderVoteHandoff();
      else if (state.step === 'vote') parts = renderVote();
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
