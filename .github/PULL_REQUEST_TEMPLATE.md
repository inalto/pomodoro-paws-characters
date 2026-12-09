<!--
EN: Adding or updating a character? Fill in everything below.
    Changing tools, workflows or documents? Delete the checklist and describe the change.
IT: Aggiungi o aggiorni un personaggio? Compila tutto qui sotto.
    Modifichi strumenti, workflow o documenti? Cancella la lista e descrivi la modifica.
-->

## Character / Personaggio

- **id**:
- **Name / Nome**:
- **In two lines: who is it? / In due righe: chi è?**

## Checklist

**Files / File**

- [ ] One character in this pull request, in `characters/<id>/`, with exactly `character.svg` and `manifest.json`.
      _Un solo personaggio in questa pull request, in `characters/<id>/`, con esattamente `character.svg` e `manifest.json`._
- [ ] `npm run validate -- <id>` passes.
      _`npm run validate -- <id>` passa._
- [ ] I ran `npm run build` and committed what it generated (`bundles/`, `previews/`, the galleries in the READMEs); `npm run check` passes.
      _Ho lanciato `npm run build` e ho messo nel commit ciò che ha generato (`bundles/`, `previews/`, le gallerie nei README); `npm run check` passa._
- [ ] I changed nothing else (no `tools/`, no `.github/`).
      _Non ho modificato altro (niente `tools/`, niente `.github/`)._

**Quality / Qualità**

- [ ] I opened `previews/<id>.sheet.svg`: the character reads well at 64 px, on light and dark, in all four states, with every shape and combination and with the other colours, and in the *Eyes* row the pupils stay inside the eyes.
      _Ho aperto `previews/<id>.sheet.svg`: il personaggio si legge bene a 64 px, su chiaro e su scuro, nei quattro stati, con ogni forma e combinazione e con gli altri colori, e nella riga *Eyes* le pupille restano dentro gli occhi._
- [ ] I watched it move with `npm run play -- <id>`: it breathes, blinks, and its pupils follow the pointer without leaving the eyes.
      _L'ho guardato muoversi con `npm run play -- <id>`: respira, sbatte le palpebre, e le pupille seguono il puntatore senza uscire dagli occhi._
- [ ] I added `bundles/<id>.pkc.json` to the app (Personalizza → Aggiungi personaggio) and watched the four states there. Leave this one unticked if your version of the app has no *Aggiungi personaggio* button: a maintainer will do it.
      _Ho aggiunto `bundles/<id>.pkc.json` all'app (Personalizza → Aggiungi personaggio) e lì ho guardato i quattro stati. Lascia vuota questa casella se nella tua versione dell'app non c'è il pulsante *Aggiungi personaggio*: lo farà chi mantiene il repository._

**Originality and licence / Originalità e licenza**

- [ ] This character is my own original work. It is not traced, copied or adapted from someone else's character, mascot, logo or artwork, and it does not depict a trademarked character or a real person.
      _Questo personaggio è un mio lavoro originale. Non è ricalcato, copiato o adattato dal personaggio, dalla mascotte, dal logo o dal disegno di qualcun altro, e non raffigura un personaggio registrato o una persona reale._
- [ ] I license it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The manifest says `"license": "CC-BY-4.0"` and `"author"` is the name I want to be credited with.
      _Lo concedo con licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it). Nel manifest c'è `"license": "CC-BY-4.0"` e `"author"` è il nome con cui voglio essere citato._
- [ ] I have read [CONTRIBUTING.md](../blob/main/CONTRIBUTING.md) and the [code of conduct](../blob/main/CODE_OF_CONDUCT.md).
      _Ho letto [CONTRIBUTING.it.md](../blob/main/CONTRIBUTING.it.md) e il [codice di condotta](../blob/main/CODE_OF_CONDUCT.md)._

## Notes / Note

<!--
EN: Anything a reviewer should know: tools you used (say so if a generative tool was involved), what you are unsure about, what you would like feedback on.
IT: Tutto ciò che è utile a chi fa la revisione: gli strumenti che hai usato (dillo se c'entra uno strumento generativo), i tuoi dubbi, su che cosa vorresti un parere.
-->
