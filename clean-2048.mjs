import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const G = join(root, 'Game2048');
const write = (p, c) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c, 'utf8'); console.log('written', p.replace(root, '')); };

console.log('creating blank Expo app (no router)...');
execSync('npx create-expo-app@latest Game2048 --template blank', { cwd: root, stdio: 'inherit' });

write(join(G, 'game/core.ts'), `export type Tile = { id: number; value: number; r: number; c: number; merged: boolean };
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
`);

write(join(G, 'game/theme.ts'), `export const COLORS: Record<number, string> = { 2: '#f4e8d8', 4: '#f2d3a7', 8: '#f5a35c', 16: '#f2764b', 32: '#e8474b', 64: '#d6246e', 128: '#8b3dff', 256: '#4f6dff', 512: '#00b3a4', 1024: '#39d353', 2048: '#ffd33d' };
export const tileColor = (v: number) => COLORS[v] || '#39c6ff';
export const tileInk = (v: number) => (v <= 4 ? '#4a3826' : v === 8 ? '#3a2008' : v >= 512 && v <= 1024 ? '#062b10' : v === 2048 ? '#3a2404' : '#ffffff');
export const BG = '#120d16', SURFACE = '#241a2b', BOARD = '#2b2033', CELL = '#362941', LINE = '#433152', INK = '#f7efe4', MUTED = '#b9a8c4', GOLD = '#ffd33d', EMBER = '#f2764b', CYAN = '#39c6ff', GREEN = '#39d353', RED = '#e8474b';
`);

write(join(G, 'game/storage.ts'), `import { Platform } from 'react-native';
let mem = 0;
export function loadBest(): number {
  try { if (Platform.OS === 'web') return +(localStorage.getItem('best2048') || 0); } catch {}
  return mem;
}
export function saveBest(v: number): void {
  mem = v;
  try { if (Platform.OS === 'web') localStorage.setItem('best2048', String(v)); } catch {}
}
`);

write(join(G, 'game/sound.ts'), `import { useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
const ONE = require('../assets/sounds/merge.wav');
const RATES: Record<string, number> = { slide: 0.6, spawn: 1.6, merge: 1, win: 1.4, lose: 0.45 };
export type SoundName = 'slide' | 'spawn' | 'merge' | 'win' | 'lose';
export function useGameSound() {
  const player = useAudioPlayer(Platform.OS === 'web' ? null : ONE);
  const muted = useRef(false);
  const ctx = useRef<any>(null);
  const play = useCallback((name: SoundName) => {
    if (muted.current) return;
    if (Platform.OS === 'web') {
      try {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return;
        ctx.current = ctx.current || new Ctx();
        if (ctx.current.state === 'suspended') ctx.current.resume();
        const freqs: Record<SoundName, number[]> = { slide: [180], spawn: [520], merge: [300, 420], win: [523, 659, 784, 1046], lose: [160, 110] };
        freqs[name].forEach((f, i) => {
          const o = ctx.current.createOscillator(), g = ctx.current.createGain();
          o.type = 'triangle'; o.frequency.value = f;
          const t = ctx.current.currentTime + i * 0.09;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          o.connect(g); g.connect(ctx.current.destination); o.start(t); o.stop(t + 0.3);
        });
      } catch {}
      return;
    }
    try { if (player) { player.playbackRate = RATES[name] ?? 1; player.seekTo(0); player.play(); } } catch {}
  }, [player]);
  const setMuted = useCallback((m: boolean) => { muted.current = m; try { if (player) player.volume = m ? 0 : 1; } catch {} }, [player]);
  return { play, setMuted };
}
`);

