import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

let useAudioPlayer: any = () => null;
try { useAudioPlayer = require('expo-audio').useAudioPlayer; } catch {}

const THEMES = [
  { name: 'Ember', BG: '#141019', SURFACE: '#241a2b', BOARD: '#2b2033', CELL: '#362941', LINE: '#433152', INK: '#f7efe4', MUTED: '#b9a8c4', A1: '#ffd33d', A2: '#f2764b', A3: '#d6246e', A4: '#8b3dff', A5: '#39c6ff', A6: '#39d353', RED: '#e8474b' },
  { name: 'Neon', BG: '#0b1020', SURFACE: '#141b33', BOARD: '#182242', CELL: '#22305c', LINE: '#33427a', INK: '#eaf2ff', MUTED: '#93a3c8', A1: '#39c6ff', A2: '#d6246e', A3: '#8b3dff', A4: '#39d353', A5: '#ffd33d', A6: '#f2764b', RED: '#ff5470' },
  { name: 'Forest', BG: '#0e1512', SURFACE: '#17251f', BOARD: '#1d3129', CELL: '#284237', LINE: '#3a5c4c', INK: '#eef7ef', MUTED: '#9dbba6', A1: '#39d353', A2: '#ffb347', A3: '#00b3a4', A4: '#ffd33d', A5: '#39c6ff', A6: '#f2764b', RED: '#e8474b' },
];
const TILEMAPS: Record<number, string>[] = [
  { 2: '#f4e8d8', 4: '#f2d3a7', 8: '#f5a35c', 16: '#f2764b', 32: '#e8474b', 64: '#d6246e', 128: '#8b3dff', 256: '#4f6dff', 512: '#00b3a4', 1024: '#39d353', 2048: '#ffd33d' },
  { 2: '#dfe9ff', 4: '#bcd4ff', 8: '#7fb2ff', 16: '#4f8dff', 32: '#d6246e', 64: '#8b3dff', 128: '#39c6ff', 256: '#00b3a4', 512: '#39d353', 1024: '#ffd33d', 2048: '#ff9de2' },
  { 2: '#e8f3e4', 4: '#cfe6c3', 8: '#a8d59a', 16: '#6fbf73', 32: '#39d353', 64: '#00b3a4', 128: '#ffb347', 256: '#f2764b', 512: '#ffd33d', 1024: '#39c6ff', 2048: '#e8f3e4' },
];
const GAP = 6;
const boardSize = (n: number, cell: number) => n * cell + (n + 1) * GAP;
const posOf = (i: number, cell: number) => GAP + i * (cell + GAP);
const tileInk = (v: number) => (v <= 4 ? '#3a3020' : v === 8 ? '#2a2008' : v >= 512 && v <= 1024 ? '#062b10' : '#fff');

type Tile = { id: number; value: number; r: number; c: number; merged: boolean };
type Snapshot = { n: number; score: number; cells: ({ v: number; r: number; c: number } | null)[][] };

