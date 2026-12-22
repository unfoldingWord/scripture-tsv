# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`uw-scripture-tsv` is a published React component library (RCL) from unfoldingWord for creating and editing TSV resources keyed to scripture references (translation notes, translation words, etc.). It came out of `translation-helps-rcl`, which could display and edit TSV rows but could not add, delete or move them. It is consumed by other unfoldingWord apps, so the public API in `src/index.ts` is a compatibility surface.

## Commands

pnpm is the package manager (`pnpm-lock.yaml`).

- `pnpm install`: install dependencies
- `pnpm dev`: Vite sandbox; renders whatever is in `src/App.tsx` (edit it freely to try code)
- `pnpm test`: Vitest (watch mode by default; `pnpm vitest run` for a single pass)
- Single test file: `pnpm vitest run src/core/tsvDataActions.test.ts`
- Single test by name: `pnpm vitest run -t "addTsvRow"`
- `pnpm check` / `pnpm type-check`: `tsc` type check
- `pnpm lint`: ESLint with `--max-warnings 0` (note: the `--ext js,jsx` flag means `.ts/.tsx` files are not linted)
- `pnpm build`: `vite build` (ES + CJS bundles in `dist/`) then `tsc` (emits `.d.ts` only; `emitDeclarationOnly`)
- `pnpm storybook`: Storybook on port 6006; stories are `.mdx` files in `src/stories/`

Tests use `describe`/`it`/`expect` as globals without importing from `vitest`, and `tsconfig.json` includes `jest` types. There is no `vitest.config` and `vite.config.ts` has no `test` block.

Formatting (Prettier): no semicolons, single quotes, 2-space indent, `trailingComma: es5`, `arrowParens: avoid`.

## Architecture

The entry point `src/index.ts` re-exports three layers:

- **`src/types/TsvTypes.ts`**: the core data model. A `ScriptureTSV` is a nested object `{ [chapter]: { [verse]: TSVRow[] } }` with string keys. A `TSVRow` always has `Reference` and `ID` plus arbitrary extra columns. Chapter keys can be `front`; verse keys can be `intro`, `front`, or ranges.
- **`src/core/`**: framework-agnostic logic plus one hook.
  - `tsvDataActions.ts`: pure, immutable operations (`addTsvRow`, `deleteTsvRow`, `updateTsvRow`, `moveTsvRow`) that `cloneDeep` the input and return a new `ScriptureTSV`. They throw if the input fails `isValidScriptureTSV`. `tsvsObjectToFileString` flattens the object back to TSV text with the `tsv` parser.
  - `scriptureTsvValidation.ts`: shape guards for `ScriptureTSV` and `TSVRow`. A valid row needs a parseable `Reference` (checked against `bookId` via `bible-reference-rcl` unless it contains `front`/`intro`), an `ID` matching `/^[A-Za-z][A-Za-z0-9]{3}$/`, and **string values in every other column**.
  - `flattenTsvObject.ts`: turns a `ScriptureTSV` into an ordered `TSVRow[]` (sorting chapters and verses).
  - `tsvRowUtils.ts`: ID generation (4-char IDs that start with a letter, unique within the TSV), `rowGenerate` (build a blank or templated new row), and column-value frequency indexes used for filter dropdowns.
  - `hooks/useTsvData.ts`: holds a `ScriptureTSV` in React state, scoped to a default chapter/verse/itemIndex, and wraps the actions as `onTsvAdd/Delete/Edit/MoveBefore/MoveAfter`. Only `onTsvEdit` calls the consumer's `setContent` with the serialized file string; the other handlers return the new object and leave persistence to the caller.
  - `markdownToHTML.ts`: `marked` + `DOMPurify`.
  - `core/index.ts` exports `tsvDataActions` and `tsvRowUtils` as **namespaces** (`export * as`), not as individual named exports.
- **`src/libs/`**: MUI UI features, one folder per feature (`AddRow/`, `DeleteRow/`), each with `components/`, optional `hooks/`, an `index.ts` barrel, and a `*Sandbox.tsx` demo used by the Storybook `.mdx` stories.

### Reference ranges

Rows that span several verses are duplicated into each verse's array and tagged with `_referenceRange` (a `ReferenceRangeTag` like `js3o_1:2-5`). `tsvsObjectToFileString` removes duplicates by tag before serializing, and strips helper fields (`Chapter`, `Verse`, `Book`, `markdown`, `_referenceRange`) from the first row so the `tsv` parser, which takes columns from the first row, doesn't emit them as columns. `addTsvRow` still has a TODO for reference-range handling.

### Build and packaging

`vite.config.ts` builds in library mode and marks **all** `dependencies` and `devDependencies` as external, so nothing from `package.json` is bundled. React, MUI, Emotion, `bible-reference-range` and `bible-reference-rcl` are peer dependencies. Only `dist/` is published (`files` in `package.json`).

## Conventions

- Branch names follow `feature-<github_username>-<FeatureName>` (from README).
- Sample fixtures for tests and sandboxes live in `src/assets/` (`titusTsvs.ts`, `tsvsObject*.json`).
