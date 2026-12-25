# Contributing

Thank you for helping. Open an issue first for anything larger than a fix, so we can agree on the approach.

## Before you open a pull request

```
npm run check
```

This checks types and style and runs the tests. No server is needed: the database tests run the migrations in memory. The same check runs on GitHub for every pull request.

## Conventions

- Keep files in `src/app/` thin. Screens live in `src/features/`.
- Put rules in `src/domain/` as plain functions, and test them.
- Store metric values and UTC timestamps. Convert only for display, in `src/domain/units.ts` and `src/domain/dates.ts`.
- Never edit a migration that has been released. Add a new one.
- A new table needs row level security and a test that a stranger cannot read it.
- Wrap every text in `t()` and add it to `src/i18n/cs.ts` and `src/i18n/sk.ts`; the type check fails when one is missing. Use `count()` for a number with a noun. Never call either at the top of a file, or the text will not follow a change of language.
- Install packages with `npx expo install`, which picks versions that fit the Expo SDK.

## A new language

Copy `src/i18n/sk.ts`, translate it, and add the language to `Language`, `LANGUAGES` and `MESSAGES` in `src/i18n/index.ts` and to every entry of `plurals.ts`. The compiler points at what is left.

## Medical content

Alerts in `src/domain/insights.ts` are read by tired, worried parents. A change to a threshold or its wording needs a link to a published guideline in the pull request. Say what was logged and whom to call; never suggest a diagnosis or a dose. The same goes for the numbers in `src/domain/emergency.ts`: a change needs a link to the page of the operator.

## Private data

Never put a real child's data in an issue, a test or a screenshot. Report security problems privately to the maintainers, not in a public issue.