write(join(G, 'App.tsx'), `import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { createCore, type Tile, type Merge, type Snapshot } from './game/core';
import { useGameSound } from './game/sound';
import { loadBest, saveBest } from './game/storage';
import { BG, BOARD, CELL, CYAN, EMBER, GOLD, GREEN, INK, LINE, MUTED, RED, SURFACE, tileColor, tileInk } from './game/theme';

const W = Math.min(Dimensions.get('window').width - 32, 420);
type Anim = { xy: Animated.ValueXY; sc: Animated.Value };
type Spark = { id: number; x: number; y: number; dx: number; dy: number; color: string };
const SIZES = [4, 5, 6];
const SPEEDS = [{ label: 'Спокойно', ms: 220 }, { label: 'Обычно', ms: 140 }, { label: 'Быстро', ms: 80 }];

function SparkView({ sp, onDone }: { sp: Spark; onDone: (id: number) => void }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: 550, useNativeDriver: true }).start(() => onDone(sp.id)); }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: sp.x, top: sp.y, width: 6, height: 6, borderRadius: 3, backgroundColor: sp.color, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dx] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dy] }) }] }} />;
}

export default function App() {
  const core = useRef(createCore()).current;
  const anims = useRef<Map<number, Anim>>(new Map());
  const shake = useRef(new Animated.Value(0)).current;
  const { play, setMuted } = useGameSound();
  const [n, setN] = useState(4);
  const [ms, setMs] = useState(140);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(loadBest);
  const [pop, setPop] = useState<{ id: number; v: number } | null>(null);
  const [toast, setToast] = useState('');
  const [muted, setMutedState] = useState(false);
  const [overlay, setOverlay] = useState<'win' | 'lose' | null>(null);
  const [keepGoing, setKeepGoing] = useState(false);
  const undoStack = useRef<Snapshot[]>([]);
  const milestones = useRef<Record<number, boolean>>({});
  const busy = useRef(false);
  const sparkId = useRef(0);
  const cell = W / n;

  useEffect(() => {
    if (Platform.OS === 'web') {
      const st = document.createElement('style');
      st.textContent = '::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:#1c1420}::-webkit-scrollbar-thumb{background:linear-gradient(#f2764b,#d6246e);border-radius:8px;border:2px solid #1c1420}::-webkit-scrollbar-thumb:hover{background:linear-gradient(#ffb347,#d6246e)}';
      document.head.appendChild(st);
      return () => { document.head.removeChild(st); };
    }
  }, []);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 1800); };
  const anim = (t: Tile): Anim => { let a = anims.current.get(t.id); if (!a) { a = { xy: new Animated.ValueXY({ x: t.c * cell, y: t.r * cell }), sc: new Animated.Value(1) }; anims.current.set(t.id, a); } return a; };
  const sync = () => { for (const t of Object.values(core.tiles)) { const a = anim(t); Animated.timing(a.xy, { toValue: { x: t.c * cell, y: t.r * cell }, duration: ms, useNativeDriver: true }).start(); } };
  const burst = (r: number, c: number, v: number) => {
    const cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
    const add: Spark[] = Array.from({ length: v >= 128 ? 16 : 9 }, () => { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60; return { id: ++sparkId.current, x: cx, y: cy, dx: Math.cos(a) * d, dy: Math.sin(a) * d, color: tileColor(v) }; });
    setSparks(s => [...s.slice(-60), ...add]);
    if (v >= 128) { shake.setValue(0); Animated.sequence([Animated.timing(shake, { toValue: 4, duration: 50, useNativeDriver: true }), Animated.timing(shake, { toValue: -4, duration: 60, useNativeDriver: true }), Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true })]).start(); }
  };
  const newGame = (size = n) => { core.reset(size); anims.current.clear(); undoStack.current = []; milestones.current = {}; setN(size); core.spawn(); core.spawn(); setTiles(Object.values(core.tiles)); setScore(0); setOverlay(null); setKeepGoing(false); setSparks([]); busy.current = false; say('Новая игра · ' + size + '×' + size); };
  useEffect(() => { newGame(4); }, []);
  const undo = () => { if (!undoStack.current.length || busy.current) return; const s = undoStack.current.pop()!; core.restore(s); setTiles(Object.values(core.tiles)); setScore(core.score); setOverlay(null); say('Ход отменён'); };
  const finish = () => {
    setScore(core.score); if (core.score > best) { setBest(core.score); saveBest(core.score); }
    if (!keepGoing && core.hasWin() && overlay !== 'win') { setOverlay('win'); play('win'); }
    else if (!core.canMove()) { setOverlay('lose'); play('lose'); }
    busy.current = false;
  };
  const move = (dir: string) => {
    if (busy.current || overlay) return;
    const snap = core.snapshot();
    const r = core.move(dir); if (!r.moved) return;
    undoStack.current.push(snap); if (undoStack.current.length > 20) undoStack.current.shift();
    busy.current = true; sync(); play('slide');
    if (r.gain) { const id = Date.now(); setPop({ id, v: r.gain }); setTimeout(() => setPop(p => (p && p.id === id ? null : p)), 800); }
    setTimeout(() => {
      r.deaths.forEach((id: number) => { anims.current.delete(id); delete core.tiles[id]; });
      r.merges.forEach((m: Merge) => {
        const a = anims.current.get(m.id);
        if (a) { a.sc.setValue(1); Animated.sequence([Animated.timing(a.sc, { toValue: 1.2, duration: 90, useNativeDriver: true }), Animated.timing(a.sc, { toValue: 1, duration: 110, useNativeDriver: true })]).start(); }
        burst(m.r, m.c, m.value); play('merge');
        if (m.value >= 128 && !milestones.current[m.value]) { milestones.current[m.value] = true; say(m.value + ' достигнуто!'); }
      });
      const sp = core.spawn(); if (sp) { const a = anim(sp); a.sc.setValue(0); Animated.spring(a.sc, { toValue: 1, friction: 5, useNativeDriver: true }).start(); play('spawn'); }
      setTiles(Object.values(core.tiles)); finish();
    }, ms + 10);
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderRelease: (_, g) => { const dx = g.dx, dy = g.dy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); },
  })).current;
  const toggleMute = () => { const m = !muted; setMutedState(m); setMuted(m); };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const K: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const h = (e: KeyboardEvent) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (K[k]) { e.preventDefault(); move(K[k]); } else if (k === 'r') newGame(); else if (k === 'u') undo(); else if (k === 'm') toggleMute(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  const chip = (active: boolean) => [s.chip, active && s.chipOn];
  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.page}>
      <View style={s.glowA} /><View style={s.glowB} />
      <View style={s.head}>
        <Text style={s.logo}>2048</Text>
        <View style={s.scores}>
          <View style={s.box}><Text style={s.lbl}>СЧЁТ</Text><Text style={s.val}>{score}</Text>{pop && <Text style={s.pop}>+{pop.v}</Text>}</View>
          <View style={s.box}><Text style={s.lbl}>РЕКОРД</Text><Text style={[s.val, { color: CYAN }]}>{best}</Text></View>
        </View>
        <Pressable style={s.mute} onPress={toggleMute}><Text style={s.muteTxt}>{muted ? '🔇 звук выкл' : '🔊 звук вкл'}</Text></Pressable>
      </View>
      <View style={s.controls}>
        <Pressable style={s.btn} onPress={() => newGame()}><Text style={s.btnTxt}>Новая игра</Text></Pressable>
        <Pressable style={[s.btnGhost, !undoStack.current.length && s.disabled]} onPress={undo}><Text style={s.btnGhostTxt}>↩ Отмена</Text></Pressable>
      </View>
      <View style={s.row}>
        <Text style={s.rowLbl}>Поле</Text>
        {SIZES.map(z => <Pressable key={z} style={chip(n === z)} onPress={() => newGame(z)}><Text style={[s.chipTxt, n === z && s.chipTxtOn]}>{z}×{z}</Text></Pressable>)}
        <Text style={s.rowLbl}>Темп</Text>
        {SPEEDS.map(sp => <Pressable key={sp.ms} style={chip(ms === sp.ms)} onPress={() => setMs(sp.ms)}><Text style={[s.chipTxt, ms === sp.ms && s.chipTxtOn]}>{sp.label}</Text></Pressable>)}
      </View>
      <Animated.View style={[s.board, { width: W, height: W, transform: [{ translateX: shake }] }]} {...pan.panHandlers}>
        {Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return <View key={'c' + i} style={[s.cell, { left: c * cell, top: r * cell, width: cell, height: cell }]}><View style={s.cellIn} /></View>; })}
        {tiles.map(t => { const a = anim(t); return (
          <Animated.View key={t.id} style={[s.tile, { width: cell, height: cell, transform: [{ translateX: a.xy.x }, { translateY: a.xy.y }] }]}>
            <Animated.View style={[s.tileIn, { backgroundColor: tileColor(t.value), transform: [{ scale: a.sc }], shadowColor: tileColor(t.value), shadowOpacity: t.value >= 128 ? 0.8 : 0.35, shadowRadius: t.value >= 128 ? 14 : 6, shadowOffset: { width: 0, height: 0 } }]}>
              <Text style={[s.tileTxt, { color: tileInk(t.value), fontSize: String(t.value).length >= 4 ? cell * 0.26 : String(t.value).length === 3 ? cell * 0.34 : cell * 0.42 }]}>{t.value}</Text>
            </Animated.View>
          </Animated.View>); })}
        {sparks.map(sp => <SparkView key={sp.id} sp={sp} onDone={(id: number) => setSparks(s => s.filter(x => x.id !== id))} />)}
      </Animated.View>
      <View style={s.dpad}>
        <Pressable style={[s.dbtn, s.dUp]} onPress={() => move('up')}><Text style={s.dTxt}>▲</Text></Pressable>
        <Pressable style={[s.dbtn, s.dLeft]} onPress={() => move('left')}><Text style={s.dTxt}>◀</Text></Pressable>
        <Pressable style={[s.dbtn, s.dDown]} onPress={() => move('down')}><Text style={s.dTxt}>▼</Text></Pressable>
        <Pressable style={[s.dbtn, s.dRight]} onPress={() => move('right')}><Text style={s.dTxt}>▶</Text></Pressable>
      </View>
      <Text style={s.hint}>Свайп по полю, экранные стрелки или клавиши ←↑↓→ / WASD. R — новая игра, U — отмена, M — звук.</Text>
      {!!toast && <View style={s.toast}><Text style={s.toastTxt}>{toast}</Text></View>}
      <Modal transparent visible={!!overlay} animationType="fade">
        <View style={s.scrim}>
          <View style={s.card}>
            <Text style={[s.cardTitle, { color: overlay === 'win' ? GOLD : RED }]}>{overlay === 'win' ? '2048!' : 'Ходов нет'}</Text>
            <Text style={s.cardText}>{overlay === 'win' ? 'Заветная плитка собрана. Можно идти к 4096.' : 'Поле заполнено. Один ход можно откатить.'}</Text>
            <View style={s.cardRow}>
              {overlay === 'win' ? (
                <Pressable style={s.btn} onPress={() => { setKeepGoing(true); setOverlay(null); say('Бесконечный режим'); }}><Text style={s.btnTxt}>Продолжить</Text></Pressable>
              ) : (
                <Pressable style={s.btn} onPress={() => { setOverlay(null); undo(); }}><Text style={s.btnTxt}>↩ Отменить ход</Text></Pressable>
              )}
              <Pressable style={s.btnGhost} onPress={() => newGame()}><Text style={s.btnGhostTxt}>Новая игра</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: BG },
  page: { alignItems: 'center', paddingTop: 24, paddingHorizontal: 16, paddingBottom: 40 },
  glowA: { position: 'absolute', top: -80, left: -60, width: 260, height: 260, borderRadius: 130, backgroundColor: EMBER, opacity: 0.14 },
  glowB: { position: 'absolute', bottom: 40, right: -70, width: 240, height: 240, borderRadius: 120, backgroundColor: '#d6246e', opacity: 0.12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: W, marginBottom: 14, gap: 8, flexWrap: 'wrap' },
  logo: { color: GOLD, fontSize: 38, fontWeight: '800', textShadowColor: EMBER, textShadowRadius: 12, textShadowOffset: { width: 0, height: 3 } },
  scores: { flexDirection: 'row', gap: 8 },
  box: { backgroundColor: SURFACE, borderColor: LINE, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center' },
  lbl: { color: MUTED, fontSize: 9, letterSpacing: 1.5 },
  val: { color: GOLD, fontSize: 20, fontWeight: '700' },
  pop: { position: 'absolute', top: -14, color: GREEN, fontWeight: '800', fontSize: 14 },
  mute: { backgroundColor: SURFACE, borderColor: LINE, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  muteTxt: { color: INK, fontSize: 12 },
  controls: { flexDirection: 'row', gap: 10, alignItems: 'center', width: W, marginBottom: 10, flexWrap: 'wrap' },
  btn: { backgroundColor: GOLD, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  btnTxt: { color: '#2a1608', fontWeight: '700', fontSize: 14 },
  btnGhost: { borderColor: LINE, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  btnGhostTxt: { color: INK, fontWeight: '600', fontSize: 14 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', width: W, marginBottom: 14, flexWrap: 'wrap' },
  rowLbl: { color: MUTED, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', marginRight: 2 },
  chip: { borderColor: LINE, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: SURFACE },
  chipOn: { borderColor: GOLD, backgroundColor: '#3a2c14' },
  chipTxt: { color: MUTED, fontSize: 12 },
  chipTxtOn: { color: GOLD, fontWeight: '700' },
  board: { backgroundColor: BOARD, borderRadius: 18, borderWidth: 1, borderColor: LINE, position: 'relative', overflow: 'hidden' },
  cell: { position: 'absolute', padding: 3 },
  cellIn: { flex: 1, backgroundColor: CELL, borderRadius: 10 },
  tile: { position: 'absolute', left: 0, top: 0, padding: 3 },
  tileIn: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileTxt: { fontWeight: '800' },
  dpad: { width: 208, height: 168, marginTop: 18, position: 'relative' },
  dbtn: { position: 'absolute', width: 64, height: 52, backgroundColor: SURFACE, borderColor: LINE, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dTxt: { color: GOLD, fontSize: 18 },
  dUp: { left: 72, top: 0 }, dLeft: { left: 0, top: 58 }, dDown: { left: 72, top: 116 }, dRight: { left: 144, top: 58 },
  hint: { color: MUTED, fontSize: 12, marginTop: 16, textAlign: 'center', maxWidth: W },
  toast: { position: 'absolute', top: 12, backgroundColor: SURFACE, borderColor: GOLD, borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
  toastTxt: { color: GOLD, fontWeight: '700', fontSize: 13 },
  scrim: { flex: 1, backgroundColor: 'rgba(10,6,14,0.78)', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: SURFACE, borderColor: LINE, borderWidth: 1, borderRadius: 22, padding: 30, alignItems: 'center', maxWidth: 340, marginHorizontal: 20 },
  cardTitle: { fontSize: 38, fontWeight: '800', marginBottom: 8 },
  cardText: { color: MUTED, fontSize: 14, textAlign: 'center', marginBottom: 20 },
  cardRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' },
});
`);

