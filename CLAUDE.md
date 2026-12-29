# Fantasy Maps

An interactive map to keep open while reading a fantasy book. The README has the full idea, and the [project board](https://github.com/users/Forbrig/projects/1) has the plan. Tickets are GitHub issues.

## Working together

- Work on one ticket at a time. Read it first, and check every point in it before calling it done.
- Do only what the ticket asks. Put new ideas on the board instead of building them.
- Never delete or overwrite data, branches or files without asking.
- Explain things in short, plain words.
- For a new screen or a big change to one, design it in Figma and agree on it before coding.
- Try risky ideas on a small throwaway page first. Test pages are not the final design.

## Commits

- One commit per feature or fix.
- Write messages like `feat: Add the bookmarks panel`, `fix: ...` or `refactor: ...`.
- Vitor is the only author. Do not add Claude as author or co-author, and do not add "Generated with" lines.
- Show the commit and wait for Vitor's OK before pushing.
- Push straight to `main`. No pull requests.

## Before each commit

```bash
bun run lint
bun run typecheck
bun run test:unit
bun run build
```

`npm run` works too. Add tests in `tests/unit` for new logic.

## Code

- Next.js 15 (App Router), React 19, MapLibre GL, Zustand and SCSS modules.
- Colors, spacing, corners and text styles come from `src/styles/tokens.css`, which matches the Figma file "Fantasy Maps - Design System". Use `--color-*`, `--space-*`, `--radius-*` and `--text-*`. Never use the palette or fixed colors in a component.
- Every screen must work in light and dark, on desktop and on a phone.
- Keep it simple. Prefer the plain solution over the clever one, and split a file when it does more than one thing.
- Keep logic in `src/lib` as plain functions, and shared state in `src/lib/stores`.
- MapLibre breaks when map bounds reach exactly 180 degrees. Use the values from `src/lib/mapBounds.ts`.

## Decisions so far

- Readers search for places themselves, so spoilers are not a concern.
- Map uploads stay in the browser for now. Do not start on server uploads without Vitor's OK.
- Finished maps are drawn from shapes and names (`src/lib/drawnMap.ts`). The picture is only a reference, behind a button.
- Tracing a hand-drawn map runs in the browser. It suggests shapes, and the author approves, fixes or skips each one (#42).
