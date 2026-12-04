import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const G = join(root, 'Game2048');

// ---------- wav: мягкие аккорды, без арпеджио ----------
const RATE = 22050;
function pad(chords, hold) {
  const DUR = chords.length * hold;
  const L = Math.floor(DUR * RATE);
  const buf = new Float64Array(L);
  chords.forEach((ch, ci) => {
    const start = Math.floor(ci * hold * RATE);
    const len = Math.floor(hold * RATE);
    for (let i = 0; i < len; i++) {
      const g = Math.min(1, i / (0.8 * RATE)) * Math.min(1, (len - i) / (0.8 * RATE));
      let v = 0;
      for (const f of ch) {
        v += Math.sin(2 * Math.PI * f * i / RATE) * 0.05;
        v += Math.sin(2 * Math.PI * f * 2 * i / RATE) * 0.012;
      }
      const idx = start + i;
      if (idx < L) buf[idx] += v * g;
    }
  });
  const data = Buffer.alloc(L * 2);
  for (let i = 0; i < L; i++) data.writeInt16LE(Math.max(-1, Math.min(1, buf[i])) * 32767 | 0, i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
const CH = [[110, 174.61, 220], [174.61, 220, 261.63], [130.81, 196, 261.63], [98, 146.83, 196]];
const out = join(G, 'assets', 'sounds');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'menu.wav'), pad(CH, 6));   // медленная, сонная — меню
writeFileSync(join(out, 'game.wav'), pad(CH, 4));   // чуть живее — игра
console.log('menu.wav + game.wav written');

// ---------- патч App.tsx ----------
const appPath = join(G, 'App.tsx');
let code = readFileSync(appPath, 'utf8');

const start = code.indexOf('function useAudioEngine() {');
const end = code.indexOf('const CUBES = [');
if (start < 0 || end < 0) { console.log('ERROR: маркеры не найдены'); process.exit(1); }

const newEngine = `function useAudioEngine() {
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

`;
code = code.slice(0, start) + newEngine + code.slice(end);

const scrLine = "  const [screen, setScreen] = useState<'menu' | 'game'>('menu');";
if (code.includes(scrLine) && !code.includes('au.setTrack(screen)')) {
  code = code.replace(scrLine, scrLine + "\n  useEffect(() => { au.setTrack(screen); }, [screen]);");
}
writeFileSync(appPath, code, 'utf8');
console.log('App.tsx patched, size:', code.length);
console.log('Дальше: cd Game2048 && npx expo start --clear --port 8081');