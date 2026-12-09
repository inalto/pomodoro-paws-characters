# The tools

Plain Node.js (20 or newer), ES modules, one dependency. Nothing here needs a browser, a build
step or the network.

| Command | Script | What it does |
| --- | --- | --- |
| `npm run validate` | `validate.mjs` | checks every folder in `characters/`; with `-- <id>` one of them; with `-- <path>` any folder that holds the two files |
| `npm run bundle` | `bundle.mjs` | writes `bundles/<id>.pkc.json` and `bundles/index.json` |
| `npm run preview` | `preview.mjs` | writes `previews/<id>.svg`, `previews/<id>.sheet.svg` and the gallery block of the two READMEs |
| `npm run build` | | `bundle`, then `preview` |
| `npm run check` | `check.mjs` | fails when anything `build` would write differs from what is committed |
| `npm run new -- <id>` | `new.mjs` | copies `characters/_template/` to `characters/<id>/` and fills in the manifest |
| `npm test` | `tests/*.test.mjs` | the tests, with `node --test` |

`bundle` and `preview` write nothing while a character is not valid. The starter in
`characters/_template/` is validated like a character, and never published.

## How it is put together

```
lib/xml.mjs            the XML parser (saxes) wrapped into a small element tree
lib/palette.mjs        port of the app's src/characters/palette.ts
lib/pkc.mjs            port of the app's validator (validate.ts) and sanitizer (engine.ts)
lib/repo-rules.mjs     what this repository asks on top: ids, licence, author, folder, minimums
lib/bundle-format.mjs  the .pkc.json file: { "pkc": 1, "manifest": {…}, "svg": "…" }
lib/render.mjs         a character in one state, with one set of variants and colours, as static SVG
lib/preview.mjs        the portrait and the contact sheet
lib/generate.mjs       everything "build" writes and "check" compares
lib/scaffold.mjs       what "new" does
lib/cli.mjs            how problems are printed
```

A character goes through two layers of checks:

1. **PKC v1**, in `lib/pkc.mjs`: the rules of the format, exactly as the app applies them when
   someone imports a character. Same rules, same order, same messages.
2. **The repository rules**, in `lib/repo-rules.mjs`: everything in
   [CONTRIBUTING.md](../CONTRIBUTING.md) that goes beyond the format. A rule is written in
   CONTRIBUTING only if it is enforced here, and the other way round.

## Staying in step with the app

`lib/pkc.mjs` and `lib/palette.mjs` are **ports**: the app's TypeScript, rewritten for Node
without a DOM. The source of truth is the app:

- `src/characters/validate.ts`: `validateCharacter`
- `src/characters/engine.ts`: `sanitizeSvg`, `isUnsafeAttribute`, `isAllowedElement`, the
  constants (`PKC_ALLOWED_ELEMENTS`, `PKC_ALLOWED_FUNCTIONS`, `PKC_MAX_BYTES`, …)
- `src/characters/palette.ts`: slots, derived shades, `NAME_RE`

A port can drift, so `tests/parity.test.mjs` compares the two whenever the app's repository is
on the same machine. It transpiles the app's sources to a temporary folder (with the app's own
`typescript`, and with the app's own `jsdom` as the DOM), then runs both sides on every
character of this repository and on every fixture of the tests (about 170 good and bad
characters), and requires:

- the same list of problems from the two validators, word for word;
- the same tree out of the two sanitizers;
- the same constants, the same verdict on a table of attribute values, the same derived
  colours.

It looks for the app in `$PKC_APP_REPO`, then in `..`, then in `../pomodoro-paws`, and the
app must have its dependencies installed. Otherwise the test is **skipped**, and says so in
capital letters: this is what happens in CI, where only this repository is checked out.

**When the format changes in the app**: check out both repositories side by side, run
`npm test` here, and port the differences the parity test reports into `lib/pkc.mjs` (and
into the fixtures, if a rule was added). Do this before publishing characters that rely on
the change.

