# Kaya App

A kid-friendly installable web app (main device: iPad) where a child records
activities as points toward a present goal, and where a father manages goals,
points and records behind a PIN. English-word learning games are planned.

**Status:** Milestone 1 (the points tracker and father mode) is built. The word
quiz, the Christmas tree and the dress-up doll are still to come.

## Tech stack

- One Cloudflare Worker serving a React 19 + Vite single-page app and a Hono JSON API (`/api`)
- Cloudflare D1 (SQLite) through Drizzle ORM
- Cloudflare Access (one-time email code) in front of everything; father actions also need a PIN
- TypeScript (strict), zod, TanStack Query, React Router
- Vitest for tests, Playwright for end-to-end

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars     # local settings; ACCESS_BYPASS=1 skips the login locally
npm run db:migrate:local           # create the local database
npm run dev                        # start the app
```

Tests and checks:

```bash
npm test                # all unit tests
npm run typecheck
npm run build
```

`.dev.vars` is git-ignored. Never commit the father PIN, secrets or database exports.

## Documents

- [Product requirements](Kaya%20App%20-%20PRD.md)
- [Design system](design-system/README.md)
- [Implementation plan](docs/superpowers/plans/2026-12-11-kaya-app.md)
- [Deployment guide](docs/deploy.md)

## Licence

[MIT](LICENSE)

The quiz pictures include Microsoft Fluent Emoji (MIT), see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