function createCore() {
  let n = 4, uid = 0, score = 0;
  let grid: (Tile | null)[][] = [], tiles: Record<number, Tile> = {};
  const reset = (k: number) => { n = k; grid = Array.from({ length: n }, () => Array(n).fill(null)); tiles = {}; score = 0; };
  const empties = () => { const out: [number, number][] = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!grid[r][c]) out.push([r, c]); return out; };
  const spawn = () => { const e = empties(); if (!e.length) return null; const [r, c] = e[Math.floor(Math.random() * e.length)]; const t: Tile = { id: ++uid, value: Math.random() < 0.9 ? 2 : 4, r, c, merged: false }; grid[r][c] = t; tiles[t.id] = t; return t; };
  const lines = (dir: string) => { const L: [number, number][][] = []; for (let i = 0; i < n; i++) { const line: [number, number][] = []; for (let j = 0; j < n; j++) { let r: number, c: number; if (dir === 'left') { r = i; c = j; } else if (dir === 'right') { r = i; c = n - 1 - j; } else if (dir === 'up') { r = j; c = i; } else { r = n - 1 - j; c = i; } line.push([r, c]); } L.push(line); } return L; };
  const move = (dir: string) => {
    for (const id in tiles) tiles[id].merged = false;
    let moved = false, gain = 0; const merges: { id: number; value: number; r: number; c: number }[] = [], deaths: number[] = [];
    for (const line of lines(dir)) {
      const seq = line.map(([r, c]) => grid[r][c]).filter(Boolean) as Tile[];
      for (const [r, c] of line) grid[r][c] = null;
      let w = 0, last: Tile | null = null;
      for (const t of seq) {
        if (last && last.value === t.value && !last.merged) {
          last.value *= 2; last.merged = true; gain += last.value;
          t.r = last.r; t.c = last.c; deaths.push(t.id);
          merges.push({ id: last.id, value: last.value, r: last.r, c: last.c }); moved = true;
        } else {
          const [nr, nc] = line[w++];
          if (t.r !== nr || t.c !== nc) moved = true;
          t.r = nr; t.c = nc; grid[nr][nc] = t; last = t; t.merged = false;
        }
      }
    }
    score += gain;
    return { moved, gain, merges, deaths };
  };
  const canMove = () => { if (empties().length) return true; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const v = grid[r][c]!.value; if (c + 1 < n && grid[r][c + 1]!.value === v) return true; if (r + 1 < n && grid[r + 1][c]!.value === v) return true; } return false; };
  const hasWin = () => Object.values(tiles).some(t => t.value >= 2048);
  const snapshot = (): Snapshot => ({ n, score, cells: grid.map(row => row.map(t => (t ? { v: t.value, r: t.r, c: t.c } : null))) });
  const restore = (s: Snapshot) => { reset(s.n); score = s.score; for (let r = 0; r < s.n; r++) for (let c = 0; c < s.n; c++) { const cell = s.cells[r][c]; if (cell) { const t: Tile = { id: ++uid, value: cell.v, r, c, merged: false }; grid[r][c] = t; tiles[t.id] = t; } } };
  return { reset, spawn, move, canMove, hasWin, snapshot, restore, get n() { return n; }, get tiles() { return tiles; }, get score() { return score; }, set score(v: number) { score = v; } };
}

const store = {
  get(k: string): string | null { try { if (Platform.OS === 'web') return localStorage.getItem(k); } catch {} return (store as any)['_' + k] ?? null; },
  set(k: string, v: string) { try { if (Platform.OS === 'web') localStorage.setItem(k, v); } catch {} (store as any)['_' + k] = v; },
};

