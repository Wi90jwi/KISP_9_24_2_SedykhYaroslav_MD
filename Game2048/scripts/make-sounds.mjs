import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'sounds');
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
const files = {
  'slide.wav': [{ f: 180, d: 0.09, a: 0.2 }],
  'spawn.wav': [{ f: 520, d: 0.07, a: 0.18 }],
  'merge.wav': [{ f: 300, d: 0.12, a: 0.35 }, { f: 420, d: 0.16, a: 0.25 }],
  'win.wav': [523, 659, 784, 1046].map(f => ({ f, d: 0.22, a: 0.35 })),
  'lose.wav': [{ f: 160, d: 0.3, a: 0.3 }, { f: 110, d: 0.4, a: 0.3 }],
};
for (const [name, segs] of Object.entries(files)) { writeFileSync(join(out, name), wav(segs)); console.log('OK', name); }