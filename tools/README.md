# The tools

Plain Node.js (20 or newer), ES modules, one dependency. Nothing here needs a build step or
the network, and only `play` needs a browser, to look at the page it writes.

The tools speak English, in the app's spelling (*color*): the validator's messages are the
app's own, word for word, and the rest of the output follows them, the preview sheets
included. The documents of the repository are in English and Italian and write *colour*.

| Command | Script | What it does |
| --- | --- | --- |
| `npm run validate` | `validate.mjs` | checks every folder in `characters/`; with `-- <id>` one of them; with `-- <path>` any folder that holds the two files |
| `npm run bundle` | `bundle.mjs` | writes `bundles/<id>.pkc.json` and `bundles/index.json` |
| `npm run preview` | `preview.mjs` | writes `previews/<id>.svg`, `previews/<id>.sheet.svg` and the gallery block of the two READMEs |
| `npm run build` | | `bundle`, then `preview` |
| `npm run check` | `check.mjs` | fails when a character is not valid, or when anything `build` would write differs from what is committed |
| `npm run play -- <id>` | `play.mjs` | writes `play/<id>.html` (ignored by Git): the character moving as in the app; also takes a path |
| `npm run new -- <id> --author "…"` | `new.mjs` | copies `characters/_template/` to `characters/<id>/` and fills in the manifest; `--name`, `--kind animal\|plant`, `--lang it\|en` |
| `npm test` | `tests/*.test.mjs` | the tests, with `node --test` |

`bundle` and `preview` write nothing while a character is not valid, and `check` compares
nothing: it prints the validation problems and stops, so the files of a character that is
being fixed are never reported as left over.

The starter in `characters/_template/` is validated like a character, and never published.
Its `"author"` is the placeholder `Il tuo nome`, which is refused in every other folder: a copy
made by hand cannot credit anybody by accident. `new` refuses the placeholders the validator
refuses, replaces the starter's "do not edit this copy" comment with one for the new owner,
and leaves a folder that passes `validate` as it is.

## How it is put together