function useAudioEngine() {
  let sfxSrc: any = null; try { sfxSrc = require('./assets/sounds/merge.wav'); } catch {}
  let menuSrc: any = null; try { menuSrc = require('./assets/sounds/menu.wav'); } catch {}
  let gameSrc: any = null; try { gameSrc = require('./assets/sounds/game.wav'); } catch {}
  const sfx = useAudioPlayer(Platform.OS === 'web' ? null : sfxSrc);
  const menuMusic = useAudioPlayer(Platform.OS === 'web' ? null : menuSrc);
  const gameMusic = useAudioPlayer(Platform.OS === 'web' ? null : gameSrc);
  const [muted, setMuted] = useState(() => store.get('mute2048') === '1');
  const [musicOn, setMusicOn] = useState(() => store.get('music2048') !== '0');
  const mutedRef = useRef(muted); const musicRef = useRef(musicOn);
  const trackRef = useRef<'menu' | 'game'>('menu');
  const ctx = useRef<any>(null); const master = useRef<any>(null); const musicGain = useRef<any>(null);
  const timer = useRef<any>(null); const chordStep = useRef(0);
  const CHORDS: number[][] = [[110, 174.61, 220], [174.61, 220, 261.63], [130.81, 196, 261.63], [98, 146.83, 196]];
  const hold = () => (trackRef.current === 'menu' ? 6 : 4);
  const gains = () => {
    if (master.current) master.current.gain.value = mutedRef.current ? 0 : 0.6;
    if (musicGain.current) musicGain.current.gain.value = (musicRef.current && !mutedRef.current) ? 0.5 : 0;
    try { if (sfx) sfx.volume = mutedRef.current ? 0 : 1; } catch {}
    try { if (menuMusic) menuMusic.volume = (mutedRef.current || !musicRef.current || trackRef.current !== 'menu') ? 0 : 0.35; } catch {}
    try { if (gameMusic) gameMusic.volume = (mutedRef.current || !musicRef.current || trackRef.current !== 'game') ? 0 : 0.35; } catch {}
  };
  const playWeb = () => {
    const c = ctx.current; if (!c || !musicGain.current) return;
    const t = c.currentTime, dur = hold();
    const ch = CHORDS[chordStep.current % 4]; chordStep.current++;
    ch.forEach(f => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 1.2);
      g.gain.linearRampToValueAtTime(0.09, t + dur - 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musicGain.current); o.start(t); o.stop(t + dur + 0.1);
    });
  };
  const startTimer = () => { if (timer.current) clearInterval(timer.current); timer.current = setInterval(playWeb, hold() * 1000); };
  const unlock = () => {
    if (Platform.OS === 'web') {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      if (!ctx.current) {
        ctx.current = new Ctx();
        master.current = ctx.current.createGain(); master.current.connect(ctx.current.destination);
        musicGain.current = ctx.current.createGain(); musicGain.current.connect(master.current);
        gains(); playWeb(); startTimer();
      }
      if (ctx.current.state === 'suspended') ctx.current.resume();
      return;
    }
    const p = trackRef.current === 'menu' ? menuMusic : gameMusic;
    const o = trackRef.current === 'menu' ? gameMusic : menuMusic;
    try { if (o) o.pause(); } catch {}
    try { if (p) { p.loop = true; if (musicRef.current && !mutedRef.current) p.play(); } } catch {}
  };
  const setTrack = (t: 'menu' | 'game') => {
    if (trackRef.current === t) return;
    trackRef.current = t;
    if (Platform.OS === 'web') { if (ctx.current && musicGain.current) { playWeb(); startTimer(); } return; }
    const p = t === 'menu' ? menuMusic : gameMusic;
    const o = t === 'menu' ? gameMusic : menuMusic;
    try { if (o) o.pause(); } catch {}
    try { if (p) { p.loop = true; if (musicRef.current && !mutedRef.current) p.play(); } } catch {}
    gains();
  };
  useEffect(() => { gains(); return () => { if (timer.current) clearInterval(timer.current); }; }, []);
  const play = (name: string) => {
    if (mutedRef.current) return;
    if (Platform.OS === 'web') {
      unlock(); const c = ctx.current; if (!c || !master.current) return;
      const freqs: Record<string, number[]> = { click: [660], slide: [180], spawn: [520], merge: [300, 420], win: [523, 659, 784, 1046], lose: [160, 110], undo: [420, 300] };
      (freqs[name] || [300]).forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        const t = c.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g); g.connect(master.current); o.start(t); o.stop(t + 0.3);
      });
      return;
    }
    try { if (sfx) { const rates: Record<string, number> = { click: 1.5, slide: 0.6, spawn: 1.6, merge: 1, win: 1.4, lose: 0.45, undo: 0.9 }; sfx.playbackRate = rates[name] ?? 1; sfx.seekTo(0); sfx.play(); } } catch {}
  };
  const toggleMute = () => { const m = !mutedRef.current; mutedRef.current = m; setMuted(m); store.set('mute2048', m ? '1' : '0'); gains(); if (!m) { unlock(); play('click'); } };
  const toggleMusic = () => { const m = !musicRef.current; musicRef.current = m; setMusicOn(m); store.set('music2048', m ? '1' : '0'); unlock(); gains(); };
  return { muted, musicOn, toggleMute, toggleMusic, play, unlock, setTrack };
}

const CUBES = [
  { x: '5%', y: '7%', s: 46, k: 1, r: -10, d: 9 }, { x: '78%', y: '4%', s: 34, k: 3, r: 12, d: 11 },
  { x: '86%', y: '52%', s: 52, k: 4, r: -6, d: 13 }, { x: '8%', y: '62%', s: 38, k: 3, r: 8, d: 10 },
  { x: '62%', y: '30%', s: 26, k: 2, r: -14, d: 8 }, { x: '30%', y: '84%', s: 30, k: 5, r: 10, d: 12 },
  { x: '70%', y: '86%', s: 40, k: 2, r: -8, d: 9 }, { x: '16%', y: '34%', s: 24, k: 4, r: 14, d: 11 },
  { x: '48%', y: '12%', s: 22, k: 3, r: -12, d: 10 },
];
function Cube({ cfg, color }: { cfg: typeof CUBES[number]; color: string }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(p, { toValue: 1, duration: cfg.d * 1000, useNativeDriver: true }),
      Animated.timing(p, { toValue: 0, duration: cfg.d * 1000, useNativeDriver: true }),
    ]));
    loop.start(); return () => loop.stop();
  }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: cfg.x as any, top: cfg.y as any, width: cfg.s, height: cfg.s, borderRadius: 10, backgroundColor: color, opacity: 0.16, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }, { rotate: p.interpolate({ inputRange: [0, 1], outputRange: [cfg.r + 'deg', cfg.r + 10 + 'deg'] }) }] }} />;
}
type Anim = { xy: Animated.ValueXY; sc: Animated.Value };
type Spark = { id: number; x: number; y: number; dx: number; dy: number; color: string };
function SparkView({ sp, onDone }: { sp: Spark; onDone: (id: number) => void }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: 550, useNativeDriver: true }).start(() => onDone(sp.id)); }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: sp.x, top: sp.y, width: 6, height: 6, borderRadius: 3, backgroundColor: sp.color, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dx] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dy] }) }] }} />;
}
const PREVIEW: [number, number, number][] = [[0, 0, 2], [0, 1, 4], [0, 2, 16], [1, 0, 16], [1, 1, 2], [1, 2, 128], [2, 0, 2], [2, 1, 512], [2, 2, 4], [3, 0, 4], [3, 1, 64], [3, 2, 32]];

