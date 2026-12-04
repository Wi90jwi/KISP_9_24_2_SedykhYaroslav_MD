import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const G = join(root, 'Game2048');
const write = (p, c) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c, 'utf8'); console.log('written', p.replace(root, '')); };

write(join(G, 'game/theme.ts'), `export type ThemeKey = 'ember' | 'lagoon' | 'orchard';
export type Palette = { bg: string; surface: string; board: string; cell: string; line: string; ink: string; muted: string; accent: string; accent2: string; good: string; bad: string; ramp: Record<number, string>; inkFor: (v: number) => string };
const ramp = (a: string[]): Record<number, string> => { const o: Record<number, string> = {}; [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048].forEach((v, i) => { o[v] = a[i]; }); return o; };
export const THEMES: Record<ThemeKey, Palette> = {
  ember: { bg: '#120d16', surface: '#241a2b', board: '#2b2033', cell: '#362941', line: '#433152', ink: '#f7efe4', muted: '#b9a8c4', accent: '#ffd33d', accent2: '#f2764b', good: '#39d353', bad: '#e8474b',
    ramp: ramp(['#f4e8d8', '#f2d3a7', '#f5a35c', '#f2764b', '#e8474b', '#d6246e', '#8b3dff', '#4f6dff', '#00b3a4', '#39d353', '#ffd33d']),
    inkFor: v => (v <= 4 ? '#4a3826' : v === 8 ? '#3a2008' : v >= 512 && v <= 1024 ? '#062b10' : v === 2048 ? '#3a2404' : '#ffffff') },
  lagoon: { bg: '#07131a', surface: '#0f2430', board: '#12303c', cell: '#19404e', line: '#21566a', ink: '#e8fbff', muted: '#8fb6c4', accent: '#39c6ff', accent2: '#00b3a4', good: '#39d353', bad: '#ff5d73',
    ramp: ramp(['#dff6ff', '#bfe9f7', '#8fd8ef', '#57c2e6', '#2aa5d8', '#1f7fc4', '#3f5fd0', '#6a3fd0', '#00b3a4', '#39d353', '#ffd33d']),
    inkFor: v => (v <= 8 ? '#062733' : '#ffffff') },
  orchard: { bg: '#0d1410', surface: '#17251b', board: '#1d3123', cell: '#27402c', line: '#33543a', ink: '#f2f7ea', muted: '#a8bfa4', accent: '#ffd33d', accent2: '#7ac74f', good: '#39d353', bad: '#e8474b',
    ramp: ramp(['#f2f7e4', '#e2eec6', '#c9e29a', '#a8d46f', '#7ac74f', '#4faf4a', '#2f8f5b', '#1f7a6a', '#c9a227', '#e0b13a', '#ffd33d']),
    inkFor: v => (v <= 16 ? '#22301a' : v >= 512 && v <= 1024 ? '#2a2005' : '#ffffff') },
};
export const THEME_LIST: { key: ThemeKey; label: string }[] = [{ key: 'ember', label: 'Ember' }, { key: 'lagoon', label: 'Lagoon' }, { key: 'orchard', label: 'Orchard' }];
`);

write(join(G, 'game/storage.ts'), `import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
export type Settings = { size: number; speed: number; theme: 'ember' | 'lagoon' | 'orchard'; music: number; sfx: number; comboWindow: number; particles: boolean; shake: boolean; pow2: boolean };
export const DEFAULTS: Settings = { size: 4, speed: 140, theme: 'ember', music: 0.5, sfx: 0.7, comboWindow: 3, particles: true, shake: true, pow2: false };
let cache: Settings = { ...DEFAULTS };
let best = 0, bestCombo = 0;
export function getSettings(): Settings { return cache; }
export async function initStore(): Promise<{ settings: Settings; best: number; bestCombo: number }> {
  try {
    if (Platform.OS === 'web') {
      const s = localStorage.getItem('s2048'); if (s) cache = { ...DEFAULTS, ...JSON.parse(s) };
      best = +(localStorage.getItem('best2048') || 0); bestCombo = +(localStorage.getItem('bestCombo2048') || 0);
    } else {
      const s = await AsyncStorage.getItem('s2048'); if (s) cache = { ...DEFAULTS, ...JSON.parse(s) };
      best = +((await AsyncStorage.getItem('best2048')) || 0); bestCombo = +((await AsyncStorage.getItem('bestCombo2048')) || 0);
    }
  } catch {}
  return { settings: cache, best, bestCombo };
}
export function persistSettings(s: Settings) { cache = s; try { const v = JSON.stringify(s); if (Platform.OS === 'web') localStorage.setItem('s2048', v); else AsyncStorage.setItem('s2048', v); } catch {} }
export function persistBest(v: number) { best = v; try { if (Platform.OS === 'web') localStorage.setItem('best2048', String(v)); else AsyncStorage.setItem('best2048', String(v)); } catch {} }
export function persistBestCombo(v: number) { bestCombo = v; try { if (Platform.OS === 'web') localStorage.setItem('bestCombo2048', String(v)); else AsyncStorage.setItem('bestCombo2048', String(v)); } catch {} }
`);

