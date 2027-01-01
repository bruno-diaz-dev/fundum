# Working on Fundum

Fundum is a public, static learning site (Astro 7, strict TypeScript) that teaches DevOps in Spanish and English.
Read README.md first.

## Rules

- Talk to Bruno in Spanish. Code, commits, PRs and docs are in English. Learner-facing content is
  written in Spanish and translated to English in the same change; see Translating in the README.
- Do not push, open PRs, create the GitHub repository or deploy without Bruno's explicit approval.
- Run `npm run verify` before saying something works, and look at the pages in a browser for any UI change, in dark and
  light themes and at phone width.
- Keep the design calm and minimal: no clutter, no gradients or glows, nothing that looks AI-generated. Every page has
  one job.
- Content must be correct. Outputs match the versions in `testedWith`, every claim can be backed by the listed
  `sources`, and every command explains why it is used. When unsure of a real output, say so rather than invent it.
- Keep the lab engine pure (no DOM) and covered by tests. New lab features go into the schema, the engine and the tests
  together.
- Do not copy other learning sites' curricula, text or design. Build our own.

## Layout

- `src/content/` modules, lessons and labs (CC BY-SA 4.0)
- `src/content/en/` the English text of all of the above; `src/i18n/ui.ts` the interface text in both languages
- `src/schema/` Zod schemas for every kind of content
- `src/lib/lab/engine.ts` the lab engine; `src/lib/route.ts` builds the route from content
- `src/components/`, `src/layouts/`, `src/pages/` the site; `src/styles/` design tokens and base styles
- `tests/` engine tests and content tests that replay every lab

## Development

`astro dev --background` starts the dev server; manage it with `astro dev stop`, `astro dev status` and
`astro dev logs`. Astro docs: https://docs.astro.build
