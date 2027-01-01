# Fundum

A guided DevOps learning path in Spanish and English, from Linux to Kubernetes. Every lesson explains **why** a tool exists before
showing how to use it, and every topic ends in a lab: a simulated terminal with a real failure to find, and hints that
point the way without giving the command.

## How it works

- **Content** lives in `src/content/`: `modules.yaml` lists the route, lessons are Markdown in
  `lessons/<module>/<slug>.md`, and labs are YAML in `labs/<module>/<slug>.yaml`. The folder is the module, so an item
  can never claim a module it is not in.
- **Schemas** in `src/schema/` validate everything at build time. A lab whose command has no `why`, whose example would
  be taken by another command, whose finding nothing reveals, or whose solution does not solve it, fails the build.
- **The lab engine** in `src/lib/lab/engine.ts` is pure TypeScript with no DOM: it takes a lab, a state and an input, and
  returns the next state. The page and the tests use the same engine.
- **Languages**: Spanish is the original and lives at the root; English lives under `/en/` with the same slugs. One click
  in the top bar switches, stays on the same page and is remembered (`fundum:lang`), so every later link opens in that
  language. Interface text is in `src/i18n/ui.ts`.
- **Progress** is stored only in the browser (`localStorage`), and is the same in both languages. There are no accounts, no analytics and no backend.

## Development

```sh
npm ci
npm run dev        # http://localhost:4321
npm run verify     # formatting, types and schemas, tests, build
```

`npm test` runs the engine tests and, for every lab, replays its solution, runs each command's example and checks that
unrelated commands get the "unhelpful" answer.

## Translating

Every module, lesson and lab needs its English text in `src/content/en/`, under the same path. A missing one fails the
build and the tests.

- A translation holds **only text**. Order, minutes, versions and sources come from the Spanish file.
- A lesson keeps the same sections, lists, tables and code blocks, line by line. Names made up for an example, such as
  `practica`, are translated; real output is not.
- A lab lists the text of each finding and command by id. Commands and outputs are never copied: what a made-up program
  prints in Spanish is replaced through `outputText`.

## Writing a lab

1. Create `src/content/labs/<module>/<slug>.yaml` and give it an `order` inside its module.
2. Each command has `match` (regular expressions, matched against the whole input), an `example`, its `output` and a
   `why`. Put stricter commands first: the first match wins.
3. Give each finding a `guide`: the question it answers, some help, and the commands that reach it, in order. Labs open
   in guided mode, which shows one question at a time; challenge mode shows every finding and the hints instead. A lab
   that closes a module can start there with `opensIn: challenge`.
4. Use `after` for output that changes once something is found, and `requires` with `blocked` and `blockedWhy` for
   commands that fail until a previous step is done. When the same input should reveal something new later, as `status`
   does after a first fix, write a second command with `given` and put it before the original.
5. Answer reasonable mistakes too, such as a missing `sudo` or the wrong path, with the real error and a `why`. Anything
   else typed with a tool the lab uses gets a note about how it is written, and never counts as unhelpful.
6. Teach before you ask: every command in the solution and the guides must appear in an earlier lesson, or the tests fail.
7. Run `npm test`. The schema tells you exactly which reference is broken.

Outputs are written to match the versions in `testedWith`. Generating them from real containers in CI is on the
roadmap.

## Publishing

Every push to `main` that passes CI is published to https://fundum.pages.dev by the `deploy` job in
`.github/workflows/ci.yml`. It needs two repository secrets: `CLOUDFLARE_API_TOKEN`, limited to editing Cloudflare Pages,
and `CLOUDFLARE_ACCOUNT_ID`. Do not run `wrangler` inside this repository: its autoconfig adds a server adapter, and
Fundum is a static site.

## Known notes

`npm audit` reports advisories in `css-what` and `domutils`, pulled in by `svgo` through Astro. They only run at build
time on this repository's own SVG files and do not reach the published site.

## License

Code: MIT, see [LICENSE](LICENSE). Content in `src/content/`: CC BY-SA 4.0, see
[src/content/LICENSE.md](src/content/LICENSE.md).
