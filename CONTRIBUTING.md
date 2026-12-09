# Contributing a character

**English** · [Italiano](CONTRIBUTING.it.md)

Thank you for wanting to add a companion to Pomodoro Paws. This page is the whole deal: what
to send, what is checked by a machine, what is checked by a person, and what you agree to.

If you only want to *suggest* a character for someone else to draw, open a
[character request](../../issues/new?template=character-request.yml) instead.

Contents: [In short](#in-short) · [What you agree to](#what-you-agree-to) ·
[Set up](#set-up) · [The folder](#the-folder) · [The id](#the-id) ·
[The manifest](#the-manifest) · [The drawing](#the-drawing) · [The quality bar](#the-quality-bar) ·
[Check it yourself](#check-it-yourself) · [Open the pull request](#open-the-pull-request) ·
[How review works](#how-review-works) · [After the merge](#after-the-merge)

## In short

- One character per pull request, in one folder: `characters/<id>/` with exactly two files,
  `character.svg` and `manifest.json`.
- It is **your own original work**, and you publish it under **CC BY 4.0** with your name in
  `"author"`.
- `npm run validate` passes, `npm run build` has been run, and the generated files are in the
  pull request.
- It is charming at 240 px and still readable at 64 px.

How to draw a character and tag it for the app is explained step by step in the app's
repository:

- the authoring guide: [docs/guide/creating-characters.en.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creating-characters.en.md)
  (in Italian: [creare-personaggi.it.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creare-personaggi.it.md));
- the format, PKC v1, with every attribute and every validation rule:
  [docs/character-format.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/character-format.md).

This page does not repeat them. It says what is asked of a character *in this repository*.

## What you agree to

By opening a pull request with a character you state that:

1. **You made it.** The drawing is your own original work, or you hold every right needed to
   publish it under the licence below.
2. **It copies nobody.** It is not traced, redrawn or adapted from somebody else's character,
   mascot, logo, emoji set, sticker pack, game or film, and it does not depict a trademarked
   or otherwise recognisable character, a brand, or a real person. Drawing "a fox" is fine;
   drawing *that* fox is not.
3. **Tools did not decide for you.** If you used a generative tool, you may still contribute
   the result only when you are entitled to license it under CC BY 4.0, it does not reproduce
   someone else's work, and you say so in the pull request. Output you have no rights to
   license does not belong here.
4. **It is friendly.** Nothing hateful, sexual, violent, political or meant to mock a group or
   a person. The app is used at work and at school, by people of every age.
5. **You license it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).**
   Everybody may use, share and adapt your character, also commercially, as long as they
   credit you. You keep the copyright. The licence cannot be revoked for copies already out
   there. The credit is the name in `"author"`: it is shown in the app's credits and in the
   gallery, so choose the name you want to be known by (a nickname is fine).

If you contribute changes to the tools instead, they are licensed [MIT](LICENSE) like the rest
of the code.

## Set up

You need [Node.js](https://nodejs.org) 20 or newer and Git.

```sh
git clone https://github.com/<you>/pomodoro-paws-characters.git
cd pomodoro-paws-characters
npm ci
npm run new -- my-character --name "My character" --author "Your name" --kind animal
```

`npm run new` copies the starter from `characters/_template/` into `characters/my-character/`
and fills in the manifest. The result already passes every check: from there on you replace
its shapes with yours. Do not edit `_template` itself.

## The folder

```
characters/<id>/
  character.svg    the drawing: one SVG with data-pk-* attributes
  manifest.json    name, author, licence, the colours and shapes a user can change
```

- Exactly these two files, as regular files. No previews, no sources, no notes, no
  sub-folders, no links. (Keep your `.afdesign`, `.fig` or Inkscape sources for yourself.)
- Both are UTF-8 text without a byte-order mark. Line endings do not matter: Git stores them
  as LF.
- `character.svg` is at most **60 KB** (61 440 bytes: the app's own limit), `manifest.json`
  at most **8 KB**, and the bundle built from the two, `bundles/<id>.pkc.json`, at most
  **80 KB**. A hand-drawn character is usually 10 to 20 KB.

## The id

The id is the folder name, the `"id"` in the manifest and the name of the files people
download, so it has to be safe everywhere:

- lower-case letters `a-z`, digits `0-9` and single dashes `-` between words; it starts with a
  letter and does not end with a dash: `hedgehog`, `red-panda`, `owl2`;
- 2 to 32 characters;
- the same in the folder name and in `manifest.json`;
- unique in this repository;
- not one of the characters that ship with the app: `cat`, `dog`, `bunny`, `fox`, `bear`,
  `penguin`, `cactus`, `sprout`, `sunflower`, `tomato`;
- not a reserved name: `template`, `index`, and the names Windows keeps for devices (`con`,
  `prn`, `aux`, `nul`, `com0`…`com9`, `lpt0`…`lpt9`).

You can draw another cat, of course: give it its own id (`tabby-cat`, `sleepy-cat`).

## The manifest

```json
{
  "pkc": 1,
  "id": "my-character",
  "name": "My character",
  "kind": "animal",
  "author": "Your name",
  "license": "CC-BY-4.0",
  "colors": [
    { "slot": "body", "label": "Body", "default": "#9fd3c7", "presets": ["#9fd3c7", "#f6c1a8"] }
  ],
  "variants": []
}
```

On top of what the format asks:

- `"license"` is exactly `"CC-BY-4.0"`.
- `"author"` is filled in with a real credit: not empty, not `Your name`, `TODO`, `Anonymous`
  or the like.
- Only the fields of the format: `pkc`, `id`, `name`, `kind`, `author`, `license`, `colors`
  (`slot`, `label`, `default`, `presets`) and `variants` (`group`, `label`, `default`,
  `options` with `id` and `label`). An unknown field is an error, so a typo cannot hide.
- `name`, `author` and every `label` are one line of plain text, at most 60 characters, with
  no space at either end and no control or invisible characters.
- **At least one colour slot.** The app accepts a character with none; here every character
  can be recoloured.
- Variant groups are optional, as in the app (when you add one it needs at least two options,
  and every option must exist in the drawing). Two or three groups make a character much more
  fun to customise.

**Language.** The app shows `name` and the labels exactly as you write them. The characters
that ship with the app use Italian; here Italian and English are both welcome. Write them in
the language you know best, short and plain ("Ears", "Tail", "Scarf").

## The drawing

Your SVG must be valid PKC v1: the same rules the app applies, checked by the same code (see
[tools/README.md](tools/README.md)). The ones people trip over most often:

- the root is `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" data-pk="1">`;
- only vector shapes: `g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`,
  `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `use`, `symbol`,
  `title`, `desc`. No `<text>` (convert it to paths), no `<image>`, no `<style>`, no filters,
  no `<script>`, no `<foreignObject>`, no SMIL animation, no editor-private elements (save as
  *Plain SVG* from Inkscape);
- nothing that reaches outside the file: no event handlers, no external `href` or `url(...)`,
  no `data:` or `javascript:`, no `@import`, and in attributes only the CSS functions the
  format lists;
- **at least one eye that tracks**: a `data-pk-eye` with a `data-pk-pupil` inside. Plants too;
- every colour slot of the manifest is used in the drawing, and every element tied to a slot
  also has a plain colour of its own, so the file looks right when opened alone;
- parts that are not in the default idle look (other variants, other states) carry
  `display="none"`.

And the rules of this repository:

- **What is reviewed is what runs.** The app cleans every character before showing it. Here a
  file must pass through that cleaner *unchanged*: if it would strip anything, the file is
  rejected, so nobody has to wonder what a character looks like after cleaning.
- No `<!DOCTYPE>` and no processing instructions (`<?xml-stylesheet …?>` and the like). The
  XML declaration `<?xml version="1.0"?>` is fine.
- **Every timer state looks different from idle.** `focus`, `break` and `done` each need at
  least one element tagged with `data-pk-state` that appears, or goes away, in that state: a
  prop, an expression, a pose. (The app only asks this of its own built-in characters.)

## The quality bar

A machine cannot tell whether a character is good. A reviewer looks at
`previews/<id>.sheet.svg` and at the character in the app, and asks:

- **Does it read at 64 px?** That is its size in the character list; the shape thumbnails are
  48 px. Big simple shapes, a big head, big eyes with a white highlight, strokes of 3 to 4
  units, nothing thin.
- **Were all four states considered?** `idle` is a calm pose. `focus`, `break` and `done`
  each tell a tiny story (at work, resting, celebrating), and the props do not cover the face.
- **Do the eyes track well?** The pupils stay inside the eyes when looking at any corner
  (`data-pk-eye-range` is about *eye radius − pupil radius*), and the blink squashes the whole
  eye.
- **Do the colours hold?** Every preset, and a very dark and a very light choice, still give a
  readable face: draw outlines with `<slot>-dark` and face lines with `<slot>-ink`. Fixed
  colours work on a light and on a dark background.
- **Do the shapes combine?** Every option of every variant group looks right with every
  option of the others.
- **Is it in the family?** Soft, rounded, friendly: at home next to the others in the gallery,
  without imitating any of them.
- **Is it original?** See [What you agree to](#what-you-agree-to).

## Check it yourself

```sh
npm run validate -- my-character   # the format and the repository rules, with one line per problem
npm run build                      # writes bundles/, previews/ and the galleries in the READMEs
npm run check                      # fails if the generated files are not up to date
npm test                           # the tests of the tools (you need them only if you change tools/)
```

Then **look at it**:

- open `previews/my-character.sheet.svg` in a browser: sizes, states, every variant option,
  other colours, light and dark backgrounds;
- load `bundles/my-character.pkc.json` in the app (Personalizza → Aggiungi personaggio) and
  watch it breathe, blink, follow the pointer and go through a whole Pomodoro. The previews
  are still pictures; only the app shows the movement.

The checks only read your two files. Nothing inside a character folder is ever executed.

## Open the pull request

- One character per pull request.
- Commit your folder **and** what `npm run build` generated for it:

  ```
  characters/my-character/character.svg
  characters/my-character/manifest.json
  bundles/my-character.pkc.json
  bundles/index.json
  previews/my-character.svg
  previews/my-character.sheet.svg
  README.md, README.it.md        (only the gallery block changes)
  ```

- Do not touch anything else in the same pull request. Changes to `tools/`, `.github/` or the
  documents are welcome, but separately: they are reviewed as code.
- Fill in the checklist of the pull request template, including the originality and licence
  statement.
- If another character was merged while yours was waiting and Git reports a conflict in
  `bundles/index.json` or in a README, merge `main` into your branch and run `npm run build`
  again: the generated files rewrite themselves.

## How review works

1. **Automatic checks** run on every pull request: the tests, `npm run validate` and
   `npm run check`. They run without any secret and with read-only access, and they never
   execute a character. A red check comes with the list of problems, one per line, in the log
   and next to the file.
2. **A maintainer looks at it**: the two files (an SVG is text, and it is read), the preview
   sheet, the character running in the app, and the [quality bar](#the-quality-bar). They may
   ask for changes, or suggest them. Small fixes (a label, a colour) may be pushed to your
   branch directly if you allow edits from maintainers.
3. **Merge.** Once the checks are green and a maintainer approves, the character is merged and
   appears in the gallery. There is no fixed schedule: this is a volunteer project.

A character can be declined: when it is not original, when it is not friendly, when it is too
close to one that is already here, or when it does not reach the quality bar after a round or
two of feedback. A decline is about the drawing, never about you.

## After the merge

- **Fixes and improvements** to a character come from its author, or from someone else with
  the author's agreement in the pull request. (CC BY 4.0 lets anyone publish an adaptation;
  doing it here, under the same id, takes the author's yes. Under a new id and with credit to
  the original author, an adaptation is a new character.)
- **Do not rename** the id, the colour slots, the variant groups or their options once a
  character is published: people's saved customisations refer to them. Adding a slot, a group
  or an option is fine.
- **Want your character removed?** Open an issue: it will be taken out of the repository.
  Copies already downloaded keep their licence.
- **Think a character copies something?** Open an issue, or write to the maintainers
  privately if you prefer. A character that turns out not to be original is removed.
