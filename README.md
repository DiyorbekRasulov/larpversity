# Larpversity

A Duolingo-style app for learning computer science, from your first "what is a variable?" to the pointer and memory questions quant firms ask in interviews.

Runs on the web, iOS and Android from one TypeScript codebase.

## Tech stack

- [Expo](https://expo.dev) and React Native with Expo Router (web, iOS, Android)
- [Supabase](https://supabase.com) for auth and Postgres
- Jest and React Native Testing Library
- GitHub Actions for lint, type checks, tests and a web build on every push

## Getting started

You need Node.js 22 or newer.

```bash
npm install
npm run web      # open in the browser
npm start        # scan the QR code with Expo Go on your phone
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run web` | Start the app in a browser |
| `npm start` | Start the dev server for Expo Go |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm test` | Run the tests |
| `npm run build:web` | Export a static web build to `dist/` |