write(join(G, 'README.md'), `# 2048 — Ember Edition (Expo, blank template)

Без expo-router: один экран App.tsx, модули в game/, единственный доп. пакет expo-audio.

## Запуск
cd Game2048
npx expo start --clear --port 8081
Браузер: w. Телефон: QR через Expo Go (тот же Wi-Fi).

## Управление
Свайп, экранные стрелки, ←↑↓→ / WASD (web). R — новая игра, U — отмена, M — звук.

## Возможности
Поле 4/5/6, три темпа, отмена до 20 ходов, рекорд (localStorage на web), оверлеи победы/поражения,
бесконечный режим после 2048, частицы и тряска, звук: WebAudio на web, один wav + playbackRate нативно.

## Структура
game/core.ts — логика; game/theme.ts — палитра; game/storage.ts — рекорд; game/sound.ts — звук;
App.tsx — экран; assets/sounds/merge.wav — единственный звуковой ассет.
`);

const out = join(G, 'assets', 'sounds');
mkdirSync(out, { recursive: true });
const RATE = 22050;
function wav(segs) {
  const total = segs.reduce((a, s) => a + s.d, 0);
  const N = Math.floor(total * RATE);
  const data = Buffer.alloc(N * 2);
  let o = 0;
  for (const s of segs) {
    const n = Math.floor(s.d * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE, env = Math.min(1, t / 0.01) * Math.exp(-3 * t / s.d);
      const v = Math.sin(2 * Math.PI * s.f * t) * env * s.a;
      data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, o); o += 2;
    }
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
writeFileSync(join(out, 'merge.wav'), wav([{ f: 300, d: 0.12, a: 0.35 }, { f: 420, d: 0.16, a: 0.25 }]));
console.log('merge.wav written');

console.log('installing expo-audio...');
execSync('npx expo install expo-audio', { cwd: G, stdio: 'inherit' });
console.log('Готово: cd Game2048 && npx expo start --clear --port 8081');