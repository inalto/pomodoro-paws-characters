# Contribuire con un personaggio

[English](CONTRIBUTING.md) · **Italiano**

Grazie di voler aggiungere un compagno a Pomodoro Paws. In questa pagina c'è tutto: che cosa
mandare, che cosa viene controllato da una macchina, che cosa da una persona, e che cosa
accetti contribuendo.

Se vuoi soltanto *proporre* un personaggio perché lo disegni qualcun altro, apri invece una
[richiesta di personaggio](../../issues/new?template=character-request.yml).

Indice: [In breve](#in-breve) · [Che cosa accetti](#che-cosa-accetti) ·
[Preparazione](#preparazione) · [La cartella](#la-cartella) · [L'id](#lid) ·
[Il manifest](#il-manifest) · [Il disegno](#il-disegno) · [L'asticella della qualità](#lasticella-della-qualità) ·
[Controlla da te](#controlla-da-te) · [Guardalo muoversi](#guardalo-muoversi) · [Apri la pull request](#apri-la-pull-request) ·
[Come funziona la revisione](#come-funziona-la-revisione) · [Dopo la pubblicazione](#dopo-la-pubblicazione)

## In breve

- Un personaggio per pull request, in una sola cartella: `characters/<id>/` con esattamente
  due file, `character.svg` e `manifest.json`.
- È **un tuo lavoro originale**, e lo pubblichi con licenza **CC BY 4.0** con il tuo nome in
  `"author"`.
- `npm run validate` passa, hai lanciato `npm run build`, e i file generati sono nella pull
  request.
- È simpatico a 220 px e ancora leggibile a 64 px.

Come si disegna un personaggio e come lo si prepara per l'app è spiegato passo per passo nel
repository dell'app:

- la guida per chi disegna: [docs/guide/creare-personaggi.it.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creare-personaggi.it.md)
  (in inglese: [creating-characters.en.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/guide/creating-characters.en.md));
- il formato, PKC v1, con tutti gli attributi e tutte le regole di validazione:
  [docs/character-format.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/character-format.md)
  (in inglese: [character-format.en.md](https://github.com/inalto/pomodoro-paws/blob/main/docs/character-format.en.md)).

Questa pagina non li ripete. Dice che cosa si chiede a un personaggio *in questo repository*.

Gli strumenti parlano inglese: i messaggi dei comandi e le scritte del foglio di anteprima
sono in inglese, con la grafia dell'app (*color*). Sul foglio: *States* sono gli stati,
*Combinations* le combinazioni di forme, *Other colors* gli altri colori, *Eyes* gli occhi.

## Che cosa accetti

Aprendo una pull request con un personaggio dichiari che:

1. **L'hai fatto tu.** Il disegno è un tuo lavoro originale, oppure possiedi tutti i diritti
   necessari per pubblicarlo con la licenza indicata sotto.
2. **Non copia nessuno.** Non è ricalcato, ridisegnato o adattato dal personaggio, dalla
   mascotte, dal logo, dalle emoji, dagli sticker, dal gioco o dal film di qualcun altro, e
   non raffigura un personaggio registrato o comunque riconoscibile, un marchio o una persona
   reale. Disegnare "una volpe" va benissimo; disegnare *quella* volpe no.
3. **Non hanno deciso gli strumenti al posto tuo.** Se hai usato uno strumento generativo,
   puoi contribuire con il risultato solo se hai titolo per concederlo con licenza CC BY 4.0,
   se non riproduce il lavoro di altri, e se lo dichiari nella pull request. Un risultato che
   non hai il diritto di licenziare qui non può stare.
4. **È amichevole.** Niente di offensivo, sessuale, violento, politico, o pensato per
   prendere in giro un gruppo o una persona. L'app si usa al lavoro e a scuola, a tutte le età.
5. **Lo concedi con licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it).**
   Chiunque può usare, condividere e modificare il tuo personaggio, anche a scopo commerciale,
   purché ti citi come autore. I diritti d'autore restano tuoi. La licenza non si può revocare
   per le copie già in circolazione. La citazione è il nome scritto in `"author"`: compare nei
   crediti dell'app e nella galleria, quindi scegli il nome con cui vuoi farti conoscere (va
   bene anche un soprannome).

Se invece contribuisci con modifiche agli strumenti, quelle sono distribuite con licenza
[MIT](LICENSE), come il resto del codice.

## Preparazione

Ti servono [Node.js](https://nodejs.org) 20 o successivo e Git.

```sh
git clone https://github.com/<tu>/pomodoro-paws-characters.git
cd pomodoro-paws-characters
npm ci
npm run new -- il-mio-personaggio --name "Il mio personaggio" --author "Ada Verdi" --kind animal
```

Al posto di `il-mio-personaggio`, `Il mio personaggio` e `Ada Verdi` metti il tuo id, il tuo
nome del personaggio e il nome con cui vuoi essere citato. Senza `--author` viene usato il
nome della tua configurazione di Git; un segnaposto come `Il tuo nome` viene rifiutato. Con
`--lang en` l'etichetta del modello è in inglese ("Body" invece di "Corpo").

`npm run new` copia il modello da `characters/_template/` in `characters/il-mio-personaggio/`
e compila il manifest. Il risultato supera già tutti i controlli: da lì in poi sostituisci le
sue forme con le tue. Il modello contiene uno slot colore (`body`), due occhi con pupilla e
battito di ciglia, gli occhi chiusi per la pausa, le sopracciglia per il lavoro, una scintilla
che fluttua per la festa, e un ciclo di respiro.

Parti sempre da `npm run new`, e non modificare `_template`. Se invece copi la cartella a
mano, la copia non è valida finché non cambi il suo `"id"` e non metti il tuo nome in
`"author"` (l'autore del modello è un segnaposto, apposta).

Anche il repository dell'app ha un `_template`, in `src/characters/_template/`. **Non è lo
stesso file**: ha la licenza MIT dell'app e non reagisce al lavoro e alla festa, quindi un
personaggio nato da lì non supera i controlli di questo repository finché non ha
`"license": "CC-BY-4.0"` e quelle due reazioni. Parti da quello di questo repository.

## La cartella

```
characters/<id>/
  character.svg    il disegno: un SVG con gli attributi data-pk-*
  manifest.json    nome, autore, licenza, i colori e le forme che si possono cambiare
```

- Esattamente questi due file, come file normali. Niente anteprime, sorgenti, appunti,
  sottocartelle o collegamenti. (I tuoi sorgenti `.afdesign`, `.fig` o di Inkscape tienili per
  te.)
- Tutti e due sono testo UTF-8 senza BOM. I fine riga non contano: Git li salva come LF.
- `character.svg` pesa al massimo **60 KB** (61 440 byte: è il limite dell'app),
  `manifest.json` al massimo **8 KB**, e il pacchetto costruito con i due,
  `bundles/<id>.pkc.json`, al massimo **80 KB**. Un personaggio di solito sta fra 8 e 20 KB: i
  due pubblicati qui pesano circa 11 KB l'uno, scritti a mano; lo stesso disegno salvato da un
  editor come *SVG puro* pesa un po' di più.

## L'id

L'id è il nome della cartella, l'`"id"` del manifest e il nome dei file che le persone
scaricano, quindi deve andare bene dappertutto:

- lettere minuscole `a-z`, cifre `0-9` e trattini singoli `-` fra una parola e l'altra;
  comincia con una lettera e non finisce con un trattino: `hedgehog`, `red-panda`, `owl2`;
- da 2 a 32 caratteri;
- uguale nel nome della cartella e in `manifest.json`;
- unico in questo repository;
- diverso da quelli dei personaggi inclusi nell'app: `cat`, `dog`, `bunny`, `fox`, `bear`,
  `penguin`, `cactus`, `sprout`, `sunflower`, `tomato`;
- diverso dai nomi riservati: `template`, `index`, `constructor`, `prototype`, e i nomi che
  Windows riserva alle periferiche (`con`, `prn`, `aux`, `nul`, `com0`…`com9`, `lpt0`…`lpt9`).

Puoi disegnare un altro gatto, naturalmente: dagli un id tutto suo (`tabby-cat`,
`sleepy-cat`).

## Il manifest

```json
{
  "pkc": 1,
  "id": "il-mio-personaggio",
  "name": "Il mio personaggio",
  "kind": "animal",
  "author": "Ada Verdi",
  "license": "CC-BY-4.0",
  "colors": [
    { "slot": "body", "label": "Corpo", "default": "#9fd3c7", "presets": ["#9fd3c7", "#f6c1a8"] }
  ],
  "variants": []
}
```

In più rispetto a ciò che chiede il formato:

- `"license"` è esattamente `"CC-BY-4.0"`.
- `"author"` contiene un nome vero da citare: non vuoto, non `Il tuo nome`, `Your name`,
  `TODO`, `Anonimo` e simili. `npm run new` rifiuta gli stessi nomi, con le stesse parole.
- Uno slot colore, un gruppo di varianti o un'opzione non si chiamano `constructor` o
  `prototype`: l'app rifiuta questi nomi quando si aggiunge un personaggio.
- Solo i campi del formato: `pkc`, `id`, `name`, `kind`, `author`, `license`, `colors`
  (`slot`, `label`, `default`, `presets`) e `variants` (`group`, `label`, `default`, `options`
  con `id` e `label`). Un campo sconosciuto è un errore: così un refuso non passa inosservato.
- `name`, `author` e tutte le `label` sono una riga di testo semplice, al massimo 60
  caratteri, senza spazi all'inizio o alla fine e senza caratteri di controllo o invisibili.
- **Almeno uno slot colore.** L'app accetta anche un personaggio che non ne ha; qui ogni
  personaggio si può ricolorare.
- I gruppi di varianti sono facoltativi, come nell'app (se ne aggiungi uno servono almeno due
  opzioni, e ogni opzione deve esistere nel disegno). Con due o tre gruppi un personaggio è
  molto più divertente da personalizzare.

**Tipo.** `kind` ha due valori. `"plant"` è per le piante e i funghi, cioè per tutto ciò che
cresce dove sta. `"animal"` è per tutto il resto: animali, creature immaginarie, oggetti con
una faccia. Un fungo è `plant`, un fantasma o una teiera sono `animal`. Le regole di disegno
sono le stesse per tutti e due, occhi compresi. Nell'app il tipo si legge quando qualcuno
aggiunge il personaggio (*Tipo*) e divide i dieci personaggi inclusi in *Animali* e *Piante*;
ogni personaggio aggiunto, il tuo compreso, sta nel gruppo *Aggiunti*, qualunque sia il suo
tipo.

**Lingua.** Il formato ha un solo testo per `name` e per ogni `label`, e l'app lo mostra così
come lo scrivi, in qualunque lingua sia la sua interfaccia. I dieci personaggi inclusi e il
modello sono in italiano, ed è l'italiano che suggeriamo, per coerenza; l'inglese è accettato
lo stesso. Usa una sola lingua per tutto il manifest, con testi brevi e semplici ("Orecchie",
"Coda", "Sciarpa"; oppure "Ears", "Tail", "Scarf").

## Il disegno

Il tuo SVG deve essere un PKC v1 valido: le stesse regole che applica l'app, controllate dallo
stesso codice (vedi [tools/README.md](tools/README.md)). Quelle su cui si inciampa più spesso:

- la radice è `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" data-pk="1">`;
- solo forme vettoriali: `g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`,
  `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `use`,
  `symbol`, `title`, `desc`. Niente `<text>` (convertilo in tracciati), niente `<image>`,
  niente `<style>`, niente filtri, niente `<script>`, niente `<foreignObject>`, niente
  animazioni SMIL, niente elementi privati degli editor (da Inkscape salva come *SVG puro*);
- niente che esca dal file: nessun gestore di eventi, nessun `href` o `url(...)` esterno,
  niente `data:` o `javascript:`, niente `@import`, e negli attributi solo le funzioni CSS
  elencate dal formato;
- **al massimo 2000 elementi disegnati**, contando ogni copia fatta da un `<use>` (anche le
  copie di copie) e un `clipPath` o una `mask` di nuovo per ogni elemento che li usa; nessun
  riferimento che riporti a se stesso, e al massimo 256 livelli di elementi uno dentro l'altro.
  Un personaggio di questo tipo ne disegna molto meno di 200;
- **almeno un occhio che segue il puntatore**: un `data-pk-eye` con dentro un `data-pk-pupil`.
  Vale anche per le piante;
- ogni slot colore del manifest è usato nel disegno, e ogni elemento collegato a uno slot ha
  anche un colore normale tutto suo, così il file è giusto anche aperto da solo;
- le parti che non appartengono all'aspetto predefinito in attesa (altre varianti, altri
  stati) hanno `display="none"`.

E le regole di questo repository:

- **Ciò che viene esaminato è ciò che viene eseguito.** L'app ripulisce ogni personaggio prima
  di mostrarlo. Qui un file deve attraversare quella pulizia *senza cambiare*: se la pulizia
  toglierebbe qualcosa, il file è rifiutato, così nessuno deve chiedersi che aspetto abbia un
  personaggio dopo essere stato ripulito.
- Niente `<!DOCTYPE>`, niente istruzioni di elaborazione (`<?xml-stylesheet …?>` e simili) e
  niente sezioni CDATA (`<![CDATA[…]]>`): l'app le butta via. La dichiarazione XML
  `<?xml version="1.0"?>` va bene, e vanno bene anche i commenti: l'app butta via pure quelli,
  quindi non arrivano mai a chi usa il personaggio, ma sono utili nel file che si rilegge. Le
  parole `<!DOCTYPE` e `<!ENTITY` non devono comparire in nessun punto del file, nemmeno dentro
  un commento: l'app le cerca nel testo così com'è e rifiuta il file.
- **Ogni stato del timer è diverso dall'attesa.** `focus`, `break` e `done` hanno ciascuno
  almeno un elemento con `data-pk-state` che in quello stato compare, oppure scompare: un
  oggetto, un'espressione, una posa. (L'app lo chiede solo ai suoi personaggi inclusi.)

## L'asticella della qualità

Una macchina non sa dire se un personaggio è bello. Chi fa la revisione guarda
`previews/<id>.sheet.svg` e il personaggio in movimento, e si fa le domande qui sotto. Fra
parentesi c'è la riga del foglio che risponde a ciascuna.

- **Si legge a 64 px?** L'app mostra un personaggio a 220 px nell'anteprima di *Personalizza*
  e a 200 px nella pagina del timer, a 64 px nell'elenco dei personaggi e a 48 px nelle
  miniature delle forme. Forme grandi e semplici, testa grande, occhi grandi con un riflesso
  bianco, tratti di 3 o 4 unità, niente di sottile. (*Default*)
- **Sono stati pensati tutti e quattro gli stati?** `idle` è una posa tranquilla. `focus`,
  `break` e `done` raccontano ciascuno una piccola storia (al lavoro, a riposo, in festa), e
  gli oggetti non coprono il viso. (*States*)
- **Gli occhi seguono bene?** Le pupille restano dentro gli occhi guardando verso qualsiasi
  lato e qualsiasi angolo, e il battito di ciglia schiaccia l'occhio intero. La regola per
  `data-pk-eye-range` è:
  **raggio d'azione = raggio dell'occhio − metà dello spessore del suo contorno − raggio della pupilla**,
  una volta in orizzontale e una in verticale quando l'occhio non è tondo. L'occhio del
  modello ha raggio 14 in orizzontale e 16 in verticale, un contorno spesso 3 e una pupilla di
  raggio 9, quindi il suo raggio d'azione è `3.5 5.5`. (*Eyes*: le pupille al limite del loro
  raggio d'azione in otto direzioni, in primo piano, e gli occhi a metà del battito)
- **I colori reggono?** Con ogni campione proposto, e con una scelta molto scura e una molto
  chiara, il viso resta leggibile: disegna i contorni con `<slot>-dark` e i tratti del viso
  con `<slot>-ink`. I colori fissi funzionano su sfondo chiaro e su sfondo scuro. Anche gli
  oggetti e le forme facoltative hanno dei colori. (*Other colors*, *Other colors: states*,
  *Other colors: shapes*; la pagina di `npm run play` aggiunge a ogni slot un campione molto
  scuro e uno molto chiaro)
- **Le forme si combinano?** Ogni opzione di ogni gruppo di varianti sta bene con ogni opzione
  degli altri. (Una riga per gruppo, poi *Combinations*, che mette insieme le opzioni non
  predefinite di tutti i gruppi; per una coppia che il foglio non mostra usa `npm run play`)
- **È di famiglia?** Morbido, arrotondato, amichevole: a suo agio accanto agli altri della
  galleria, senza imitarne nessuno.
- **È originale?** Vedi [Che cosa accetti](#che-cosa-accetti).

## Controlla da te

```sh
npm run validate -- il-mio-personaggio   # il formato e le regole del repository, un problema per riga
npm run build                            # scrive bundles/, previews/ e le gallerie nei README
npm run check                            # fallisce se un personaggio non è valido o un file generato non è aggiornato
npm run play -- il-mio-personaggio       # scrive play/il-mio-personaggio.html: il personaggio in movimento
npm test                                 # i test degli strumenti (servono solo se modifichi tools/)
```

`npm run check` prima di tutto valida. Finché un personaggio non è valido stampa gli stessi
problemi di `validate` e si ferma lì: correggili, poi lancia `npm run build`.

Poi **guardalo**: apri `previews/il-mio-personaggio.sheet.svg` in un browser. Mostra le
dimensioni usate dall'app su sfondo chiaro e scuro, i quattro stati, ogni opzione di ogni
gruppo di varianti, le opzioni non predefinite insieme, altri colori (anche sugli stati e
sulle forme facoltative), e gli occhi al limite del loro raggio d'azione e a metà del battito
di ciglia.

I controlli leggono soltanto i tuoi due file. Niente di ciò che sta nella cartella di un
personaggio viene mai eseguito.

## Guardalo muoversi

Le anteprime sono immagini ferme. Per vedere un personaggio vivo ci sono due modi, e per il
primo basta questo repository.

1. **`npm run play -- il-mio-personaggio`** scrive `play/il-mio-personaggio.html`, una pagina
   che non carica niente dalla rete. Aprila in un browser: il personaggio respira e fa i suoi
   altri movimenti, sbatte le palpebre e segue il puntatore con gli occhi, e dei pulsanti
   cambiano i quattro stati, ogni forma, ogni campione di colore (più un colore molto scuro e
   uno molto chiaro), le dimensioni e lo sfondo. La pagina usa il foglio di stile del motore
   dell'app e le stesse regole dell'app; le sue scritte sono in inglese. La cartella `play/` è
   ignorata da Git: non metterla nel commit.
2. **Nell'app.** Apri Pomodoro Paws, vai su **Personalizza** e premi **Aggiungi
   personaggio**. Scegli `bundles/il-mio-personaggio.pkc.json`, oppure i due file separati
   `character.svg` e `manifest.json` insieme. L'app controlla il personaggio e te lo mostra con
   nome, tipo, autore e licenza: premi **Aggiungi**. Entra nel gruppo **Aggiunti**, dove lo
   selezioni. Sotto **Anteprima**, il selettore **Cosa sta facendo** lo mostra *In attesa*
   (idle), *Al lavoro* (focus), *In pausa* (break) e *Festeggia* (done). Poi fagli attraversare
   un Pomodoro intero. Se l'app lo rifiuta, elenca i problemi, gli stessi di
   `npm run validate`, e non salva nulla. Aggiungendo di nuovo lo stesso id compare
   **Sostituisci**, così puoi continuare a disegnare e a riaggiungere. L'app tiene al massimo
   24 personaggi aggiunti; una piccola **×** sulla scheda ne toglie uno.

Il riferimento è l'app, quindi il secondo modo va fatto ogni volta che puoi, e scrivi nella
pull request che l'hai fatto. Vale anche il percorso inverso: **Esporta personaggio**, nella
stessa pagina, salva il personaggio che stai guardando in un file `.pkc.json`, con i tuoi
colori e le tue forme come predefiniti se lo chiedi.

## Apri la pull request

- Un personaggio per pull request.
- Metti nel commit la tua cartella **e** ciò che `npm run build` ha generato per lei:

  ```
  characters/il-mio-personaggio/character.svg
  characters/il-mio-personaggio/manifest.json
  bundles/il-mio-personaggio.pkc.json
  bundles/index.json
  previews/il-mio-personaggio.svg
  previews/il-mio-personaggio.sheet.svg
  README.md, README.it.md        (cambia solo il blocco della galleria)
  ```

- Nella stessa pull request non toccare altro. Le modifiche a `tools/`, a `.github/` o ai
  documenti sono benvenute, ma a parte: vengono esaminate come codice.
- Compila la lista di controllo del modello di pull request, compresa la dichiarazione di
  originalità e di licenza.
- Se mentre il tuo personaggio aspettava ne è stato pubblicato un altro e Git segnala un
  conflitto in `bundles/index.json` o in un README, unisci `main` al tuo ramo e rilancia
  `npm run build`: i file generati si riscrivono da soli.

## Come funziona la revisione

1. **I controlli automatici** partono a ogni pull request: i test, `npm run validate` e
   `npm run check`. Girano senza alcun segreto e con accesso in sola lettura, e non eseguono
   mai un personaggio. Un controllo rosso arriva con l'elenco dei problemi, uno per riga, nel
   log e accanto al file.
2. **Una persona lo guarda**: i due file (un SVG è testo, e viene letto), il foglio di
   anteprima, il personaggio in movimento (con `npm run play` e nell'app), e
   l'[asticella della qualità](#lasticella-della-qualità).
   Può chiedere modifiche, o suggerirle. Le piccole correzioni (un'etichetta, un colore)
   possono essere aggiunte direttamente al tuo ramo, se permetti le modifiche da parte di chi
   mantiene il repository.
3. **Pubblicazione.** Quando i controlli sono verdi e c'è un'approvazione, il personaggio
   viene unito e compare nella galleria. Non ci sono tempi garantiti: è un progetto di
   volontari.

Un personaggio può essere rifiutato: se non è originale, se non è amichevole, se somiglia
troppo a uno che c'è già, o se dopo uno o due giri di osservazioni non raggiunge l'asticella
della qualità. Un rifiuto riguarda il disegno, mai te.

## Dopo la pubblicazione

- **Correzioni e miglioramenti** a un personaggio arrivano dal suo autore, o da qualcun altro
  con l'accordo dell'autore nella pull request. (La CC BY 4.0 permette a chiunque di
  pubblicare un adattamento; per farlo qui, con lo stesso id, serve il sì dell'autore. Con un
  id nuovo e citando l'autore originale, un adattamento è un personaggio nuovo.)
- **Non rinominare** l'id, gli slot colore, i gruppi di varianti o le loro opzioni dopo la
  pubblicazione: le personalizzazioni salvate dalle persone fanno riferimento a quei nomi.
  Aggiungere uno slot, un gruppo o un'opzione va bene.
- **Vuoi togliere il tuo personaggio?** Apri una issue: sarà rimosso dal repository. Le copie
  già scaricate mantengono la loro licenza.
- **Pensi che un personaggio copi qualcosa?** Apri una issue, oppure scrivi in privato a chi
  mantiene il repository, se preferisci. Un personaggio che risulta non originale viene
  rimosso.
