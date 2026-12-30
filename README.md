# stint

**Live app:** [https://stint-habit-tracker.pages.dev](https://stint-habit-tracker.pages.dev) ([deployment](https://7b9ccdfe.stint-habit-tracker.pages.dev))

![stint launch demo](docs/stint-launch.gif)

> **Full 1080p60 Video (with audio):** [Download `stint-launch.mp4`](https://raw.githubusercontent.com/nandancreate/Habit-tracker/main/docs/stint-launch.mp4) · Remotion source in [`launch-video/`](launch-video/)

![stint preview](docs/stint-preview.png)

A calm, local-first habit tracker built with React and Vite, deployed as a static app on Cloudflare Pages.

## Local-first features

- **100% client-side & private:** All habits, check-ins, and profile settings stay in your browser (`localStorage`) with zero backend API calls, no sign-in required, and bundled self-hosted fonts (`@fontsource/newsreader`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono`).
- **Storage durability net:** Requests browser persistent storage (`navigator.storage.persist()`), monitors storage risk, and surfaces backup nudges when needed.
- **JSON & URL hash backups:** Export and restore validated JSON backups (merge or replace), or generate/import `#stint=v1:` snapshot hash links with schema and integrity checks.
- **Shareable momentum card:** Generate a Warm Paper or Warm Ink progress card (`4:5` or `16:9`) or copy plain-text stats with privacy toggles (habit names and today's mark hidden by default).

## Commands

```sh
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Build the production static bundle to `dist/` |
| `npm run test:all` | Run unit, UI integration, privacy/durability, and share-card test suites |

## Deploy to Cloudflare Pages

```sh
npm run build
npx wrangler pages deploy dist --project-name stint-habit-tracker --branch main
```