write(join(G, 'game/audio.ts'), `import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
const MENU = require('../assets/sounds/menu.wav');
const GAME = require('../assets/sounds/game.wav');
const SFX = require('../assets/sounds/merge.wav');
export type Track = 'menu' | 'game';
export type SfxName = 'slide' | 'spawn' | 'merge' | 'win' | 'lose' | 'ui';
export function useGameAudio(musicVol: number, sfxVol: number, muted: boolean) {
  const mMenu = useAudioPlayer(Platform.OS === 'web' ? null : MENU);
  const mGame = useAudioPlayer(Platform.OS === 'web' ? null : GAME);
  const sfx = useAudioPlayer(Platform.OS === 'web' ? null : SFX);
  const web = useRef<any>({});
  const ctx = useRef<any>(null);
  const vol = useRef({ music: musicVol, sfx: sfxVol, muted });
  vol.current = { music: musicVol, sfx: sfxVol, muted };
  const track = useRef<Track | null>(null);
  const ensureWeb = useCallback(() => {
    if (Platform.OS !== 'web') return null;
    if (!web.current.menu) {
      const mk = (src: any) => { const a = new Audio(typeof src === 'string' ? src : (src && src.uri) || ''); a.loop = true; a.preload = 'auto'; return a; };
      web.current = { menu: mk(MENU), game: mk(GAME) };
    }
    return web.current;
  }, []);
  const applyMusic = useCallback(() => {
    const v = vol.current.muted ? 0 : vol.current.music;
    if (Platform.OS === 'web') { const w = ensureWeb(); if (!w) return; ['menu', 'game'].forEach(k => { const a = w[k]; if (!a) return; a.volume = track.current === k ? v : 0; if (track.current === k && v > 0) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } else a.pause(); }); return; }
    try { mMenu.loop = true; mGame.loop = true; mMenu.volume = track.current === 'menu' ? v : 0; mGame.volume = track.current === 'game' ? v : 0; if (track.current === 'menu' && v > 0) mMenu.play(); else mMenu.pause(); if (track.current === 'game' && v > 0) mGame.play(); else mGame.pause(); } catch {}
  }, [mMenu, mGame, ensureWeb]);
  useEffect(() => { applyMusic(); }, [musicVol, muted, applyMusic]);
  const playMusic = useCallback((t: Track) => { track.current = t; applyMusic(); }, [applyMusic]);
  const stopMusic = useCallback(() => { track.current = null; applyMusic(); }, [applyMusic]);
  const playSfx = useCallback((name: SfxName, combo = 1) => {
    const v = vol.current.muted ? 0 : vol.current.sfx; if (v <= 0) return;
    if (Platform.OS === 'web') {
      try {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext; if (!Ctx) return;
        ctx.current = ctx.current || new Ctx(); if (ctx.current.state === 'suspended') ctx.current.resume();
        const c = ctx.current;
        const base: Record<SfxName, number[]> = { slide: [180], spawn: [520], merge: [300, 420], win: [523, 659, 784, 1046], lose: [160, 110], ui: [660] };
        const mult = name === 'merge' ? 1 + Math.min(combo - 1, 8) * 0.09 : 1;
        base[name].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain(); o.type = name === 'lose' ? 'sawtooth' : 'triangle'; o.frequency.value = f * mult;
          const t = c.currentTime + i * 0.08; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.28 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.3);
        });
      } catch {}
      return;
    }
    try { const rates: Record<SfxName, number> = { slide: 0.6, spawn: 1.6, merge: 1 + Math.min(combo - 1, 8) * 0.09, win: 1.4, lose: 0.45, ui: 1.8 }; sfx.playbackRate = rates[name]; sfx.volume = v; sfx.seekTo(0); sfx.play(); } catch {}
  }, [sfx]);
  useEffect(() => () => { try { if (Platform.OS === 'web' && web.current.menu) { web.current.menu.pause(); web.current.game.pause(); } else { mMenu.pause(); mGame.pause(); } } catch {} }, []);
  return { playMusic, stopMusic, playSfx };
}
`);

