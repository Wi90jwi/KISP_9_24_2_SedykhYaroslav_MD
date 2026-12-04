import { useCallback, useRef } from 'react';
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
