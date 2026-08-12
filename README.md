# 🪿 Goose KDS — Design System & Prototype

A **Kitchen Display System** for **TenFore Grill — "The Turn"**, built as a React
component library on **MUI (Material UI) + Emotion**. It ships two front doors that
**share one source of truth** (`src/kds/**`) — so an edit to a component or a theme token
updates both at once.

## 🌐 Live

| | Link | What it is |
|---|---|---|
| **Design system** | **https://jg-tenfore.github.io/goose-kds/** | Storybook — foundations, components, and KDS screens in isolation |
| **Standalone prototype** | **https://jg-tenfore.github.io/goose-kds/app/** | The living KDS app: Home → Live Service Rush · Board (Open/Completed) |

The headline **Live Service Rush** compresses a shotgun-start lunch push into 60 seconds,
playing eight real kitchen edge cases in time order: **rush burst, live aging
(active → warning → late), priority bump, large coursed order, allergy alert,
order-changed-after-firing, cancellation (forced acknowledge), and recall.**

- **Engine:** Vite + React 19 + TypeScript
- **Components:** [MUI Material UI](https://mui.com/material-ui/) (v9) + MUI X (Data Grid, Date Pickers), styled with Emotion
- **Docs/showcase:** Storybook 10 (Vite builder) — addons: a11y, docs, vitest, MCP, Chromatic

## Getting started

```bash
npm install
npm run dev          # standalone KDS app (Vite) → http://localhost:5173
npm run storybook    # Storybook (design system)  → http://localhost:6006
```

Both read the same `src/kds` components, so you can develop against either.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server for the standalone KDS app |
| `npm run build` | Type-check + build the app (base `/`) |
| `npm run build:app` | Build the app for GitHub Pages (base `/goose-kds/app/`) |
| `npm run storybook` | Storybook dev server |
| `npm run build-storybook` | Static Storybook → `storybook-static/` |
| `npm run lint` | oxlint |

## Architecture — one source of truth

```
src/
├── kds/               # THE design system: KDS components, theme, types, fixtures
│   ├── components/     # KdsAppShell, KdsBoard, KdsTicketCard, KdsTopBar, …
│   ├── ingestion/      # KdsChangeTicketCard, KdsCancelledTicketCard, …
│   ├── live/           # LiveServiceRush + the 60s simulation model
│   ├── theme.ts        # createKdsTheme() — dark/light KDS theme
│   └── fixtures.ts     # seed ticket feed (TenFore Grill · The Turn)
├── app/               # StandaloneApp — Home + hash-routed views (consumes src/kds)
├── showcase/          # Storybook stories for every component + KDS screen
├── stories/           # Introduction.mdx (Getting Started)
├── theme/             # base MUI theme + KDS status-token augmentation
├── App.tsx / main.tsx # app entry (boots the KDS dark theme)
.storybook/            # Storybook config (react-vite) + themed preview
.github/workflows/     # deploy Storybook (root) + app (/app) to GitHub Pages
```

Because `src/app/**` and `src/showcase/**` both import from `src/kds/**`, the **app and
Storybook stay in lockstep** — no duplication, no syncing.

## Customizing

KDS theming lives in **[`src/kds/theme.ts`](src/kds/theme.ts)** (built on the base
[`src/theme/theme.ts`](src/theme/theme.ts)). Everything renders inside
`<ThemeProvider theme={createKdsTheme(mode)}>`, so a token change flows to every surface.

- **Global tokens:** `palette`, `typography`, `shape`.
- **Per-component:** `components.MuiButton.styleOverrides` / `defaultProps`, etc.
- **KDS status tokens:** `palette.status.*` — ticket-urgency colors (normal / warning /
  late / recalled / priority), added via TypeScript module augmentation and shown in
  **Storybook → Foundations → Colors**.

## Deploying

Pushing to `main` runs [`.github/workflows/deploy-storybook.yml`](.github/workflows/deploy-storybook.yml),
which builds **both** and assembles one GitHub Pages site:

- **Storybook** at the root → `https://jg-tenfore.github.io/goose-kds/`
- **The KDS app** under `/app` → `https://jg-tenfore.github.io/goose-kds/app/`

**One-time setup:** repo → **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

---

Project context, scope, and schedule live in the companion folder `../schedule-summer2026/`.
