import { useCallback, useEffect, useRef } from 'react';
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