export default function App() {
  const core = useRef(createCore()).current;
  const au = useAudioEngine();
  const [themeIdx, setThemeIdx] = useState(() => +(store.get('theme2048') || 0));
  const T = THEMES[themeIdx] || THEMES[0];
  const TM = TILEMAPS[themeIdx] || TILEMAPS[0];
  const [screen, setScreen] = useState<'menu' | 'game'>('menu');
  useEffect(() => { au.setTrack(screen); }, [screen]);
  const [n, setN] = useState(4);
  const [ms, setMs] = useState(140);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => +(store.get('best2048') || 0));
  const [bestCombo, setBestCombo] = useState(() => +(store.get('combo2048') || 0));
  const [combo, setCombo] = useState(1);
  const [pop, setPop] = useState<{ id: number; v: number } | null>(null);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState<null | 'pause' | 'settings' | 'win' | 'lose'>(null);
  const [keepGoing, setKeepGoing] = useState(false);
  const [hasSession, setHasSession] = useState(() => !!store.get('session2048'));
  const anims = useRef<Map<number, Anim>>(new Map());
  const undoStack = useRef<Snapshot[]>([]);
  const busy = useRef(false);
  const sparkId = useRef(0);
  const winW = Dimensions.get('window').width;
  const cell = Math.floor((Math.min(winW - 32, 460) - (n + 1) * GAP) / n);
  const BS = boardSize(n, cell);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 1600); };
  const s = useMemo(() => StyleSheet.create({
    scroll: { flex: 1, backgroundColor: T.BG },
    page: { alignItems: 'center', paddingTop: 28, paddingBottom: 40, paddingHorizontal: 16 },
    col: { alignItems: 'center', gap: 14 },
    logo: { color: T.A1, fontSize: 56, fontWeight: '800', textShadowColor: T.A2, textShadowRadius: 18, textShadowOffset: { width: 0, height: 4 } },
    logoSmall: { color: T.A1, fontSize: 26, fontWeight: '800', textShadowColor: T.A2, textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
    tag: { color: T.MUTED, fontSize: 13, textAlign: 'center', maxWidth: 340 },
    recRow: { flexDirection: 'row', gap: 12 },
    hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
    box: { backgroundColor: T.SURFACE, borderColor: T.LINE, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center', minWidth: 84 },
    lbl: { color: T.MUTED, fontSize: 9, letterSpacing: 1.5 },
    val: { color: T.A1, fontSize: 20, fontWeight: '700' },
    pop: { position: 'absolute', top: -14, color: T.A6, fontWeight: '800', fontSize: 14 },
    iconBtn: { backgroundColor: T.SURFACE, borderColor: T.LINE, borderWidth: 1, borderRadius: 12, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
    iconTxt: { fontSize: 16, color: T.INK },
    comboRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    comboLbl: { color: T.A2, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
    comboTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: T.CELL, overflow: 'hidden' },
    comboFill: { height: 6, borderRadius: 3, backgroundColor: T.A2 },
    board: { backgroundColor: T.BOARD, borderRadius: 16, borderWidth: 1, borderColor: T.LINE, position: 'relative', overflow: 'hidden' },
    cell: { position: 'absolute', backgroundColor: T.CELL, borderRadius: 10 },
    tile: { position: 'absolute', left: 0, top: 0 },
    tileInWrap: { flex: 1 },
    tileIn: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    tileTxt: { fontWeight: '800' },
    bottomRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
    btn: { backgroundColor: T.A1, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
    btnTxt: { color: '#2a1608', fontWeight: '800', fontSize: 14 },
    btnBig: { backgroundColor: T.A1, borderRadius: 14, paddingHorizontal: 60, paddingVertical: 16, shadowColor: T.A1, shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
    btnBigTxt: { color: '#2a1608', fontWeight: '800', fontSize: 18 },
    btnWide: { backgroundColor: T.SURFACE, borderColor: T.LINE, borderWidth: 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center', width: 300 },
    btnWideTxt: { color: T.INK, fontWeight: '600', fontSize: 14 },
    btnGhost: { borderColor: T.LINE, borderWidth: 1, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11, backgroundColor: T.SURFACE },
    btnGhostTxt: { color: T.INK, fontWeight: '600', fontSize: 14 },
    disabled: { opacity: 0.4 },
    chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
    chip: { borderColor: T.LINE, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: T.SURFACE },
    chipOn: { borderColor: T.A1, backgroundColor: T.CELL },
    chipTxt: { color: T.MUTED, fontSize: 12 },
    chipTxtOn: { color: T.A1, fontWeight: '700' },
    rowLbl: { color: T.MUTED, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase' },
    hint: { color: T.MUTED, fontSize: 12, textAlign: 'center', maxWidth: 420 },
    toast: { position: 'absolute', top: 12, backgroundColor: T.SURFACE, borderColor: T.A1, borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
    toastTxt: { color: T.A1, fontWeight: '700', fontSize: 13 },
    scrim: { flex: 1, backgroundColor: 'rgba(6,4,10,0.78)', alignItems: 'center', justifyContent: 'center' },
    card: { backgroundColor: T.SURFACE, borderColor: T.LINE, borderWidth: 1, borderRadius: 22, padding: 28, alignItems: 'center', gap: 10, maxWidth: 340, width: '88%' },
    cardTitle: { fontSize: 34, fontWeight: '800', color: T.INK, marginBottom: 4 },
    cardText: { color: T.MUTED, fontSize: 14, textAlign: 'center', marginBottom: 6 },
  }), [themeIdx]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const st = document.createElement('style');
    st.textContent = '::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:' + T.BG + '}::-webkit-scrollbar-thumb{background:linear-gradient(' + T.A2 + ',' + T.A3 + ');border-radius:8px;border:2px solid ' + T.BG + '}';
    document.head.appendChild(st);
    return () => { document.head.removeChild(st); };
  }, [themeIdx]);

  const anim = (t: Tile): Anim => {
    let a = anims.current.get(t.id);
    if (!a) { a = { xy: new Animated.ValueXY({ x: posOf(t.c, cell), y: posOf(t.r, cell) }), sc: new Animated.Value(1) }; anims.current.set(t.id, a); }
    return a;
  };
  const sync = () => { for (const t of Object.values(core.tiles)) { const a = anim(t); Animated.timing(a.xy, { toValue: { x: posOf(t.c, cell), y: posOf(t.r, cell) }, duration: ms, useNativeDriver: true }).start(); } };
  const burst = (r: number, c: number, v: number) => {
    const cx = posOf(c, cell) + cell / 2, cy = posOf(r, cell) + cell / 2;
    const add: Spark[] = Array.from({ length: v >= 128 ? 16 : 9 }, () => { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60; return { id: ++sparkId.current, x: cx, y: cy, dx: Math.cos(a) * d, dy: Math.sin(a) * d, color: TM[v] || T.A5 }; });
    setSparks(sp => [...sp.slice(-60), ...add]);
  };
  const persist = () => { store.set('session2048', JSON.stringify(core.snapshot())); setHasSession(true); };
  const newGame = (size = n) => {
    core.reset(size); anims.current.clear(); undoStack.current = [];
    setN(size); core.spawn(); core.spawn(); setTiles(Object.values(core.tiles));
    setScore(0); setCombo(1); setKeepGoing(false); setSparks([]); setModal(null); busy.current = false;
    store.set('session2048', ''); setHasSession(false);
    say('Новая игра · ' + size + '×' + size);
  };
  const start = () => { au.unlock(); au.play('click'); newGame(n); setScreen('game'); };
  const continueGame = () => {
    const raw = store.get('session2048'); if (!raw) return;
    try {
      const sn: Snapshot = JSON.parse(raw);
      core.restore(sn); anims.current.clear(); undoStack.current = [];
      setN(sn.n); setTiles(Object.values(core.tiles)); setScore(sn.score); setCombo(1); setKeepGoing(false); setModal(null); setScreen('game');
      au.unlock(); au.play('click'); say('Партия продолжена');
    } catch { say('Сохранение повреждено'); }
  };
  const undo = () => {
    if (!undoStack.current.length || busy.current) return;
    const sn = undoStack.current.pop()!;
    core.restore(sn); anims.current.clear(); setTiles(Object.values(core.tiles)); setScore(core.score); setCombo(1); setModal(null);
    au.play('undo'); say('Ход отменён');
  };
  const finish = () => {
    setScore(core.score);
    if (core.score > best) { setBest(core.score); store.set('best2048', String(core.score)); }
    persist();
    if (!keepGoing && core.hasWin() && modal !== 'win') { setModal('win'); au.play('win'); }
    else if (!core.canMove()) { setModal('lose'); au.play('lose'); }
    busy.current = false;
  };
  const move = (dir: string) => {
    if (busy.current || modal || screen !== 'game') return;
    const snap = core.snapshot();
    const r = core.move(dir); if (!r.moved) return;
    undoStack.current.push(snap); if (undoStack.current.length > 20) undoStack.current.shift();
    busy.current = true; sync(); au.play('slide');
    const cb = Math.max(1, r.merges.length);
    setCombo(cb);
    if (cb > bestCombo) { setBestCombo(cb); store.set('combo2048', String(cb)); }
    if (r.gain) { const id = Date.now(); setPop({ id, v: r.gain }); setTimeout(() => setPop(p => (p && p.id === id ? null : p)), 800); }
    setTimeout(() => {
      r.deaths.forEach(id => { anims.current.delete(id); delete core.tiles[id]; });
      r.merges.forEach(m => {
        const a = anims.current.get(m.id);
        if (a) { a.sc.setValue(1); Animated.sequence([Animated.timing(a.sc, { toValue: 1.2, duration: 90, useNativeDriver: true }), Animated.timing(a.sc, { toValue: 1, duration: 110, useNativeDriver: true })]).start(); }
        burst(m.r, m.c, m.value); au.play('merge');
      });
      const sp = core.spawn();
      if (sp) { const a = anim(sp); a.sc.setValue(0); Animated.spring(a.sc, { toValue: 1, friction: 5, useNativeDriver: true }).start(); au.play('spawn'); }
      setTiles(Object.values(core.tiles)); finish();
    }, ms + 10);
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderRelease: (_, g) => { const dx = g.dx, dy = g.dy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); },
  })).current;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const K: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const h = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (screen === 'menu') { if (k === 'Enter') start(); else if (k === 'm') au.toggleMute(); return; }
      if (K[k]) { e.preventDefault(); move(K[k]); }
      else if (k === 'r') newGame();
      else if (k === 'u') undo();
      else if (k === 'm') au.toggleMute();
      else if (k === 'Escape') setModal(m => (m === 'pause' ? null : m ? m : 'pause'));
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  const chip = (on: boolean) => [s.chip, on && s.chipOn];
  const cubeColor = (k: number) => [T.A1, T.A2, T.A3, T.A4, T.A5, T.A6][k] || T.A2;
  const board = (
    <Animated.View style={[s.board, { width: BS, height: BS }]} {...(screen === 'game' ? pan.panHandlers : {})}>
      {Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return <View key={'c' + i} style={[s.cell, { left: posOf(c, cell), top: posOf(r, cell), width: cell, height: cell }]} />; })}
      {(screen === 'menu' ? PREVIEW.map(([r, c, v], i) => ({ id: -1 - i, value: v, r, c, merged: false })) : tiles).map(t => {
        const x = posOf(t.c, cell), y = posOf(t.r, cell);
        const inner = (
          <View style={[s.tileIn, { backgroundColor: TM[t.value] || T.A5, shadowColor: TM[t.value] || T.A5, shadowOpacity: t.value >= 128 ? 0.8 : 0.35, shadowRadius: t.value >= 128 ? 14 : 6, shadowOffset: { width: 0, height: 0 } }]}>
            <Text style={[s.tileTxt, { color: tileInk(t.value), fontSize: String(t.value).length >= 4 ? cell * 0.26 : String(t.value).length === 3 ? cell * 0.34 : cell * 0.42 }]}>{t.value}</Text>
          </View>
        );
        if (screen === 'menu') return <View key={t.id} style={[s.tile, { left: x, top: y, width: cell, height: cell }]}>{inner}</View>;
        const a = anim(t);
        return <Animated.View key={t.id} style={[s.tile, { width: cell, height: cell, transform: [{ translateX: a.xy.x }, { translateY: a.xy.y }] }]}><Animated.View style={[s.tileInWrap, { transform: [{ scale: a.sc }] }]}>{inner}</Animated.View></Animated.View>;
      })}
      {sparks.map(sp => <SparkView key={sp.id} sp={sp} onDone={id => setSparks(sp => sp.filter(x => x.id !== id))} />)}
    </Animated.View>
  );

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.page}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>{CUBES.slice(0, screen === 'menu' ? 9 : 5).map((c, i) => <Cube key={i} cfg={c} color={cubeColor(c.k)} />)}</View>
      {screen === 'menu' ? (
        <View style={s.col}>
          <Text style={s.logo}>2048</Text>
          <Text style={s.tag}>Ember Edition · тяни плитки мышью или пальцем, собирай комбо</Text>
          <View style={{ opacity: 0.95 }}>{board}</View>
          <View style={s.recRow}>
            <View style={s.box}><Text style={s.lbl}>РЕКОРД</Text><Text style={s.val}>{best}</Text></View>
            <View style={s.box}><Text style={s.lbl}>ЛУЧШЕЕ КОМБО</Text><Text style={[s.val, { color: T.A2 }]}>×{bestCombo}</Text></View>
          </View>
          <Pressable style={s.btnBig} onPress={start}><Text style={s.btnBigTxt}>Играть</Text></Pressable>
          <Pressable style={[s.btnWide, !hasSession && s.disabled]} onPress={continueGame}><Text style={s.btnWideTxt}>Продолжить партию</Text></Pressable>
          <Pressable style={s.btnWide} onPress={() => { au.unlock(); au.play('click'); setModal('settings'); }}><Text style={s.btnWideTxt}>Настройки</Text></Pressable>
          <Pressable style={s.btnWide} onPress={au.toggleMute}><Text style={s.btnWideTxt}>{au.muted ? '🔇 Звук выключен' : '🔊 Звук включён'}</Text></Pressable>
          <Text style={s.hint}>В игре: тяни поле в любую сторону · R — заново · U — отмена · Esc — пауза · M — звук</Text>
        </View>
      ) : (
        <View style={s.col}>
          <View style={[s.hud, { width: BS }]}>
            <Text style={s.logoSmall}>2048</Text>
            <View style={s.box}><Text style={s.lbl}>СЧЁТ</Text><Text style={s.val}>{score}</Text>{pop && <Text style={s.pop}>+{pop.v}</Text>}</View>
            <View style={s.box}><Text style={s.lbl}>РЕКОРД</Text><Text style={[s.val, { color: T.A2 }]}>{best}</Text></View>
            <Pressable style={s.iconBtn} onPress={au.toggleMute}><Text style={s.iconTxt}>{au.muted ? '🔇' : '🔊'}</Text></Pressable>
            <Pressable style={s.iconBtn} onPress={() => { au.play('click'); setModal('pause'); }}><Text style={s.iconTxt}>⏸</Text></Pressable>
          </View>
          <View style={[s.comboRow, { width: BS }]}>
            <Text style={s.comboLbl}>КОМБО ×{combo}</Text>
            <View style={s.comboTrack}><View style={[s.comboFill, { width: Math.min(combo, 8) / 8 * 100 + '%' }]} /></View>
            <Pressable style={s.chip} onPress={() => { au.play('click'); setModal('settings'); }}><Text style={s.chipTxt}>Настройки</Text></Pressable>
          </View>
          {board}
          <View style={s.bottomRow}>
            <Pressable style={s.btn} onPress={() => newGame()}><Text style={s.btnTxt}>Заново</Text></Pressable>
            <Pressable style={[s.btnGhost, !undoStack.current.length && s.disabled]} onPress={undo}><Text style={s.btnGhostTxt}>↩ Отмена</Text></Pressable>
            <Pressable style={s.btnGhost} onPress={() => { au.play('click'); persist(); setScreen('menu'); }}><Text style={s.btnGhostTxt}>Меню</Text></Pressable>
          </View>
          <Text style={s.hint}>Тяни поле мышью или пальцем — плитки едут в сторону жеста. Слияния дают комбо.</Text>
        </View>
      )}
      {!!toast && <View style={s.toast}><Text style={s.toastTxt}>{toast}</Text></View>}
      <Modal transparent visible={!!modal} animationType="fade">
        <View style={s.scrim}>
          <View style={s.card}>
            {modal === 'pause' && <>
              <Text style={s.cardTitle}>Пауза</Text>
              <Pressable style={s.btn} onPress={() => { au.play('click'); setModal(null); }}><Text style={s.btnTxt}>Продолжить</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => newGame()}><Text style={s.btnGhostTxt}>Заново</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={au.toggleMute}><Text style={s.btnGhostTxt}>{au.muted ? '🔇 Включить звук' : '🔊 Выключить звук'}</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => { persist(); setModal(null); setScreen('menu'); }}><Text style={s.btnGhostTxt}>В меню</Text></Pressable>
            </>}
            {modal === 'settings' && <>
              <Text style={s.cardTitle}>Настройки</Text>
              <Text style={s.rowLbl}>Поле</Text>
              <View style={s.chips}>{[4, 5, 6].map(z => <Pressable key={z} style={chip(n === z)} onPress={() => { au.play('click'); newGame(z); setModal('settings'); }}><Text style={[s.chipTxt, n === z && s.chipTxtOn]}>{z}×{z}</Text></Pressable>)}</View>
              <Text style={s.rowLbl}>Темп</Text>
              <View style={s.chips}>{[{ l: 'Спокойно', v: 220 }, { l: 'Обычно', v: 140 }, { l: 'Быстро', v: 80 }].map(sp => <Pressable key={sp.v} style={chip(ms === sp.v)} onPress={() => { au.play('click'); setMs(sp.v); }}><Text style={[s.chipTxt, ms === sp.v && s.chipTxtOn]}>{sp.l}</Text></Pressable>)}</View>
              <Text style={s.rowLbl}>Тема</Text>
              <View style={s.chips}>{THEMES.map((th, i) => <Pressable key={th.name} style={chip(themeIdx === i)} onPress={() => { au.play('click'); setThemeIdx(i); store.set('theme2048', String(i)); }}><Text style={[s.chipTxt, themeIdx === i && s.chipTxtOn]}>{th.name}</Text></Pressable>)}</View>
              <Pressable style={s.btnGhost} onPress={au.toggleMusic}><Text style={s.btnGhostTxt}>{au.musicOn ? '🎵 Музыка включена' : '🎵 Музыка выключена'}</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={au.toggleMute}><Text style={s.btnGhostTxt}>{au.muted ? '🔇 Звук выключен' : '🔊 Звук включён'}</Text></Pressable>
              <Pressable style={[s.btnGhost, { borderColor: T.RED }]} onPress={() => { setBest(0); setBestCombo(0); store.set('bestBest2048', '0'); store.set('combo2048', '0'); say('Рекорды сброшены'); }}><Text style={[s.btnGhostTxt, { color: T.RED }]}>Сбросить рекорды</Text></Pressable>
              <Pressable style={s.btn} onPress={() => { au.play('click'); setModal(null); }}><Text style={s.btnTxt}>Готово</Text></Pressable>
            </>}
            {modal === 'win' && <>
              <Text style={[s.cardTitle, { color: T.A1 }]}>2048!</Text>
              <Text style={s.cardText}>Заветная плитка собрана. Можно идти к 4096.</Text>
              <Pressable style={s.btn} onPress={() => { setKeepGoing(true); setModal(null); say('Бесконечный режим'); }}><Text style={s.btnTxt}>Продолжить</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => newGame()}><Text style={s.btnGhostTxt}>Заново</Text></Pressable>
            </>}
            {modal === 'lose' && <>
              <Text style={[s.cardTitle, { color: T.RED }]}>Ходов нет</Text>
              <Text style={s.cardText}>Поле заполнено. Один ход можно откатить.</Text>
              <Pressable style={s.btn} onPress={undo}><Text style={s.btnTxt}>↩ Отменить ход</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => newGame()}><Text style={s.btnGhostTxt}>Заново</Text></Pressable>
            </>}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}