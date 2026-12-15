// قواعد الضاما (يستعملها الخادم والمتصفح). 1/2 أبيض، -1/-2 أسود
export function start() {
  return Array.from({ length: 64 }, (_, i) => {
    const r = i >> 3;
    if ((r + i % 8) % 2 === 0) return 0;
    return r < 3 ? -1 : r > 4 ? 1 : 0;
  });
}
export function moves(b, color, chain = null) {
  const steps = [], caps = [];
  b.forEach((p, f) => {
    if (Math.sign(p) !== color || (chain !== null && f !== chain)) return;
    const king = Math.abs(p) === 2, r = f >> 3, c = f % 8;
    for (const dr of king ? [-1, 1] : [-color]) for (const dc of [-1, 1]) {
      let y = r + dr, x = c + dc, victim = null;
      while (y >= 0 && y < 8 && x >= 0 && x < 8) {
        const t = y * 8 + x;
        if (b[t] === 0) {
          (victim === null ? steps : caps).push({ f, t, c: victim });
          if (!king) break;
        } else {
          if (victim !== null || Math.sign(b[t]) === color) break;
          victim = t;
        }
        y += dr; x += dc;
      }
    }
  });
  return caps.length || chain !== null ? caps : steps; // الأكل إجباري
}
export function apply(s, f, t) {
  const m = moves(s.board, s.turn, s.chain).find(m => m.f === f && m.t === t);
  if (!m || s.winner) return false;
  const b = s.board;
  b[t] = b[f]; b[f] = 0;
  if (m.c !== null) b[m.c] = 0;
  s.last = m; s.chain = null; s.n++;
  const crowned = Math.abs(b[t]) === 1 && (t >> 3) === (s.turn === 1 ? 0 : 7);
  if (crowned) b[t] *= 2;
  if (m.c !== null && !crowned && moves(b, s.turn, t).length) { s.chain = t; return true; }
  s.turn = -s.turn;
  if (!moves(b, s.turn).length) s.winner = -s.turn;
  return true;
}
export const fresh = () => ({ board: start(), turn: 1, chain: null, winner: 0, last: null, n: 0 });