```
lib/xml.mjs            the XML parser (saxes) wrapped into a small element tree
lib/palette.mjs        port of the app's src/characters/palette.ts
lib/pkc.mjs            port of the app's validator (validate.ts) and sanitizer (engine.ts)
lib/repo-rules.mjs     what this repository asks on top: ids, licence, author, folder, minimums
lib/bundle-format.mjs  the .pkc.json file: { "pkc": 1, "manifest": {…}, "svg": "…" }
lib/render.mjs         a character in one state, with one set of variants and colours, as static SVG;
                       also the pupils at the limit of their range and the eyes in mid-blink
lib/preview.mjs        the portrait and the contact sheet
lib/generate.mjs       everything "build" writes and "check" compares
lib/engine-css.mjs     port of the engine's stylesheet (ENGINE_CSS in the app's engine.ts)
lib/play.mjs           the page "play" writes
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

- `src/characters/validate.ts`: `validateCharacter`, with `drawnElementCount` (at most 2000
  drawn elements, every `<use>` copy and every redrawn clip or mask counted, a reference that
  leads back to itself or more than 256 levels of nesting refused)
- `src/characters/engine.ts`: `sanitizeSvg`, `isUnsafeAttribute`, `isAllowedElement`, the
  constants (`PKC_ALLOWED_ELEMENTS`, `PKC_ALLOWED_FUNCTIONS`, `PKC_MAX_BYTES`,
  `PKC_MAX_DRAWN_ELEMENTS`, …)
- `src/characters/palette.ts`: slots, derived shades, `NAME_RE`
- `src/characters/engine.ts`, `ENGINE_CSS`: ported to `lib/engine-css.mjs` for `play`
- `src/characters/transfer.ts`: the import behind *Personalizza → Aggiungi personaggio*. It is
  not ported. What it refuses on top of the validator is a rule of `lib/repo-rules.mjs`, and
  every limit here is within its own:
  - the names `constructor` and `prototype` (and `__proto__`, which the name rule already
    excludes) as id, slot, group or option;
  - the words `<!DOCTYPE` and `<!ENTITY` anywhere in the text, comments included;
  - control characters (line breaks too) and the bidirectional embeddings, overrides and
    isolates (U+202A–U+202E, U+2066–U+2069) in the name, the author, the licence and every
    label; here the invisible characters are refused as well, and the texts stop at 60
    characters (the app's limit is 200, the id's 64 against 32 here);
  - 80 KB for the `.pkc.json` bundle, which the app applies to the two loose files together
    too; here the `character.svg` alone is held to the app's 60 KB, so a drawing full of
    quotes (each one doubled in JSON) can still make a bundle that is too big;
  - the app drops comments, processing instructions and CDATA sections from the drawing it
    stores. Here processing instructions and CDATA are an error, as is anything else the
    sanitizer would strip; comments are allowed, because they are free documentation

A port can drift, so `tests/parity.test.mjs` compares the two whenever the app's repository is
on the same machine. It transpiles the app's sources to a temporary folder (with the app's own
`typescript`, and with the app's own `jsdom` as the DOM), then runs both sides on every
character of this repository and on every fixture of the tests (about 190 good and bad
characters, among them one for every rule that limits what is drawn), and requires:

- the same list of problems from the two validators, word for word;
- the same drawn-element count, number for number, including `Infinity` for a reference that
  leads back to itself and `NaN` for nesting that is too deep;
- the same tree out of the two sanitizers, and the same removal of comments, processing
  instructions and CDATA sections (the text the app stores has none of them);
- the same constants, the same verdict on a table of attribute values, the same derived
  colours;
- the same stylesheet in `lib/engine-css.mjs` and in the engine;
- the same ids in `BUNDLED_IDS` and in the app's `src/characters/`;
- and, when the app has `src/characters/transfer.ts`: the app's own import accepts every
  bundle published here and the two loose files of every character, stores the drawing with
  nothing stripped, writes a bundle in the same form, and what it refuses on top of the
  validator (reserved names, `DOCTYPE` and `ENTITY`, control and bidirectional characters,
  the 80 KB bundle, the ids of the ten built-in characters) is refused here too. Beyond that,
  the test runs `checkCharacter` on every fixture and every character and fails if the app says
  no where this repository says yes. (The app lists its built-in characters with Vite's
  `import.meta.glob`; for this test that list is empty.)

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

The sheet has one row for each question of the quality bar in CONTRIBUTING: the sizes the app
uses (220, 88, 64 and 48 px) on light and dark, the four states, every option of every variant
group, *Combinations* (the k-th non-default option of every group together, so each
non-default option appears next to non-default options of the others), *Other colors* (the
first and the last preset of every slot, on the default look, on the four states and on the
non-default shapes, so a slot used only by a prop or by an optional shape is shown recoloured
too), and *Eyes*: the pupils at the limit of `data-pk-eye-range` in eight directions, placed
by the engine's own rule, and the blink at its narrowest. The eyes are shown in a close-up
when the pupils can be located from plain attributes (`cx`/`cy`, or `x`/`y`/`width`/`height`,
with no transformed group above them), otherwise on the whole character.

They are SVG rather than PNG on purpose: generating them needs no browser, they are identical
on every machine (so `check` can compare them byte for byte), and a reviewer can read their
diff. What they cannot show is movement: for that there is `play`, and the app.

Every character goes through the sanitizer before it is rendered, and text from a manifest is
escaped wherever it is written (the previews, the READMEs, the terminal, the CI annotations).

## Movement without the app

`npm run play -- <id>` writes one HTML page with the character inline (through the sanitizer),
the engine's stylesheet from `lib/engine-css.mjs`, and a script of about 150 lines that does
what the engine does at run time: it shows the parts of the chosen state and shapes, sets the
colours as custom properties, eases the pupils towards the pointer inside each eye's range,
and blinks every few seconds. The page loads nothing from the network, and text from the
manifest is escaped wherever it goes. It exists so that a contributor can check movement
without opening the app.

It is a rehearsal, not the reference. The stylesheet is kept equal to the app's by the parity
test; the script is written for the page, and the timing numbers the engine keeps private
(blink interval, eye easing) are copied by hand into `lib/engine-css.mjs`. When the engine's
behaviour changes, update both.

## Generated files

`bundles/`, `previews/` and the block between the `gallery:start` and `gallery:end` markers
in `README.md` and `README.it.md` are generated, committed, and checked:

- generation is deterministic: characters in id order, LF line endings, no dates;
- `bundles/index.json` lists, for each character, `id`, `name`, `kind`, `author`, `license`,
  the paths of the bundle, the portrait and the sheet, and the size and SHA-256 of the bundle;
- `npm run check` (and CI) fails when a character is not valid, or when a file is missing, out
  of date, or left over from a character that is gone.

## Tests

```
tests/fixtures.mjs          one good character, one bad one for every rule of the format, and the cases the app's import adds
tests/pkc.test.mjs          the format: every fixture gives the problem it should
tests/sanitizer.test.mjs    what the sanitizer strips and what it leaves
tests/repo-rules.test.mjs   every rule of the repository, on folders in the temp directory
tests/render.test.mjs       states, variants, colours, ids, previews
tests/generate.test.mjs     bundles, index, galleries, the freshness check
tests/scaffold.test.mjs     "new", the starter (author, eye range), what "check" reports
tests/sheet.test.mjs        gaze, blink, combinations, the rows of the sheet, the page of "play"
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
