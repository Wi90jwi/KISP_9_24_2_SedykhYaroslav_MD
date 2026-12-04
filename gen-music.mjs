import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'Game2048', 'assets', 'sounds');
mkdirSync(out, { recursive: true });
const RATE = 22050, DUR = 16, X = 1;
const L = Math.floor(DUR * RATE), F = Math.floor(X * RATE);
const buf = new Float64Array(L);
const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]];
const arp = [440, 523.25, 659.25, 783.99, 659.25, 523.25, 440, 392];
for (let i = 0; i < L; i++) {
  const t = i / RATE;
  const ch = chords[Math.floor(t / 4) % 4];
  let v = 0;
  for (const f of ch) v += Math.sin(2 * Math.PI * f * t) * 0.05 + Math.sin(2 * Math.PI * f * 2 * t) * 0.015;
  const step = Math.floor(t / 0.25), ts = t - step * 0.25;
  const f = arp[step % 8];
  v += Math.sin(2 * Math.PI * f * ts) * Math.exp(-6 * ts) * 0.10;
  buf[i] = v;
}
const N = L - F;
const data = Buffer.alloc(N * 2);
for (let i = 0; i < N; i++) {
  let v = buf[i];
  if (i < F) { const w = i / F; v = buf[i] * w + buf[L - F + i] * (1 - w); }
  data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, i * 2);
}
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
h.write('data', 36); h.writeUInt32LE(data.length, 40);
writeFileSync(join(out, 'music.wav'), Buffer.concat([h, data]));
console.log('music.wav written (original 16s loop)');