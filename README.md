# Worthly

AI destekli akıllı alışveriş danışmanı. İlk sürüm; Expo Router, React Native, Supabase, Zustand ve Gemini destekli Edge Function kullanır.

## Geliştirme

```bash
npm install
cp .env.example .env
npm start
```

`.env` dosyasında yalnızca Supabase publishable URL ve key bulunmalıdır. Gemini API anahtarı yalnızca Supabase Edge Function secret'ında tutulmalıdır.

## Kontroller

```bash
npx tsc --noEmit
npx expo export --platform web
```
