/** Three by three, row by row: 0 nothing, 1 whoever is there, 2 whoever is not. */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;
/** Whose three there are in a row, or 0. */
export const won = (c: readonly number[]): number => { for (const [a, b, d] of LINES) if (c[a] && c[a] === c[b] && c[a] === c[d]) return c[a]!; return 0; };
const worth = (c: number[], who: 1 | 2, deep: number): number => {
  const w = won(c);
  if (w) return w === 2 ? 10 - deep : deep - 10;
  if (c.every(Boolean)) return 0;
  let best = who === 2 ? -99 : 99;
  for (let i = 0; i < 9; i++) if (!c[i]) { c[i] = who; const v = worth(c, who === 2 ? 1 : 2, deep + 1); c[i] = 0; best = who === 2 ? Math.max(best, v) : Math.min(best, v); }
  return best;
};
/** Where the one who is not there puts theirs. They have had a great deal of practice. */
export const answer = (cells: readonly number[]): number => {
  const c = [...cells];
  let best = -99, at = c.indexOf(0);
  for (const i of [4, 0, 2, 6, 8, 1, 3, 5, 7]) if (!c[i]) { c[i] = 2; const v = worth(c, 1, 0); c[i] = 0; if (v > best) { best = v; at = i; } }
  return at;
};
