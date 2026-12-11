# Kaya App

Kid-friendly PWA (main device: iPad) for recording activity points toward a goal and learning English words.

## Read first

- Product requirements: [Kaya App - PRD.md](Kaya%20App%20-%20PRD.md)
- Design system (Winter theme, tokens, components): [design-system/README.md](design-system/README.md)
- Implementation plan: [docs/superpowers/plans/2026-12-11-kaya-app.md](docs/superpowers/plans/2026-12-11-kaya-app.md)

## Progress tracking

The implementation plan is the only progress tracker. Tick each step's checkbox when done and commit the ticks in the same commit as the task's code. No GitHub Issues or milestones.

## Standing rules

- This repository is public. Never commit the father PIN, secrets (`.dev.vars`, `.env*`), database exports, or personal details about the child or family.
- Components use only semantic design tokens (`--color-*`, `--space-*`, …), never hex codes or `--winter-*` palette variables.
- Third-party assets (e.g. Fluent Emoji) need their licence notice in `THIRD_PARTY_NOTICES.md`.
