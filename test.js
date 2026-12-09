/* test.js — اختبارات منطق السلم والثعبان */
require('./game.js');
const G = globalThis.SnakesGame;
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + ' -> ' + JSON.stringify(extra)); }
}
const rc = (n) => G.cellRC(n).row + ',' + G.cellRC(n).col;

ok('1 is bottom-left', rc(1) === '0,0', rc(1));
ok('10 is bottom-right', rc(10) === '0,9', rc(10));
ok('11 sits above 10 (serpentine)', rc(11) === '1,9', rc(11));
ok('20 is row1 left', rc(20) === '1,0', rc(20));
ok('21 is row2 left', rc(21) === '2,0', rc(21));
ok('100 is top-left', rc(100) === '9,0', rc(100));

let s = G.createGame();
ok('start at 0', s.players[0].pos === 0 && s.players[1].pos === 0);
ok('turn is player 0', s.turn === 0);

let r = G.playTurn(s, 3);
ok('roll 3 -> pos 3', r.state.players[0].pos === 3, r.state.players[0].pos);
ok('turn passes after 3', r.state.turn === 1);
ok('roll event carries the value', r.events[0].type === 'roll' && r.events[0].value === 3);
ok('move event 0->3', r.events.some(e => e.type === 'move' && e.from === 0 && e.to === 3));

r = G.playTurn(G.createGame(), 1);
ok('ladder 1->38', r.state.players[0].pos === 38, r.state.players[0].pos);
ok('ladder event', r.events.some(e => e.type === 'ladder' && e.from === 1 && e.to === 38));

s = G.createGame(); s.players[0].pos = 13;
r = G.playTurn(s, 3);
ok('snake 16->6', r.state.players[0].pos === 6, r.state.players[0].pos);
ok('snake event', r.events.some(e => e.type === 'snake' && e.from === 16 && e.to === 6));

s = G.createGame(); s.players[0].pos = 22;
r = G.playTurn(s, 6);
ok('ladder 28->84', r.state.players[0].pos === 84, r.state.players[0].pos);
ok('a six keeps the turn', r.state.turn === 0);
ok('extra event on six', r.events.some(e => e.type === 'extra'));

s = G.createGame(); s.players[0].pos = 98;
r = G.playTurn(s, 4);
ok('overshoot does not move', r.state.players[0].pos === 98, r.state.players[0].pos);
ok('no-move event on overshoot', r.events.some(e => e.type === 'no-move'));
ok('turn passes after overshoot', r.state.turn === 1);

s = G.createGame(); s.players[0].pos = 97;
r = G.playTurn(s, 3);
ok('exactly 100 wins', r.state.winner === 0 && r.state.players[0].pos === 100, r.state.winner);
ok('win event', r.events.some(e => e.type === 'win'));

s = G.createGame(); s.players[0].pos = 74;
r = G.playTurn(s, 6);
ok('ladder 80->100 wins', r.state.winner === 0, r.state.players[0].pos);

r = G.playTurn(r.state, 3);
ok('no play after a win', r.events[0].type === 'invalid');

s = G.createGame();
r = G.playTurn(s, 6);
ok('six keeps turn (1)', r.state.turn === 0);
ok('bonus roll is flagged', r.state.bonus === true);
r = G.playTurn(r.state, 6);
ok('a second six passes the turn', r.state.turn === 1, r.state.turn);
ok('no extra event on the second six', !r.events.some(e => e.type === 'extra'));
ok('bonus flag cleared after the pass', r.state.bonus === false);
ok('second six tells the player the turn passed', r.events.some(e => e.type === 'bonus-used'));
r = G.playTurn(r.state, 5);
ok('five passes the turn', r.state.turn === 0);

// رمية الزيادة اللي فيها 6 ومش قادرة تتحرك = الدور بيفوت
s = G.createGame(); s.players[0].pos = 50;
r = G.playTurn(s, 6);              // 50 -> 56 (ثعبان لـ 53) + رمية زيادة
ok('bonus after a six', r.state.turn === 0 && r.state.bonus === true, r.state.turn);
s2 = G.createGame(); s2.players[0].pos = 97; s2.bonus = true;
r = G.playTurn(s2, 6);
ok('bonus six that cannot move passes the turn', r.state.turn === 1, r.state.turn);

// الدور الجديد بيبدأ من غير رمية زيادة
s = G.createGame();
r = G.playTurn(s, 6);
r = G.playTurn(r.state, 6);        // الدور بقى للتاني
r = G.playTurn(r.state, 6);        // التاني رمى 6
ok('next player gets their own bonus', r.state.turn === 1 && r.state.bonus === true);

// 6 مش قادرة تتحرك (تعدية 100) = الدور بيفوت ومفيش رمية كمان
s = G.createGame(); s.players[0].pos = 97;
r = G.playTurn(s, 6);
ok('a six that cannot move passes the turn', r.state.turn === 1, r.state.turn);
ok('no extra event for an unplayable six', !r.events.some(e => e.type === 'extra'));

s = G.createGame();
const before = JSON.stringify(s);
G.playTurn(s, 6);
ok('input state is not mutated', JSON.stringify(s) === before);

ok('all ladders go up', Object.keys(G.LADDERS).every(k => G.LADDERS[k] > +k));
ok('all snakes go down', Object.keys(G.SNAKES).every(k => G.SNAKES[k] < +k));
ok('no cell is both', Object.keys(G.LADDERS).every(k => !(k in G.SNAKES)));

s = G.createGame();
let steps = 0;
while (s.winner == null && steps < 5000) { s = G.playTurn(s, null).state; steps++; }
ok('random game terminates', s.winner != null, steps);
ok('winner is exactly on 100', s.players[s.winner].pos === 100, s.players[s.winner].pos);

let total = 0, maxLen = 0;
for (let g = 0; g < 200; g++) {
  let st = G.createGame(), n = 0;
  while (st.winner == null && n < 5000) { st = G.playTurn(st, null).state; n++; }
  total += n; if (n > maxLen) maxLen = n;
}
const avg = total / 200;
ok('average game length is sane', avg > 10 && avg < 140, avg.toFixed(1));
ok('no runaway game', maxLen < 1000, maxLen);

console.log((fail ? 'FAILED ' : '') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