write(join(G, 'App.tsx'), `import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { createCore, type Tile, type Merge, type Snapshot } from './game/core';
import { THEMES, THEME_LIST, type ThemeKey } from './game/theme';
import { DEFAULTS, getSettings, initStore, persistBest, persistBestCombo, persistSettings, type Settings } from './game/storage';
import { useGameAudio } from './game/audio';

const W = Math.min(Dimensions.get('window').width - 32, 420);
type Anim = { xy: Animated.ValueXY; sc: Animated.Value };
type Spark = { id: number; x: number; y: number; dx: number; dy: number; color: string };
const SPEEDS = [{ label: 'Спокойно', ms: 220 }, { label: 'Обычно', ms: 140 }, { label: 'Быстро', ms: 80 }];
const SIZES = [4, 5, 6];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function SparkView({ sp, onDone }: { sp: Spark; onDone: (id: number) => void }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: 560, useNativeDriver: true }).start(() => onDone(sp.id)); }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: sp.x, top: sp.y, width: 6, height: 6, borderRadius: 3, backgroundColor: sp.color, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dx] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dy] }) }] }} />;
}

function Slider({ label, min, max, step, value, onChange, accent, ink, muted, fmt }: any) {
  const [w, setW] = useState(1);
  const latest = useRef({ min, max, step, onChange, w }); latest.current = { min, max, step, onChange, w };
  const apply = (x: number) => { const L = latest.current; const r = clamp(x / L.w, 0, 1); L.onChange(Math.round((L.min + r * (L.max - L.min)) / L.step) * L.step); };
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <Text style={{ color: muted, fontSize: 11, width: 92 }}>{label}</Text>
      <View style={{ flex: 1, height: 26, justifyContent: 'center' }} onLayout={e => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={e => apply(e.nativeEvent.locationX)} onResponderMove={e => apply(e.nativeEvent.locationX)}>
        <View style={{ position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        <View style={{ position: 'absolute', left: 0, height: 6, borderRadius: 3, width: pct + '%', backgroundColor: accent }} />
        <View style={{ position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8, left: pct + '%', backgroundColor: accent }} />
      </View>
      <Text style={{ color: ink, fontSize: 11, width: 52, textAlign: 'right' }}>{fmt ? fmt(value) : value}</Text>
    </View>
  );
}

export default function App() {
  const [st, setSt] = useState<Settings>(getSettings);
  const T = THEMES[st.theme];
  const core = useRef(createCore()).current;
  const anims = useRef<Map<number, Anim>>(new Map());
  const shake = useRef(new Animated.Value(0)).current;
  const nudgeX = useRef(new Animated.Value(0)).current;
  const nudgeY = useRef(new Animated.Value(0)).current;
  const comboPulse = useRef(new Animated.Value(1)).current;
  const comboBar = useRef(new Animated.Value(0)).current;
  const audio = useGameAudio(st.music, st.sfx, false);
  const [screen, setScreen] = useState<'menu' | 'game'>('menu');
  const [overlay, setOverlay] = useState<'win' | 'lose' | 'pause' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pop, setPop] = useState<{ id: number; v: number; bonus: number } | null>(null);
  const [toast, setToast] = useState('');
  const [hint, setHint] = useState<{ dir: string; k: number } | null>(null);
  const [hasGame, setHasGame] = useState(false);
  const [keepGoing, setKeepGoing] = useState(false);
  const undoStack = useRef<Snapshot[]>([]);
  const milestones = useRef<Record<number, boolean>>({});
  const busy = useRef(false);
  const sparkId = useRef(0);
  const comboRef = useRef(0);
  const lastMerge = useRef(0);
  const comboTimer = useRef<any>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const cell = W / st.size;
  const s = styles(T);

  useEffect(() => { initStore().then(r => { setSt(r.settings); setBest(r.best); setBestCombo(r.bestCombo); }); }, []);
  useEffect(() => { if (screen === 'menu') audio.playMusic('menu'); else if (!overlay) audio.playMusic('game'); }, [screen, overlay]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = document.createElement('style');
    el.textContent = '::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:' + T.bg + '}::-webkit-scrollbar-thumb{background:linear-gradient(' + T.accent2 + ',' + T.accent + ');border-radius:8px;border:2px solid ' + T.bg + '}';
    document.head.appendChild(el); return () => { document.head.removeChild(el); };
  }, [T]);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 1700); };
  const update = (patch: Partial<Settings>) => { const next = { ...st, ...patch }; setSt(next); persistSettings(next); };
  const anim = (t: Tile): Anim => { let a = anims.current.get(t.id); if (!a) { a = { xy: new Animated.ValueXY({ x: t.c * cell, y: t.r * cell }), sc: new Animated.Value(1) }; anims.current.set(t.id, a); } return a; };
  const sync = () => { for (const t of Object.values(core.tiles)) { const a = anim(t); Animated.timing(a.xy, { toValue: { x: t.c * cell, y: t.r * cell }, duration: st.speed, useNativeDriver: true }).start(); } };
  const burst = (r: number, c: number, v: number, extra = 0) => {
    if (!st.particles) return;
    const cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
    const count = (v >= 128 ? 16 : 9) + extra;
    const add: Spark[] = Array.from({ length: count }, () => { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * (60 + extra * 3); return { id: ++sparkId.current, x: cx, y: cy, dx: Math.cos(a) * d, dy: Math.sin(a) * d, color: T.ramp[v] || T.accent }; });
    setSparks(p => [...p.slice(-70), ...add]);
    if (st.shake && v >= 128) { shake.setValue(0); Animated.sequence([Animated.timing(shake, { toValue: 4, duration: 50, useNativeDriver: true }), Animated.timing(shake, { toValue: -4, duration: 60, useNativeDriver: true }), Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true })]).start(); }
  };
  const resetCombo = (silent = false) => {
    if (comboRef.current >= 2 && !silent) say('Комбо ×' + comboRef.current + ' завершено');
    comboRef.current = 0; setCombo(0); comboBar.stopAnimation(); comboBar.setValue(0);
    if (comboTimer.current) clearTimeout(comboTimer.current);
  };
  const startGame = (size = st.size) => {
    core.reset(size); anims.current.clear(); undoStack.current = []; milestones.current = {};
    core.spawn(); core.spawn(); setTiles(Object.values(core.tiles)); setScore(0); setOverlay(null); setKeepGoing(false); setSparks([]); resetCombo(true);
    busy.current = false; setHasGame(true); setScreen('game'); audio.playSfx('ui'); say('Новая игра · ' + size + '×' + size);
  };
  const undo = () => { if (!undoStack.current.length || busy.current) return; const sn = undoStack.current.pop()!; core.restore(sn); setTiles(Object.values(core.tiles)); setScore(core.score); setOverlay(null); resetCombo(true); audio.playSfx('ui'); say('Ход отменён'); };
  const finish = () => {
    setScore(core.score);
    if (core.score > best) { setBest(core.score); persistBest(core.score); }
    if (!keepGoing && core.hasWin() && overlay !== 'win') { setOverlay('win'); audio.playSfx('win'); }
    else if (!core.canMove()) { setOverlay('lose'); audio.playSfx('lose'); setHasGame(false); }
    busy.current = false;
  };
  const move = (dir: string) => {
    if (busy.current || overlay || screen !== 'game') return;
    const snap = core.snapshot();
    const r = core.move(dir); if (!r.moved) return;
    undoStack.current.push(snap); if (undoStack.current.length > 20) undoStack.current.shift();
    busy.current = true; sync(); audio.playSfx('slide');
    const now = Date.now();
    let bonus = 0;
    if (r.merges.length) {
      const c = now - lastMerge.current <= st.comboWindow * 1000 ? comboRef.current + 1 : 1;
      comboRef.current = c; lastMerge.current = now; setCombo(c);
      if (c > bestCombo) { setBestCombo(c); persistBestCombo(c); }
      bonus = r.gain * (c - 1); core.score += bonus;
      if (c >= 2) { comboPulse.setValue(1); Animated.spring(comboPulse, { toValue: 1.25, friction: 3, useNativeDriver: true }).start(() => Animated.spring(comboPulse, { toValue: 1, friction: 4, useNativeDriver: true }).start()); }
      comboBar.setValue(1); Animated.timing(comboBar, { toValue: 0, duration: st.comboWindow * 1000, easing: Easing.linear, useNativeDriver: false }).start();
      if (comboTimer.current) clearTimeout(comboTimer.current);
      comboTimer.current = setTimeout(() => resetCombo(), st.comboWindow * 1000);
      if (c === 3 || c === 5 || c === 8) say('КОМБО ×' + c + '!');
    } else resetCombo();
    const total = r.gain + bonus;
    if (total) { const id = now; setPop({ id, v: r.gain, bonus }); setTimeout(() => setPop(p => (p && p.id === id ? null : p)), 850); }
    setTimeout(() => {
      r.deaths.forEach((id: number) => { anims.current.delete(id); delete core.tiles[id]; });
      r.merges.forEach((m: Merge) => {
        const a = anims.current.get(m.id);
        if (a) { a.sc.setValue(1); Animated.sequence([Animated.timing(a.sc, { toValue: 1.2, duration: 90, useNativeDriver: true }), Animated.timing(a.sc, { toValue: 1, duration: 110, useNativeDriver: true })]).start(); }
        burst(m.r, m.c, m.value, comboRef.current * 2); audio.playSfx('merge', comboRef.current);
        if (m.value >= 128 && !milestones.current[m.value]) { milestones.current[m.value] = true; say(m.value + ' достигнуто!'); }
      });
      const sp = core.spawn(); if (sp) { const a = anim(sp); a.sc.setValue(0); Animated.spring(a.sc, { toValue: 1, friction: 5, useNativeDriver: true }).start(); audio.playSfx('spawn'); }
      setTiles(Object.values(core.tiles)); finish();
    }, st.speed + 10);
  };
  const dirOf = (dx: number, dy: number) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  const onDown = (e: any) => { drag.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; };
  const onMove = (e: any) => {
    if (!drag.current) return;
    const dx = e.nativeEvent.pageX - drag.current.x, dy = e.nativeEvent.pageY - drag.current.y;
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    if (m > 10) setHint({ dir: dirOf(dx, dy), k: clamp(m / 90, 0, 1) });
    nudgeX.setValue(clamp(dx * 0.06, -7, 7)); nudgeY.setValue(clamp(dy * 0.06, -7, 7));
  };
  const onUp = (e: any) => {
    if (!drag.current) return;
    const dx = e.nativeEvent.pageX - drag.current.x, dy = e.nativeEvent.pageY - drag.current.y;
    drag.current = null; setHint(null);
    Animated.spring(nudgeX, { toValue: 0, friction: 6, useNativeDriver: true }).start();
    Animated.spring(nudgeY, { toValue: 0, friction: 6, useNativeDriver: true }).start();
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 24) move(dirOf(dx, dy));
  };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const K: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const h = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (K[k] && screen === 'game') { e.preventDefault(); move(K[k]); }
      else if (k === 'r' && screen === 'game') startGame();
      else if (k === 'u' && screen === 'game') undo();
      else if (k === 'm') setMuted(v => !v);
      else if (k === 'escape') { if (settingsOpen) setSettingsOpen(false); else if (screen === 'game') setOverlay(o => (o ? null : 'pause')); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  const label = (v: number) => st.pow2 ? String(Math.round(Math.log2(v))) : String(v);
  const randomize = () => {
    const pick = (a: any[]) => a[Math.floor(Math.random() * a.length)];
    update({ size: pick(SIZES), speed: pick(SPEEDS).ms, theme: pick(THEME_LIST).key as ThemeKey, music: Math.round(Math.random() * 10) / 10, sfx: Math.round(Math.random() * 10) / 10, comboWindow: Math.round((1.5 + Math.random() * 3.5) * 2) / 2, particles: Math.random() > 0.2, shake: Math.random() > 0.3, pow2: Math.random() > 0.6 });
    audio.playSfx('ui'); say('Настройки перемешаны');
  };

  const chip = (on: boolean) => [s.chip, on && { borderColor: T.accent, backgroundColor: 'rgba(255,255,255,0.06)' }];
  const chipTxt = (on: boolean) => [s.chipTxt, on && { color: T.accent, fontWeight: '700' as const }];

  const SettingsBody = (
    <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ padding: 18 }}>
      <Text style={s.setTitle}>Игра</Text>
      <View style={s.row}>
        <Text style={s.rowLbl}>Поле</Text>
        {SIZES.map(z => <Pressable key={z} style={chip(st.size === z)} onPress={() => { update({ size: z }); if (screen === 'game') startGame(z); }}><Text style={chipTxt(st.size === z)}>{z}×{z}</Text></Pressable>)}
      </View>
      <View style={s.row}>
        <Text style={s.rowLbl}>Темп</Text>
        {SPEEDS.map(sp => <Pressable key={sp.ms} style={chip(st.speed === sp.ms)} onPress={() => update({ speed: sp.ms })}><Text style={chipTxt(st.speed === sp.ms)}>{sp.label}</Text></Pressable>)}
      </View>
      <View style={s.row}>
        <Text style={s.rowLbl}>Тема</Text>
        {THEME_LIST.map(t => <Pressable key={t.key} style={chip(st.theme === t.key)} onPress={() => update({ theme: t.key })}><Text style={chipTxt(st.theme === t.key)}>{t.label}</Text></Pressable>)}
      </View>
      <Slider label="Окно комбо" min={1.5} max={5} step={0.5} value={st.comboWindow} onChange={(v: number) => update({ comboWindow: v })} accent={T.accent2} ink={T.ink} muted={T.muted} fmt={(v: number) => v + ' с'} />
      <Text style={s.setTitle}>Звук</Text>
      <Slider label="Музыка" min={0} max={1} step={0.05} value={st.music} onChange={(v: number) => update({ music: v })} accent={T.accent} ink={T.ink} muted={T.muted} fmt={(v: number) => Math.round(v * 100) + '%'} />
      <Slider label="Эффекты" min={0} max={1} step={0.05} value={st.sfx} onChange={(v: number) => update({ sfx: v })} accent={T.accent} ink={T.ink} muted={T.muted} fmt={(v: number) => Math.round(v * 100) + '%'} />
      <Text style={s.setTitle}>Эффекты и вид</Text>
      <View style={s.row}>
        <Pressable style={chip(st.particles)} onPress={() => update({ particles: !st.particles })}><Text style={chipTxt(st.particles)}>Частицы {st.particles ? 'вкл' : 'выкл'}</Text></Pressable>
        <Pressable style={chip(st.shake)} onPress={() => update({ shake: !st.shake })}><Text style={chipTxt(st.shake)}>Тряска {st.shake ? 'вкл' : 'выкл'}</Text></Pressable>
        <Pressable style={chip(st.pow2)} onPress={() => update({ pow2: !st.pow2 })}><Text style={chipTxt(st.pow2)}>Степени 2ⁿ {st.pow2 ? 'вкл' : 'выкл'}</Text></Pressable>
      </View>
      <View style={[s.row, { marginTop: 8 }]}>
        <Pressable style={s.btnGhost} onPress={() => { update({ ...DEFAULTS }); audio.playSfx('ui'); say('Настройки сброшены'); }}><Text style={s.btnGhostTxt}>Сброс</Text></Pressable>
        <Pressable style={s.btnGhost} onPress={randomize}><Text style={s.btnGhostTxt}>Случайно</Text></Pressable>
        <Pressable style={s.btn} onPress={() => { setSettingsOpen(false); audio.playSfx('ui'); }}><Text style={s.btnTxt}>Готово</Text></Pressable>
      </View>
    </ScrollView>
  );

  if (screen === 'menu') {
    return (
      <View style={s.menuRoot}>
        <Drift T={T} />
        <ScrollView contentContainerStyle={s.menuPage}>
          <Text style={s.logo}>2048</Text>
          <Text style={s.tag}>Ember Edition · тяни плитки мышью или пальцем, собирай комбо</Text>
          <Mosaic T={T} />
          <View style={s.menuStats}>
            <View style={s.box}><Text style={s.lbl}>РЕКОРД</Text><Text style={s.val}>{best}</Text></View>
            <View style={s.box}><Text style={s.lbl}>ЛУЧШЕЕ КОМБО</Text><Text style={[s.val, { color: T.accent2 }]}>×{bestCombo}</Text></View>
          </View>
          <Pressable style={s.btnBig} onPress={() => startGame()}><Text style={s.btnBigTxt}>Играть</Text></Pressable>
          {hasGame && <Pressable style={s.btnGhostWide} onPress={() => { setScreen('game'); setOverlay(null); audio.playSfx('ui'); }}><Text style={s.btnGhostTxt}>Продолжить партию</Text></Pressable>}
          <Pressable style={s.btnGhostWide} onPress={() => { setSettingsOpen(true); audio.playSfx('ui'); }}><Text style={s.btnGhostTxt}>Настройки</Text></Pressable>
          <Pressable style={s.btnGhostWide} onPress={() => { setMuted(v => !v); audio.playSfx('ui'); }}><Text style={s.btnGhostTxt}>{muted ? '🔇 Звук выключен' : '🔊 Звук включён'}</Text></Pressable>
          <Text style={s.hint}>В игре: тяни поле в любую сторону · R — заново · U — отмена · Esc — пауза · M — звук</Text>
        </ScrollView>
        <Modal transparent visible={settingsOpen} animationType="fade">
          <View style={s.scrim}><View style={s.cardWide}><Text style={s.cardTitle}>Настройки</Text>{SettingsBody}</View></View>
        </Modal>
        {!!toast && <View style={s.toast}><Text style={s.toastTxt}>{toast}</Text></View>}
      </View>
    );
  }

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.page}>
      <View style={s.head}>
        <Text style={s.logoSm}>2048</Text>
        <View style={s.box}><Text style={s.lbl}>СЧЁТ</Text><Text style={s.val}>{score}</Text>{pop && <Text style={s.pop}>+{pop.v}{pop.bonus ? ' +' + pop.bonus : ''}</Text>}</View>
        <View style={s.box}><Text style={s.lbl}>РЕКОРД</Text><Text style={[s.val, { color: T.accent2 }]}>{best}</Text></View>
        <Pressable style={s.iconBtn} onPress={() => { setMuted(v => !v); audio.playSfx('ui'); }}><Text style={s.iconTxt}>{muted ? '🔇' : '🔊'}</Text></Pressable>
        <Pressable style={s.iconBtn} onPress={() => { setOverlay('pause'); audio.playSfx('ui'); }}><Text style={s.iconTxt}>⏸</Text></Pressable>
      </View>

      <View style={s.comboRow}>
        <Animated.Text style={[s.comboTxt, { transform: [{ scale: comboPulse }], opacity: combo >= 2 ? 1 : 0.35 }]}>КОМБО ×{Math.max(combo, 1)}</Animated.Text>
        <View style={s.comboTrack}><Animated.View style={[s.comboFill, { width: comboBar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
        <Pressable style={s.btnGhost} onPress={() => { setSettingsOpen(true); audio.playSfx('ui'); }}><Text style={s.btnGhostTxt}>Настройки</Text></Pressable>
      </View>

      <Animated.View style={[s.board, { width: W, height: W, transform: [{ translateX: Animated.add(shake, nudgeX) }, { translateY: nudgeY }] }]}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={onDown} onResponderMove={onMove} onResponderRelease={onUp} onResponderTerminate={() => { drag.current = null; setHint(null); }}>
        {Array.from({ length: st.size * st.size }, (_, i) => { const r = Math.floor(i / st.size), c = i % st.size; return <View key={'c' + i} style={[s.cell, { left: c * cell, top: r * cell, width: cell, height: cell }]}><View style={s.cellIn} /></View>; })}
        {tiles.map(t => { const a = anim(t); return (
          <Animated.View key={t.id} style={[s.tile, { width: cell, height: cell, transform: [{ translateX: a.xy.x }, { translateY: a.xy.y }] }]}>
            <Animated.View style={[s.tileIn, { backgroundColor: T.ramp[t.value] || T.accent, transform: [{ scale: a.sc }], shadowColor: T.ramp[t.value] || T.accent, shadowOpacity: t.value >= 128 ? 0.8 : 0.3, shadowRadius: t.value >= 128 ? 14 : 6, shadowOffset: { width: 0, height: 0 } }]}>
              <Text style={[s.tileTxt, { color: T.inkFor(t.value), fontSize: String(label(t.value)).length >= 4 ? cell * 0.26 : String(label(t.value)).length === 3 ? cell * 0.34 : cell * 0.42 }]}>{label(t.value)}</Text>
            </Animated.View>
          </Animated.View>); })}
        {sparks.map(sp => <SparkView key={sp.id} sp={sp} onDone={(id: number) => setSparks(p => p.filter(x => x.id !== id))} />)}
        {hint && <View pointerEvents="none" style={s.hintOverlay}><Text style={[s.hintArrow, { opacity: 0.25 + hint.k * 0.6 }]}>{hint.dir === 'up' ? '▲' : hint.dir === 'down' ? '▼' : hint.dir === 'left' ? '◀' : '▶'}</Text></View>}
      </Animated.View>

      <View style={s.controls}>
        <Pressable style={s.btn} onPress={() => startGame()}><Text style={s.btnTxt}>Заново</Text></Pressable>
        <Pressable style={[s.btnGhost, !undoStack.current.length && { opacity: 0.4 }]} onPress={undo}><Text style={s.btnGhostTxt}>↩ Отмена</Text></Pressable>
        <Pressable style={s.btnGhost} onPress={() => { setScreen('menu'); audio.playSfx('ui'); }}><Text style={s.btnGhostTxt}>Меню</Text></Pressable>
      </View>
      <Text style={s.hint}>Тяни поле мышью или пальцем — плитки едут в сторону жеста. Слияния подряд в окне {st.comboWindow} с дают комбо и множитель очков.</Text>

      <Modal transparent visible={!!overlay} animationType="fade">
        <View style={s.scrim}>
          <View style={s.card}>
            <Text style={[s.cardTitle, { color: overlay === 'win' ? T.accent : overlay === 'lose' ? T.bad : T.ink }]}>
              {overlay === 'win' ? '2048!' : overlay === 'lose' ? 'Ходов нет' : 'Пауза'}
            </Text>
            <Text style={s.cardText}>
              {overlay === 'win' ? 'Заветная плитка собрана. Можно идти к 4096.' : overlay === 'lose' ? 'Поле заполнено. Один ход можно откатить.' : 'Музыка играет, партия ждёт.'}
            </Text>
            <View style={s.cardRow}>
              {overlay === 'win' && <Pressable style={s.btn} onPress={() => { setKeepGoing(true); setOverlay(null); say('Бесконечный режим'); }}><Text style={s.btnTxt}>Продолжить</Text></Pressable>}
              {overlay === 'lose' && <Pressable style={s.btn} onPress={() => { setOverlay(null); undo(); }}><Text style={s.btnTxt}>↩ Отменить ход</Text></Pressable>}
              {overlay === 'pause' && <Pressable style={s.btn} onPress={() => setOverlay(null)}><Text style={s.btnTxt}>Продолжить</Text></Pressable>}
              <Pressable style={s.btnGhost} onPress={() => startGame()}><Text style={s.btnGhostTxt}>Заново</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => { setOverlay(null); setSettingsOpen(true); }}><Text style={s.btnGhostTxt}>Настройки</Text></Pressable>
              <Pressable style={s.btnGhost} onPress={() => { setOverlay(null); setScreen('menu'); }}><Text style={s.btnGhostTxt}>Меню</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal transparent visible={settingsOpen} animationType="fade">
        <View style={s.scrim}><View style={s.cardWide}><Text style={s.cardTitle}>Настройки</Text>{SettingsBody}</View></View>
      </Modal>
      {!!toast && <View style={s.toast}><Text style={s.toastTxt}>{toast}</Text></View>}
    </ScrollView>
  );
}

function Drift({ T }: any) {
  const vals = useRef(Array.from({ length: 6 }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) => Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 9000 + i * 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 9000 + i * 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ])));
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);
  const spots = [{ l: '6%', t: '12%', s: 54, v: 8 }, { l: '74%', t: '8%', s: 42, v: 32 }, { l: '82%', t: '58%', s: 60, v: 128 }, { l: '10%', t: '66%', s: 46, v: 64 }, { l: '46%', t: '82%', s: 38, v: 16 }, { l: '60%', t: '34%', s: 34, v: 2048 }];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {spots.map((p, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: p.l as any, top: p.t as any, width: p.s, height: p.s, borderRadius: 12, backgroundColor: T.ramp[p.v], opacity: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0.07, 0.2] }), transform: [{ translateY: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0, -46] }) }, { rotate: vals[i].interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '8deg'] }) }] }} />
      ))}
    </View>
  );
}

function Mosaic({ T }: any) {
  const vals = useRef(Array.from({ length: 16 }, () => new Animated.Value(1))).current;
  const [grid, setGrid] = useState<number[]>(() => Array.from({ length: 16 }, (_, i) => [2, 4, 8, 16, 32, 64, 128, 256][i % 8]));
  useEffect(() => {
    const id = setInterval(() => {
      setGrid(g => g.map(v => (Math.random() < 0.22 ? Math.min(v * 2, 2048) : Math.random() < 0.08 ? 2 : v)));
      vals.forEach((v, i) => { if (Math.random() < 0.3) { v.setValue(0.82); Animated.spring(v, { toValue: 1, friction: 4, useNativeDriver: true }).start(); } });
    }, 1500);
    return () => clearInterval(id);
  }, []);
  const c = 46;
  return (
    <View style={{ width: c * 4 + 12, height: c * 4 + 12, flexDirection: 'row', flexWrap: 'wrap', padding: 6, borderRadius: 16, backgroundColor: T.board, borderWidth: 1, borderColor: T.line, marginVertical: 18 }}>
      {grid.map((v, i) => (
        <Animated.View key={i} style={{ width: c, height: c, padding: 3, transform: [{ scale: vals[i] }] }}>
          <View style={{ flex: 1, borderRadius: 9, backgroundColor: T.ramp[v] || T.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: T.inkFor(v), fontWeight: '800', fontSize: 13 }}>{v}</Text>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = (T: any) => StyleSheet.create({
  scroll: { flex: 1, backgroundColor: T.bg },
  page: { alignItems: 'center', paddingTop: 20, paddingHorizontal: 16, paddingBottom: 40 },
  menuRoot: { flex: 1, backgroundColor: T.bg },
  menuPage: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 20, paddingBottom: 48 },
  logo: { color: T.accent, fontSize: 64, fontWeight: '800', textShadowColor: T.accent2, textShadowRadius: 18, textShadowOffset: { width: 0, height: 4 } },
  logoSm: { color: T.accent, fontSize: 30, fontWeight: '800', textShadowColor: T.accent2, textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  tag: { color: T.muted, fontSize: 13, textAlign: 'center', marginTop: 6, maxWidth: 320 },
  menuStats: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: W, marginBottom: 12, gap: 8, flexWrap: 'wrap' },
  box: { backgroundColor: T.surface, borderColor: T.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center', minWidth: 84 },
  lbl: { color: T.muted, fontSize: 9, letterSpacing: 1.4 },
  val: { color: T.accent, fontSize: 20, fontWeight: '700' },
  pop: { position: 'absolute', top: -15, color: T.good, fontWeight: '800', fontSize: 13 },
  iconBtn: { backgroundColor: T.surface, borderColor: T.line, borderWidth: 1, borderRadius: 12, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  iconTxt: { color: T.ink, fontSize: 16 },
  comboRow: { flexDirection: 'row', alignItems: 'center', gap: 10, width: W, marginBottom: 12 },
  comboTxt: { color: T.accent2, fontWeight: '800', fontSize: 15, letterSpacing: 1 },
  comboTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  comboFill: { height: 6, borderRadius: 3, backgroundColor: T.accent2 },
  board: { backgroundColor: T.board, borderRadius: 18, borderWidth: 1, borderColor: T.line, position: 'relative', overflow: 'hidden' },
  cell: { position: 'absolute', padding: 3 },
  cellIn: { flex: 1, backgroundColor: T.cell, borderRadius: 10 },
  tile: { position: 'absolute', left: 0, top: 0, padding: 3 },
  tileIn: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileTxt: { fontWeight: '800' },
  hintOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  hintArrow: { color: T.ink, fontSize: 64, fontWeight: '800' },
  controls: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 16, flexWrap: 'wrap', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' },
  rowLbl: { color: T.muted, fontSize: 10, letterSpacing: 1.3, textTransform: 'uppercase', marginRight: 4, width: 52 },
  chip: { borderColor: T.line, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: T.surface },
  chipTxt: { color: T.muted, fontSize: 12 },
  btn: { backgroundColor: T.accent, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  btnTxt: { color: '#20160a', fontWeight: '800', fontSize: 14 },
  btnBig: { backgroundColor: T.accent, borderRadius: 16, paddingHorizontal: 54, paddingVertical: 16, marginBottom: 12, shadowColor: T.accent, shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  btnBigTxt: { color: '#20160a', fontWeight: '800', fontSize: 19, letterSpacing: 1 },
  btnGhost: { borderColor: T.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, backgroundColor: T.surface },
  btnGhostWide: { borderColor: T.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 30, paddingVertical: 13, marginBottom: 10, backgroundColor: T.surface, minWidth: 240, alignItems: 'center' },
  btnGhostTxt: { color: T.ink, fontWeight: '600', fontSize: 14 },
  hint: { color: T.muted, fontSize: 12, marginTop: 16, textAlign: 'center', maxWidth: W, lineHeight: 18 },
  toast: { position: 'absolute', top: 14, alignSelf: 'center', backgroundColor: T.surface, borderColor: T.accent, borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
  toastTxt: { color: T.accent, fontWeight: '700', fontSize: 13 },
  scrim: { flex: 1, backgroundColor: 'rgba(4,3,8,0.8)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { backgroundColor: T.surface, borderColor: T.line, borderWidth: 1, borderRadius: 22, padding: 28, alignItems: 'center', maxWidth: 360 },
  cardWide: { backgroundColor: T.surface, borderColor: T.line, borderWidth: 1, borderRadius: 22, paddingTop: 20, width: Math.min(W + 20, 440), maxHeight: '86%' },
  cardTitle: { fontSize: 30, fontWeight: '800', marginBottom: 8, color: T.ink, textAlign: 'center' },
  cardText: { color: T.muted, fontSize: 14, textAlign: 'center', marginBottom: 18 },
  cardRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  setTitle: { color: T.accent, fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 10, marginTop: 6 },
});
`);

