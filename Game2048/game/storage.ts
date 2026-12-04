import { Platform } from 'react-native';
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