## The XML parser

The app reads a character with the browser's `DOMParser` in `image/svg+xml` mode: a strict,
namespace-aware XML parser. Node has none built in, so one dependency is needed, and it has
to be strict in the same way: a file the browser would refuse must be refused here too.

The choice is [`saxes`](https://www.npmjs.com/package/saxes) 6.0.0:

- it is a strict XML 1.0 parser with namespace support, which reports every well-formedness
  error instead of recovering from it;
- it is the parser inside `jsdom`, which is what the app's own test-suite uses as its
  `DOMParser`: the validator is exercised against the same parser in both repositories;
- it is small, has one dependency (`xmlchars`), no install scripts and no native code;
- it does not load DTDs or external entities, and it knows only the five predefined entities,
  so there is nothing to expand (and this repository refuses a `<!DOCTYPE>` anyway).

What to know about it: it is stable but quiet (the last release is some years old). It is
used through `lib/xml.mjs` only, which is about 150 lines: replacing it means rewriting that
file, and the parity test tells whether the replacement behaves the same. The alternative
considered was `@xmldom/xmldom`: actively maintained, but lenient by default (it recovers
from errors a browser rejects), larger, and a DOM this code does not need.

The version is pinned exactly in `package.json` and locked with integrity hashes in
`package-lock.json`. CI installs with `npm ci --ignore-scripts`.

## Previews without a browser

`previews/<id>.svg` and `previews/<id>.sheet.svg` are made by `lib/render.mjs`, which applies
to the drawing what the app's engine applies at run time: it shows the parts of one state,
the chosen option of each variant group, and paints each slot (and its derived shades) with
real colours. The result is a static SVG with no `data-pk-*` hooks left.

They are SVG rather than PNG on purpose: generating them needs no browser, they are identical
on every machine (so `check` can compare them byte for byte), and a reviewer can read their
diff. What they cannot show is movement: for that, load the bundle in the app.

Every character goes through the sanitizer before it is rendered, and text from a manifest is
escaped wherever it is written (the previews, the READMEs, the terminal, the CI annotations).

## Generated files

`bundles/`, `previews/` and the block between the `gallery:start` and `gallery:end` markers
in `README.md` and `README.it.md` are generated, committed, and checked:

- generation is deterministic: characters in id order, LF line endings, no dates;
- `bundles/index.json` lists, for each character, `id`, `name`, `kind`, `author`, `license`,
  the paths of the bundle, the portrait and the sheet, and the size and SHA-256 of the bundle;
- `npm run check` (and CI) fails when a file is missing, out of date, or left over from a
  character that is gone.

## Tests

```
tests/fixtures.mjs          one good character, and one bad one for every rule of the format
tests/pkc.test.mjs          the format: every fixture gives the problem it should
tests/sanitizer.test.mjs    what the sanitizer strips and what it leaves
tests/repo-rules.test.mjs   every rule of the repository, on folders in the temp directory
tests/render.test.mjs       states, variants, colours, ids, previews
tests/generate.test.mjs     bundles, index, galleries, the freshness check, "new"
tests/cli.test.mjs          the commands, run as a contributor runs them
tests/characters.test.mjs   the characters that are actually in this repository
tests/parity.test.mjs       this code against the app (see above)
```

Tests never write inside the repository: they work in the system's temporary directory and
clean up after themselves.

## Safety notes for maintainers

- The tools only **read** a character's two files as text. Nothing in `characters/` is ever
  executed, imported or passed to a shell.
- The validator reads at most 1 MB of a file, refuses links and anything that is not a
  regular file, and prints what it found with control characters escaped, so a file cannot
  forge terminal output or CI annotations.
- The workflow runs on `pull_request` (never `pull_request_target`), with a read-only token
  and no secrets. A pull request from a fork can change `tools/` or the workflow itself and
  that code will run in CI, but with nothing to steal and nothing it can write to. Such a
  pull request is a code change: CI points it out, and it is reviewed as code.
