import { mkdirSync, writeFileSync, readFileSync, rmSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const G = join(root, 'Game2048');
const out = join(G, 'assets', 'sounds');
mkdirSync(out, { recursive: true });
const RATE = 22050;
function wav(segs, dur) {
  const L = Math.floor(dur * RATE);
  const buf = new Float64Array(L);
  if (segs.chords) {
    const arp = [440, 523.25, 659.25, 783.99, 659.25, 523.25, 440, 392];
    for (let i = 0; i < L; i++) {
      const t = i / RATE;
      const ch = segs.chords[Math.floor(t / 4) % 4];
      let v = 0;
      for (const f of ch) v += Math.sin(2 * Math.PI * f * t) * 0.05 + Math.sin(2 * Math.PI * f * 2 * t) * 0.015;
      const st = Math.floor(t / 0.25), ts = t - st * 0.25;
      v += Math.sin(2 * Math.PI * arp[st % 8] * ts) * Math.exp(-6 * ts) * 0.10;
      buf[i] = v;
    }
    const F = RATE, N = L - F;
    const data = Buffer.alloc(N * 2);
    for (let i = 0; i < N; i++) {
      let v = buf[i];
      if (i < F) { const w = i / F; v = buf[i] * w + buf[L - F + i] * (1 - w); }
      data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, i * 2);
    }
    return hdr(data);
  }
  let o = 0; const data = Buffer.alloc(L * 2);
  for (const s of segs) {
    const n = Math.floor(s.d * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE, env = Math.min(1, t / 0.01) * Math.exp(-3 * t / s.d);
      const v = Math.sin(2 * Math.PI * s.f * t) * env * s.a;
      data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, o); o += 2;
    }
  }
  return hdr(data);
}
function hdr(data) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
writeFileSync(join(out, 'merge.wav'), wav([{ f: 300, d: 0.12, a: 0.35 }, { f: 420, d: 0.16, a: 0.25 }], 0.3));
writeFileSync(join(out, 'music.wav'), wav({ chords: [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]] }, 16));
console.log('wavs ok');

const appPath = join(G, 'App.tsx');
let code = readFileSync(appPath, 'utf8');
console.log('App.tsx size:', statSync(appPath).size);
if (statSync(appPath).size < 20000) console.log('WARNING: App.tsx выглядит обрезанным — вставь полный код заново и сохрани (Ctrl+S)');
code = code.replace(
  "import { useAudioPlayer } from 'expo-audio';",
  "let useAudioPlayer: any = () => null;\ntry { useAudioPlayer = require('expo-audio').useAudioPlayer; } catch {}"
);
code = code.replace(
  "const sfx = useAudioPlayer(Platform.OS === 'web' ? null : require('./assets/sounds/merge.wav'));",
  "let sfxSrc: any = null; try { sfxSrc = require('./assets/sounds/merge.wav'); } catch {}\n  const sfx = useAudioPlayer(Platform.OS === 'web' ? null : sfxSrc);"
);
code = code.replace(
  "const music = useAudioPlayer(Platform.OS === 'web' ? null : require('./assets/sounds/music.wav'));",
  "let musicSrc: any = null; try { musicSrc = require('./assets/sounds/music.wav'); } catch {}\n  const music = useAudioPlayer(Platform.OS === 'web' ? null : musicSrc);"
);
writeFileSync(appPath, code, 'utf8');
console.log('audio guards applied');

rmSync(join(G, '.expo'), { recursive: true, force: true });
rmSync(join(G, 'node_modules', '.cache'), { recursive: true, force: true });
try { execSync('taskkill /F /IM node.exe', { stdio: 'ignore' }); } catch {}
console.log('caches cleared, node killed');
console.log('Дальше: cd Game2048 && npx expo start --clear --port 8081');