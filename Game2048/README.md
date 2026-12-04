# 2048 — Ember Edition (Expo, blank template)

Без expo-router: один экран App.tsx, модули в game/, единственный доп. пакет expo-audio.

## Запуск
cd Game2048
npx expo start --clear --port 8081
Браузер: w. Телефон: QR через Expo Go (тот же Wi-Fi).

## Управление
Свайп, экранные стрелки, ←↑↓→ / WASD (web). R — новая игра, U — отмена, M — звук.

## Возможности
Поле 4/5/6, три темпа, отмена до 20 ходов, рекорд (localStorage на web), оверлеи победы/поражения,
бесконечный режим после 2048, частицы и тряска, звук: WebAudio на web, один wav + playbackRate нативно.

## Структура
game/core.ts — логика; game/theme.ts — палитра; game/storage.ts — рекорд; game/sound.ts — звук;
App.tsx — экран; assets/sounds/merge.wav — единственный звуковой ассет.
