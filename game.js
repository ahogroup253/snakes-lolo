/* game.js — منطق لعبة السلم والثعبان (من غير أي DOM) */
(function (global) {
  'use strict';

  const SIZE = 10;
  const FINISH = 100;

  const LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
  const SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };

  // خانة (1..100) → عمود/صف على شبكة 10×10 (صف 0 = تحت)
  function cellRC(n) {
    const i = n - 1;
    const row = Math.floor(i / SIZE);
    const col0 = i % SIZE;
    const col = row % 2 === 0 ? col0 : SIZE - 1 - col0;
    return { row: row, col: col };
  }

  function createGame() {
    return {
      players: [{ pos: 0 }, { pos: 0 }],
      turn: 0,
      dice: null,
      rolled: false,
      winner: null,
      sixes: 0,
      bonus: false,
      lastEvent: null
    };
  }

  function clone(s) {
    return {
      players: s.players.map(function (p) { return { pos: p.pos }; }),
      turn: s.turn, dice: s.dice, rolled: s.rolled, winner: s.winner,
      sixes: s.sixes || 0, bonus: !!s.bonus, lastEvent: s.lastEvent || null
    };
  }

  // النرد: 6 بتطلع شوية أكتر (نفس إحساس اللودو)
  function rollValue(rand) {
    const r = (rand || Math.random)();
    if (r < 0.2) return 6;
    const i = Math.floor(((r - 0.2) / 0.8) * 5);
    return 1 + Math.min(4, Math.max(0, i));
  }

  // دور كامل: رمية + حركة + سلم/ثعبان + كسب. forced = قيمة النرد (اختياري)
  function playTurn(state, forced, rand) {
    if (state.winner != null || state.rolled) return { state: state, events: [{ type: 'invalid' }] };
    const s = clone(state);
    const p = s.turn;
    const d = (forced != null && forced >= 1 && forced <= 6) ? forced : rollValue(rand);
    const events = [{ type: 'roll', player: p, value: d }];
    s.dice = d;
    const from = s.players[p].pos;
    const to = from + d;

    if (to > FINISH) {
      events.push({ type: 'no-move', player: p, value: d });
    } else {
      s.players[p].pos = to;
      events.push({ type: 'move', player: p, from: from, to: to });
      if (LADDERS[to]) {
        s.players[p].pos = LADDERS[to];
        events.push({ type: 'ladder', player: p, from: to, to: LADDERS[to] });
      } else if (SNAKES[to]) {
        s.players[p].pos = SNAKES[to];
        events.push({ type: 'snake', player: p, from: to, to: SNAKES[to] });
      }
      if (s.players[p].pos === FINISH) {
        s.winner = p;
        events.push({ type: 'win', player: p });
      }
    }

    // رمية كمان واحدة بس في الدور: 6 بيدي رمية زيادة، لكن لو الرمية الزيادة
    // طلع فيها 6 كمان مفيش رمية تالتة — الدور بيفوت للي بعده.
    // و6 مش قادرة تتحرك (تعدية 100) = مفيش رمية كمان أصلاً.
    const moved = events.some(function (e) { return e.type === 'move'; });
    const extra = d === 6 && moved && s.winner == null && !s.bonus;
    if (extra) {
      s.bonus = true;
      s.sixes = (s.sixes || 0) + 1;
      events.push({ type: 'extra', player: p });
    } else {
      // لو الرمية الزيادة نفسها 6: مفيش رمية تالتة، وبنقولها للاعب
      if (d === 6 && moved && s.bonus && s.winner == null) {
        events.push({ type: 'bonus-used', player: p });
      }
      s.bonus = false;
      s.sixes = 0;
    }
    s.rolled = false;
    s.dice = null;
    if (!extra && s.winner == null) s.turn = 1 - p;
    s.lastEvent = events[events.length - 1];
    return { state: s, events: events };
  }

  function other(p) { return 1 - p; }

  global.SnakesGame = {
    SIZE: SIZE, FINISH: FINISH, LADDERS: LADDERS, SNAKES: SNAKES,
    cellRC: cellRC, createGame: createGame, clone: clone,
    rollValue: rollValue, playTurn: playTurn, other: other
  };
})(typeof window !== 'undefined' ? window : globalThis);
