// Secret Mission: one player has a secret word and has to get somebody else
// to say it out loud, without saying it themselves.

import { el, append, clear } from './dom.js';
import { roundHead, setupScreen, handoffScreen, scoreList, pick } from './play.js';

const ROUNDS = 3;
const TALK_SECONDS = 90;

const WORDS = [
  'pineapple',
  'dentist',
  'umbrella',
  'sandwich',
  'hamster',
  'vampire',
  'kettle',
  'bicycle',
  'gravy',
  'spreadsheet',
  'moustache',
  'trampoline',
  'croissant',
  'lighthouse',
  'beetroot',
  'sock',
  'chimney',
  'cactus',
  'barrel',
  'penguin',
];

const TOPICS = [
  'your journey here tonight',
  'the worst meal you have ever had',
  'what you would do with a free day',
  'a holiday that went wrong',
  'the strangest thing in your flat',
  'your first job',
  'a film you walked out of',
  'the best thing you have bought this year',
  'a neighbour story',
  'what you would spend a small win on',
];

export default {
  id: 'secret-mission',

  mount(root, ctx) {
    const state = {
      step: 'setup',
      players: [],
      round: 1,
      usedWords: [],
      usedTopics: [],
      agent: 0,
      word: '',
      topic: '',
      seconds: TALK_SECONDS,
      gains: new Map(),
      outcome: null,
    };

    const stage = el('div', { class: 'game' });
    root.append(stage);
    let timer = null;

    function stopTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function beginRound() {
      stopTimer();
      state.word = pick(WORDS, state.usedWords);
      state.usedWords.push(state.word);
      state.topic = pick(TOPICS, state.usedTopics);
      state.usedTopics.push(state.topic);
      state.agent = (state.round - 1) % state.players.length;
      state.seconds = TALK_SECONDS;
      state.gains = new Map();
      state.outcome = null;
      state.step = 'handoff';
      render();
    }

    function renderSetup() {
      return setupScreen({
        title: 'Secret Mission',
        sub: 'One player gets a secret word and has to make somebody else say it out loud. Everyone else just chats.',
        rounds: ROUNDS,
        onStart: (players) => {
          state.players = players.map((name) => ({ name, score: 0 }));
          state.round = 1;
          state.usedWords = [];
          state.usedTopics = [];
          beginRound();
        },
      });
    }

    function renderHandoff() {
      const agent = state.players[state.agent];
      return handoffScreen({
        title: `Round ${state.round} of ${ROUNDS}`,
        sub: 'Somebody here has a secret mission.',
        name: agent.name,
        note: 'Your mission is on the next screen. Do not show anyone.',
        cta: `I am ${agent.name}`,
        onReady: () => {
          state.step = 'mission';
          render();
        },
      });
    }

    function renderMission() {
      const agent = state.players[state.agent];
      const clock = el('span', { class: 'clock', text: formatTime(state.seconds) });
      const start = el('button', {
        class: 'btn btn-primary btn-block',
        type: 'button',
        text: `Start ${TALK_SECONDS} seconds`,
      });
      const stop = el('button', {
        class: 'btn btn-ghost btn-block',
        type: 'button',
        text: 'Stop early',
        hidden: true,
        onclick: () => {
          stopTimer();
          state.step = 'result';
          render();
        },
      });

      start.addEventListener('click', () => {
        start.hidden = true;
        stop.hidden = false;
        stopTimer();
        timer = setInterval(() => {
          state.seconds -= 1;
          clock.textContent = formatTime(Math.max(0, state.seconds));
          if (state.seconds <= 0) {
            stopTimer();
            state.step = 'result';
            render();
          }
        }, 1000);
      });

      return [
        roundHead({
          title: `${agent.name}, your mission`,
          sub: `Everyone talks about: ${state.topic}`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el(
          'div',
          { class: 'panel mission' },
          el('p', { class: 'hint', text: 'Get somebody else to say this word' }),
          el('p', { class: 'mission-word', text: state.word }),
          el('p', { class: 'hint', text: 'You cannot say it yourself. No spelling it out either.' }),
        ),
        el('div', { class: 'clock-wrap' }, clock),
        start,
        stop,
      ];
    }

    function renderResult() {
      const agent = state.players[state.agent];
      const options = [
        ...state.players
          .map((player, index) => ({ player, index }))
          .filter((entry) => entry.index !== state.agent)
          .map(({ player, index }) =>
            el('li', {}, el('button', {
              class: 'btn btn-block',
              type: 'button',
              text: `${player.name} said it`,
              onclick: () => settle('other', index),
            })),
          ),
        el('li', {}, el('button', {
          class: 'btn btn-block',
          type: 'button',
          text: 'Nobody said it',
          onclick: () => settle('nobody', -1),
        })),
        el('li', {}, el('button', {
          class: 'btn btn-ghost btn-block',
          type: 'button',
          text: `${agent.name} said it themselves`,
          onclick: () => settle('agent', state.agent),
        })),
      ];

      return [
        roundHead({
          title: 'Time. What happened?',
          sub: `${agent.name} was trying to get "${state.word}" into the chat.`,
          round: state.round,
          rounds: ROUNDS,
        }),
        el('ul', { class: 'name-vote-list' }, options),
      ];
    }

    function settle(kind, index) {
      state.gains = new Map();
      if (kind === 'other') {
        state.gains.set(state.players[state.agent].name, 2);
        state.gains.set(state.players[index].name, 1);
      } else if (kind === 'agent') {
        for (const [playerIndex, player] of state.players.entries()) {
          if (playerIndex !== state.agent) state.gains.set(player.name, 1);
        }
      }
      for (const player of state.players) {
        player.score += state.gains.get(player.name) || 0;
      }
      state.outcome = { kind, index };
      state.step = 'scores';
      render();
    }

    function renderScores() {
      const last = state.round >= ROUNDS;
      const agent = state.players[state.agent];
      const { kind, index } = state.outcome;
      const summary =
        kind === 'other'
          ? `${state.players[index].name} said "${state.word}". ${agent.name} scores 2, ${state.players[index].name} scores 1.`
          : kind === 'agent'
            ? `${agent.name} said it themselves. Everyone else scores 1.`
            : 'Nobody said it. No points this round.';

      return [
        roundHead({
          title: 'Round done',
          sub: summary,
          round: state.round,
          rounds: ROUNDS,
        }),
        scoreList([...state.players].sort((a, b) => b.score - a.score), state.gains),
        el(
          'div',
          { class: 'btn-row' },
          el('button', {
            class: 'btn btn-primary btn-block',
            type: 'button',
            text: last ? 'Final scores' : 'Next mission',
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
              state.usedTopics = [];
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
      if (state.step !== 'mission') stopTimer();
      clear(stage);
      let parts;
      if (state.step === 'setup') parts = renderSetup();
      else if (state.step === 'handoff') parts = renderHandoff();
      else if (state.step === 'mission') parts = renderMission();
      else if (state.step === 'result') parts = renderResult();
      else if (state.step === 'scores') parts = renderScores();
      else parts = renderFinal();

      append(stage, parts);
      const focusable = stage.querySelector('.btn-primary, input');
      if (focusable) focusable.focus({ preventScroll: true });
    }

    render();

    return () => {
      stopTimer();
      clear(root);
    };
  },
};

function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
