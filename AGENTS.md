# AGENTS.md

Instructions for working on BattleRoyalSimulator, a React, TypeScript, and Vite application. Use the Node.js version in `.nvmrc` and run commands from the repository root.

## Project layout

- `src/pages/` and `src/components/` contain the setup and match interfaces. Styles live in `src/styles/`.
- `src/gameSimulation.ts` runs matches, `src/worldConfig.ts` validates preset data, and `src/playerDetails.ts` handles roster defaults and autofill.
- `public/game_engines/manifest.json` lists the selectable presets. Keep preset IDs and event and item IDs stable so their translations continue to resolve.
- `src/locales/en/` and `src/locales/it/` contain the supported translations. Add UI text in both languages and keep interpolation placeholders consistent. Put engine-specific match text under `pages.match.<engine_id>`. Keep shared timeline and navigation labels under `pages.match`.
- `tests/gameSimulation.test.mjs` covers simulation behavior and preset translation coverage.

## Working in this repository

- Inspect the active branch and working tree before editing. Work on the current feature branch for requested local changes. Preserve unrelated edits and keep the diff focused on the request.
- Proceed with routine implementation decisions within the requested scope. Ask when an unresolved choice materially changes behavior or scope.
- Validate external data at the point it enters the app. Preserve behavior for supported inputs and avoid unrelated refactors.
- Write code, documentation, and GitHub artifacts in English. Use the target language in translation files.
- Keep local changes uncommitted unless the user asks for a commit. Obtain explicit authorization before changing branches, taking destructive actions, or making GitHub or deployment changes.

## Verification

Run the checks relevant to the change.

- `npm run build` checks TypeScript and creates the production build.
- `npm run lint` runs ESLint.
- `node --test tests/gameSimulation.test.mjs` runs the simulation and translation tests using Node.js.
- For UI changes, use `npm run dev` and exercise the affected behavior in the browser when available.
- For documentation-only changes, review the diff and verify paths, commands, and links against the repository.

Review the final diff and report which checks ran, including any failures or verification limits.
