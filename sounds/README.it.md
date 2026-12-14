# Suoni della comunità

[English](README.md) · **Italiano**

Oltre ai personaggi, [Pomodoro Paws](https://github.com/inalto/pomodoro-paws) ti lascia aggiungere
miagolii tuoi: i brevi suoni che si sentono a fine sessione (e, se li scegli in
**Impostazioni → Suoni → Quale suono**, all'inizio di un focus o alla fine di una pausa). Questa
cartella è il posto dove si condividono: registrazioni fatte dalla comunità, libere da usare,
controllate prima di essere pubblicate.

## Cos'è un pacchetto di suoni

Un **pacchetto di suoni** è un solo file, `*.pks.json`, che contiene fino a 20 suoni brevi. Ogni
suono è un piccolo WAV mono (al massimo circa 240 KB, 5 secondi), con un nome e un volume. Il
pacchetto può portare anche l'**autore** e la **licenza** (`CC-BY-4.0`). Non c'è codice, e l'app
controlla e ricodifica ogni suono che legge: niente viene riprodotto così com'è.

## Aggiungere un pacchetto all'app

1. Apri un pacchetto di questa cartella e premi **Download raw file** (la freccia in alto a destra).
2. In Pomodoro Paws vai in **Impostazioni → Suoni → Pacchetto di suoni**, premi **Importa suoni…** e
   scegli il file.

L'app dice quanti suoni sono stati aggiunti, quanti li avevi già e quanti sono stati scartati, e
mostra autore e licenza del pacchetto se ci sono. I suoni entrano fra i tuoi (al massimo 20 in tutto);
da lì puoi accenderli o spegnerli, rinominarli, cambiarne il volume o sceglierne uno per l'inizio
di un focus o la fine di una pausa. Anche le versioni precedenti dell'app (0.1.3) importano gli
stessi file; semplicemente non mostrano i crediti.

## Condividere i tuoi suoni

Ti servono alcuni miagolii registrati da te. Poi:

1. Nell'app aggiungi i suoni in **Impostazioni → Suoni → I tuoi miagolii** e ascoltali (l'app toglie
   i silenzi; i file lunghi si possono tagliare).
2. In **Pacchetto di suoni** scrivi il tuo nome in **Autore** e spunta la casella che dice che le
   registrazioni sono tue e le condividi con licenza CC BY 4.0. Premi **Esporta i miei suoni** e
   tieni il file `.pks.json`. (La casella vuole un nome: la licenza chiede di citarti.)
3. Fai un fork di questo repository e aggiungi il file come
   `sounds/<tuo-nome>-<cosa-e>.pks.json`: solo lettere minuscole, cifre e trattini, per esempio
   `sounds/ada-verdi-gatto-in-cucina.pks.json`.
4. Apri una pull request, un pacchetto per pull request, e scrivi che le registrazioni sono tue.
   Un maintainer la controlla e la unisce.

### Cosa chiediamo

- **Solo registrazioni tue.** La tua voce, il tuo gatto, un giocattolo, uno strumento. Niente preso
  da un film, una canzone, un gioco, un video, una libreria di suoni o un sito, e niente registrato
  da o su altre persone senza il loro consenso. Una registrazione in cui si sente parlare una
  persona riconoscibile non va bene.
- **CC BY 4.0.** Aprendo la pull request dai in licenza le registrazioni con
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it): chiunque può usarle, condividerle
  e modificarle, anche a scopo commerciale, citandoti. Il diritto d'autore resta tuo. La licenza non
  si può revocare per le copie già in giro. Se hai usato uno strumento generativo puoi contribuire
  col risultato solo se hai il diritto di darlo in licenza così, e lo scrivi nella pull request.
- **Il pacchetto esce dall'app**, con **Autore** compilato e la dichiarazione spuntata: il file dice
  allora `"license": "CC-BY-4.0"` e il tuo nome in `"author"`. Scegli il nome con cui vuoi essere
  conosciuto (va bene anche un soprannome). Non modificare il file a mano.
- **Garbato.** Niente di offensivo, sessuale, violento o fatto per prendere in giro qualcuno; niente
  urla o suoni che possono far male: l'app si usa al lavoro e a scuola, a ogni età.

### Dimensioni

- Fino a **20 suoni** per pacchetto e al massimo **6,5 MB** in tutto (l'app rifiuta un file più grande).
- Ogni suono dura da **0,15 a 5 secondi** dopo il taglio dei silenzi e pesa al massimo circa 240 KB.
- Il miagolio ideale dura 1-2 secondi: si sente a ogni fine sessione.
- Pacchetti piccoli e coerenti, per favore: **fino a 10 suoni** bastano.

### Come funziona la revisione

Un maintainer importa il pacchetto nell'app e ascolta ogni suono. Guardiamo:

1. **Diritti**: c'è la dichiarazione, il nome dell'autore è un vero credito, niente somiglia
   al lavoro di altri.
2. **Qualità**: niente distorsione o fruscii, rumori forti o silenzi lunghi, soffio più forte del
   suono, né due suoni uguali.
3. **Adatto**: piacevole e breve, regge anche al centesimo ascolto e non spaventa a una scrivania
   silenziosa.
4. **Sicurezza**: il file è quello che esporta l'app (`pks` 1, `author` e `license` facoltativi,
   `sounds`), nelle dimensioni sopra. Altro si rifiuta.

Possiamo chiedere modifiche o rifiutare un pacchetto; diciamo sempre perché.

### Dopo l'unione

Il tuo pacchetto resta in questa cartella con licenza CC BY 4.0 e il tuo nome come credito. Se in
futuro vuoi toglierlo, apri una segnalazione: lo rimuoviamo dal repository, anche se le copie già
scaricate mantengono la licenza.