const out = join(G, 'assets', 'sounds');
mkdirSync(out, { recursive: true });
const RATE = 22050;
function encode(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.max(-1, Math.min(1, samples[i])) * 32767 | 0, i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
function render(dur, fn) {
  const n = Math.floor(dur * RATE); const buf = new Float64Array(n);
  fn(buf, n);
  const fade = Math.floor(RATE * 0.4);
  for (let i = 0; i < fade; i++) { const k = i / fade; buf[i] *= k; buf[n - 1 - i] *= k; }
  return encode(buf);
}
function note(buf, start, dur, freq, amp, harm) {
  const s0 = Math.floor(start * RATE), n = Math.floor(dur * RATE);
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.35) * Math.exp(-1.6 * t / dur);
    let v = Math.sin(2 * Math.PI * freq * t);
    if (harm) v += 0.3 * Math.sin(2 * Math.PI * freq * 2 * t) + 0.12 * Math.sin(2 * Math.PI * freq * 3 * t);
    buf[s0 + i] += v * env * amp;
  }
}
const menu = render(18, (buf) => {
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]];
  chords.forEach((c, i) => c.forEach(f => note(buf, i * 4.5, 5.2, f, 0.075, false)));
  const bells = [659.25, 587.33, 523.25, 440, 523.25, 587.33, 659.25, 783.99, 587.33, 523.25];
  bells.forEach((f, i) => note(buf, 0.9 + i * 1.7, 2.4, f, 0.055, true));
});
const game = render(16, (buf) => {
  const chords = [[196, 246.94, 293.66], [174.61, 220, 261.63], [164.81, 196, 246.94], [174.61, 220, 261.63]];
  chords.forEach((c, i) => c.forEach(f => note(buf, i * 4, 4.6, f, 0.06, false)));
  for (let b = 0; b < 16; b++) note(buf, b * 1.0, 0.7, b % 4 === 0 ? 98 : 82.41, 0.075, false);
  const mel = [440, 523.25, 587.33, 523.25, 392, 440, 523.25, 440, 349.23, 392, 440, 392, 329.63, 392, 440, 523.25];
  mel.forEach((f, i) => note(buf, i * 1.0 + 0.5, 1.1, f, 0.05, true));
});
writeFileSync(join(out, 'menu.wav'), menu);
writeFileSync(join(out, 'game.wav'), game);
writeFileSync(join(out, 'merge.wav'), render(0.3, buf => { note(buf, 0, 0.14, 300, 0.35, true); note(buf, 0.06, 0.2, 420, 0.25, true); }));
console.log('music: menu.wav, game.wav, merge.wav');
console.log('Готово: cd Game2048 && npx expo start --clear --port 8081');