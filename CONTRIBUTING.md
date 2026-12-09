# Contributing a character

**English** · [Italiano](CONTRIBUTING.it.md)

Thank you for wanting to add a companion to Pomodoro Paws. This page is the whole deal: what
to send, what is checked by a machine, what is checked by a person, and what you agree to.

If you only want to *suggest* a character for someone else to draw, open a
[character request](../../issues/new?template=character-request.yml) instead.

Contents: [In short](#in-short) · [What you agree to](#what-you-agree-to) ·
[Set up](#set-up) · [The folder](#the-folder) · [The id](#the-id) ·
[The manifest](#the-manifest) · [The drawing](#the-drawing) · [The quality bar](#the-quality-bar) ·
[Check it yourself](#check-it-yourself) · [See it move](#see-it-move) · [Open the pull request](#open-the-pull-request) ·
[How review works](#how-review-works) · [After the merge](#after-the-merge)

## In short

- One character per pull request, in one folder: `characters/<id>/` with exactly two files,
  `character.svg` and `manifest.json`.
- It is **your own original work**, and you publish it under **CC BY 4.0** with your name in
  `"author"`.
- `npm run validate` passes, `npm run build` has been run, and the generated files are in the
  pull request.
- It is charming at 220 px and still readable at 64 px.

How to draw a character and tag it for the app is explained step by step in the app's
repository:

- the authoring guide: [docs/guide/creating-characters.en.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creating-characters.en.md)
  (in Italian: [creare-personaggi.it.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creare-personaggi.it.md));
- the format, PKC v1, with every attribute and every validation rule:
  [docs/character-format.en.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/character-format.en.md)
  (in Italian: [character-format.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/character-format.md)).

This page does not repeat them. It says what is asked of a character *in this repository*.

The tools speak English, in the app's spelling: their messages and the words on the preview
sheet say *color*, these pages say *colour*. They mean the same thing.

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
npm run new -- my-character --name "My character" --author "Ada Verdi" --kind animal
```

Put your own id, name and credit in place of `my-character`, `My character` and `Ada Verdi`.
Without `--author` the name in your Git configuration is used; a placeholder such as
`Your name` is refused. Add `--lang en` to get the starter's label in English ("Body" instead
of "Corpo").

`npm run new` copies the starter from `characters/_template/` into `characters/my-character/`
and fills in the manifest. The result already passes every check: from there on you replace
its shapes with yours. The starter holds one colour slot (`body`), two eyes with a pupil and a
blink, closed eyes for the break, brows for focus, a floating sparkle for done, and a
breathing loop.

Always start with `npm run new`, and do not edit `_template` itself. If you copy the folder
by hand instead, the copy is not valid until you change its `"id"` and put your name in
`"author"` (the starter's author is a placeholder on purpose).

The app's repository has a `_template` too, in `src/characters/_template/`. It is **not the
same file**: it carries the app's MIT licence and has no reaction to focus and done, so a
character started from it fails the checks here until it gets `"license": "CC-BY-4.0"` and
those two reactions. Start from the one in this repository.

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
  **80 KB**. A character is usually 8 to 20 KB: the two published here are about 11 KB each,
  written by hand; the same drawing saved from an editor as *Plain SVG* weighs somewhat more.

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
- not a reserved name: `template`, `index`, `constructor`, `prototype`, and the names Windows
  keeps for devices (`con`, `prn`, `aux`, `nul`, `com0`…`com9`, `lpt0`…`lpt9`).

You can draw another cat, of course: give it its own id (`tabby-cat`, `sleepy-cat`).

## The manifest

```json
{
  "pkc": 1,
  "id": "my-character",
  "name": "My character",
  "kind": "animal",
  "author": "Ada Verdi",
  "license": "CC-BY-4.0",
  "colors": [
    { "slot": "body", "label": "Body", "default": "#9fd3c7", "presets": ["#9fd3c7", "#f6c1a8"] }
  ],
  "variants": []
}
```

On top of what the format asks:

- `"license"` is exactly `"CC-BY-4.0"`.
- `"author"` is filled in with a real credit: not empty, not `Your name`, `Il tuo nome`,
  `TODO`, `Anonymous` or the like. `npm run new` refuses the same names, in the same words.
- A colour slot, a variant group or an option is not called `constructor` or `prototype`: the
  app refuses those names when a character is added.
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

**Kind.** `kind` has two values. `"plant"` is for plants and fungi, anything that grows where
it stands. `"animal"` is for everything else: animals, imaginary creatures, objects with a
face. A mushroom is a `plant`, a ghost or a teapot is an `animal`. The drawing rules are the
same for both, eyes included. In the app the kind is shown when somebody adds the character
(*Tipo*) and splits the ten built-in characters into *Animali* and *Piante*; every added
character, yours included, is listed under *Aggiunti* (Added) whatever its kind.

**Language.** The format has one text for `name` and for each `label`, and the app shows it
exactly as you write it, whatever language its interface is in. The ten built-in characters
and the starter are in Italian, and Italian is what we suggest, for consistency; English is
accepted too. Use one language for the whole manifest, and keep the texts short and plain
("Orecchie", "Coda", "Sciarpa"; or "Ears", "Tail", "Scarf").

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
- **at most 2000 drawn elements**, counting every copy a `<use>` makes (copies of copies
  included) and a `clipPath` or `mask` again for every element that uses it; no reference that
  leads back to itself, and no more than 256 levels of elements inside one another. A
  character of this kind draws well under 200;
- **at least one eye that tracks**: a `data-pk-eye` with a `data-pk-pupil` inside. Plants too;
- every colour slot of the manifest is used in the drawing, and every element tied to a slot
  also has a plain colour of its own, so the file looks right when opened alone;
- parts that are not in the default idle look (other variants, other states) carry
  `display="none"`.

And the rules of this repository:

- **What is reviewed is what runs.** The app cleans every character before showing it. Here a
  file must pass through that cleaner *unchanged*: if it would strip anything, the file is
  rejected, so nobody has to wonder what a character looks like after cleaning.
- No `<!DOCTYPE>`, no processing instructions (`<?xml-stylesheet …?>` and the like) and no
  CDATA sections (`<![CDATA[…]]>`): the app drops them. The XML declaration
  `<?xml version="1.0"?>` is fine, and so are comments: the app drops those too, so they never
  reach a user, but they are welcome in the file you review. The words `<!DOCTYPE` and
  `<!ENTITY` must not appear anywhere in the file, not even inside a comment: the app looks
  for them in the raw text and refuses the file.
- **Every timer state looks different from idle.** `focus`, `break` and `done` each need at
  least one element tagged with `data-pk-state` that appears, or goes away, in that state: a
  prop, an expression, a pose. (The app only asks this of its own built-in characters.)

## The quality bar

A machine cannot tell whether a character is good. A reviewer looks at
`previews/<id>.sheet.svg` and at the character moving, and asks the questions below. The name
in brackets is the row of the sheet that answers each one.

- **Does it read at 64 px?** The app shows a character at 220 px in the *Personalizza* preview
  and at 200 px on the timer page, at 64 px in the character list and at 48 px in the shape
  thumbnails. Big simple shapes, a big head, big eyes with a white highlight, strokes of 3 to
  4 units, nothing thin. (*Default*)
- **Were all four states considered?** `idle` is a calm pose. `focus`, `break` and `done`
  each tell a tiny story (at work, resting, celebrating), and the props do not cover the face.
  (*States*)
- **Do the eyes track well?** The pupils stay inside the eyes when looking at any side and any
  corner, and the blink squashes the whole eye. The rule for `data-pk-eye-range` is:
  **range = radius of the eye − half the width of its outline − radius of the pupil**, once
  across and once up and down when the eye is not round. The starter's eye has a radius of 14
  across and 16 up and down, an outline 3 wide and a pupil of radius 9, so its range is
  `3.5 5.5`. (*Eyes*: the pupils at
  the limit of their range in eight directions, in a close-up, and the eyes in mid-blink)
- **Do the colours hold?** Every preset, and a very dark and a very light choice, still give a
  readable face: draw outlines with `<slot>-dark` and face lines with `<slot>-ink`. Fixed
  colours work on a light and on a dark background. Props and optional shapes have colours
  too. (*Other colors*, *Other colors: states*, *Other colors: shapes*; the page of
  `npm run play` adds a very dark and a very light swatch to every slot)
- **Do the shapes combine?** Every option of every variant group looks right with every
  option of the others. (One row per group, then *Combinations*, which puts the non-default
  options of all the groups together; for a pair the sheet does not show, use `npm run play`)
- **Is it in the family?** Soft, rounded, friendly: at home next to the others in the gallery,
  without imitating any of them.
- **Is it original?** See [What you agree to](#what-you-agree-to).

## Check it yourself

```sh
npm run validate -- my-character   # the format and the repository rules, with one line per problem
npm run build                      # writes bundles/, previews/ and the galleries in the READMEs
npm run check                      # fails if a character is not valid or a generated file is not up to date
npm run play -- my-character       # writes play/my-character.html: the character, moving
npm test                           # the tests of the tools (you need them only if you change tools/)
```

`npm run check` validates first. While a character is not valid it prints the same problems
as `validate` and stops there: fix them, then run `npm run build`.

Then **look at it**: open `previews/my-character.sheet.svg` in a browser. It shows the sizes
the app uses on a light and on a dark background, the four states, every option of every
variant group, the non-default options together, other colours (on the states and on the
optional shapes too), and the eyes at the limit of their range and in mid-blink.

The checks only read your two files. Nothing inside a character folder is ever executed.

## See it move

The previews are still pictures. There are two ways to see a character alive, and the first
needs nothing but this repository.

1. **`npm run play -- my-character`** writes `play/my-character.html`, one page that loads
   nothing from the network. Open it in a browser: the character breathes and runs its other
   loops, blinks, and follows your pointer with its eyes, and buttons switch the four states,
   every shape, every preset (plus a very dark and a very light colour), the sizes and the
   background. The page uses the app engine's own stylesheet and the same rules as the app.
   The `play/` folder is ignored by Git: do not commit it.
2. **In the app.** Open Pomodoro Paws, go to **Personalizza** (the app's interface is in
   Italian) and press **Aggiungi personaggio** (Add character). Choose
   `bundles/my-character.pkc.json`, or the two loose files `character.svg` and `manifest.json`
   together. The app checks the character and shows it with its name, kind, author and
   licence: press **Aggiungi**. It joins the group **Aggiunti**, where you pick it. Under
   **Anteprima**, the switch **Cosa sta facendo** shows it *In attesa* (idle), *Al lavoro*
   (focus), *In pausa* (break) and *Festeggia* (done). Then let it go through a whole
   Pomodoro. If the app refuses it, it lists the problems, the same lines as
   `npm run validate`, and saves nothing. Adding the same id again offers **Sostituisci**
   (Replace), so you can keep drawing and re-adding. The app keeps at most 24 added
   characters; a small **×** on a card removes one.

The app is the reference, so do the second whenever you can, and say in the pull request that
you did. The check works the other way round too: **Esporta personaggio** (Export character),
in the same page, saves the character you are looking at as a `.pkc.json` file, with your
colours and shapes as its defaults if you ask for them.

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
   sheet, the character moving (with `npm run play` and in the app), and the
   [quality bar](#the-quality-bar). They may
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
