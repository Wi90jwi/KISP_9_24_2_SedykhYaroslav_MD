export type Tile = { id: number; value: number; r: number; c: number; merged: boolean };
export type Merge = { id: number; value: number; r: number; c: number };
export type MoveResult = { moved: boolean; gain: number; merges: Merge[]; deaths: number[] };
export type Snapshot = { score: number; cells: ({ v: number; r: number; c: number } | null)[][] };
export function createCore() {
  let n = 4, uid = 0, score = 0;
  let grid: (Tile | null)[][] = [], tiles: Record<number, Tile> = {};
  const reset = (k: number) => { n = k; grid = Array.from({ length: n }, () => Array(n).fill(null)); tiles = {}; score = 0; };
  const empties = () => { const out: [number, number][] = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!grid[r][c]) out.push([r, c]); return out; };
  const spawn = (): Tile | null => { const e = empties(); if (!e.length) return null; const [r, c] = e[Math.floor(Math.random() * e.length)]; const t: Tile = { id: ++uid, value: Math.random() < 0.9 ? 2 : 4, r, c, merged: false }; grid[r][c] = t; tiles[t.id] = t; return t; };
  const lines = (dir: string) => { const L: [number, number][][] = []; for (let i = 0; i < n; i++) { const line: [number, number][] = []; for (let j = 0; j < n; j++) { let r: number, c: number; if (dir === 'left') { r = i; c = j; } else if (dir === 'right') { r = i; c = n - 1 - j; } else if (dir === 'up') { r = j; c = i; } else { r = n - 1 - j; c = i; } line.push([r, c]); } L.push(line); } return L; };
  const move = (dir: string): MoveResult => {
    for (const id in tiles) tiles[id].merged = false;
    let moved = false, gain = 0; const merges: Merge[] = [], deaths: number[] = [];
    for (const line of lines(dir)) {
      const seq = line.map(([r, c]) => grid[r][c]).filter(Boolean) as Tile[];
      for (const [r, c] of line) grid[r][c] = null;
      let write = 0, last: Tile | null = null;
      for (const t of seq) {
        if (last && last.value === t.value && !last.merged) {
          last.value *= 2; last.merged = true; gain += last.value;
          t.r = last.r; t.c = last.c; deaths.push(t.id);
          merges.push({ id: last.id, value: last.value, r: last.r, c: last.c }); moved = true;
        } else {
          const [nr, nc] = line[write++];
          if (t.r !== nr || t.c !== nc) moved = true;
          t.r = nr; t.c = nc; grid[nr][nc] = t; last = t; t.merged = false;
        }
      }
    }
    score += gain;
    return { moved, gain, merges, deaths };
  };
  const canMove = () => { if (empties().length) return true; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const v = grid[r][c]!.value; if (c + 1 < n && grid[r][c + 1]!.value === v) return true; if (r + 1 < n && grid[r + 1][c]!.value === v) return true; } return false; };
  const hasWin = () => Object.values(tiles).some((t: Tile) => t.value >= 2048);
  const snapshot = (): Snapshot => ({ score, cells: grid.map(row => row.map(t => (t ? { v: t.value, r: t.r, c: t.c } : null))) });
  const restore = (s: Snapshot) => { score = s.score; grid = Array.from({ length: n }, () => Array(n).fill(null)); tiles = {}; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const cell = s.cells[r][c]; if (cell) { const t: Tile = { id: ++uid, value: cell.v, r, c, merged: false }; grid[r][c] = t; tiles[t.id] = t; } } };
  return { reset, spawn, move, canMove, hasWin, snapshot, restore, get n() { return n; }, get tiles() { return tiles; }, get score() { return score; }, set score(v: number) { score = v; } };
}
