// ذكاء الآلة في الضاما: سهل (عشوائي) / متوسط (عمق 2) / صعب (عمق 6)
import { moves, apply } from "./rules.js";

const clone = s => ({ ...s, board: s.board.slice() });

function score(s, me) {
  let v = 0;
  s.board.forEach((p, i) => {
    if (!p) return;
    const row = i >> 3, king = Math.abs(p) === 2;
    const adv = p > 0 ? 7 - row : row; // تقدّم الحجر نحو التتويج
    v += Math.sign(p) * (king ? 300 : 100 + adv * 5);
  });
  return v * me;
}

function minimax(s, depth, alpha, beta, me) {
  if (s.winner) return s.winner === me ? 10000 + depth : -10000 - depth;
  if (depth === 0) return score(s, me);
  const list = moves(s.board, s.turn, s.chain);
  const maxing = s.turn === me;
  let best = maxing ? -Infinity : Infinity;
  for (const m of list) {
    const c = clone(s);
    apply(c, m.f, m.t);
    const v = minimax(c, depth - 1, alpha, beta, me);
    if (maxing) { best = Math.max(best, v); alpha = Math.max(alpha, best); }
    else { best = Math.min(best, v); beta = Math.min(beta, best); }
    if (beta <= alpha) break;
  }
  return best;
}

export function pickMove(s, level) {
  const list = moves(s.board, s.turn, s.chain);
  if (!list.length) return null;
  list.sort(() => Math.random() - 0.5); // تنويع عند تساوي التقييم
  if (level === "easy") return list[0];
  const depth = level === "medium" ? 2 : 6;
  let best = list[0], bestV = -Infinity;
  for (const m of list) {
    const c = clone(s);
    apply(c, m.f, m.t);
    const v = minimax(c, depth - 1, -Infinity, Infinity, s.turn);
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}
