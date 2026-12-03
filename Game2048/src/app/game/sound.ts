import { useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { useAudioPlayer } from 'expo-audio';

const SRC = {
  slide: require('@/assets/sounds/slide.wav'),
  spawn: require('@/assets/sounds/spawn.wav'),
  merge: require('@/assets/sounds/merge.wav'),
  win: require('@/assets/sounds/win.wav'),
  lose: require('@/assets/sounds/lose.wav'),
};
export type SoundName = keyof typeof SRC;

export function useGameSound() {
  const slide = useAudioPlayer(SRC.slide);
  const spawn = useAudioPlayer(SRC.spawn);
  const merge = useAudioPlayer(SRC.merge);
  const win = useAudioPlayer(SRC.win);
  const lose = useAudioPlayer(SRC.lose);
  const players = { slide, spawn, merge, win, lose };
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
    try { const p = players[name]; p.seekTo(0); p.play(); } catch {}
  }, [slide, spawn, merge, win, lose]);
  const setMuted = useCallback((m: boolean) => {
    muted.current = m;
    Object.values(players).forEach(p => { try { p.volume = m ? 0 : 1; } catch {} });
  }, [slide, spawn, merge, win, lose]);
  return { play, setMuted };
}