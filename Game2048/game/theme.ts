export type ThemeKey = 'ember' | 'lagoon' | 'orchard';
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
