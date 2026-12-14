# Community sounds

**English** · [Italiano](README.it.md)

Besides the characters, [Pomodoro Paws](https://github.com/inalto/pomodoro-paws) lets you add
your own meows: the short sounds that play when a session ends (and, if you choose them in
**Impostazioni → Suoni → Quale suono**, when a focus starts or a break ends). This folder is
where people share theirs: recordings made by the community, free to use, checked before they
are published.

## What a sound pack is

A **sound pack** is one file, `*.pks.json`, that holds up to 20 short sounds. Each sound is a
small mono WAV (at most about 240 KB, 5 seconds), with a name and a volume. The pack can also
carry the **author** and the **licence** (`CC-BY-4.0`). There is no code in it, and the app
checks and re-encodes every sound it reads: nothing is played as it is.

## Add a pack to the app

1. Open a pack in this folder and press **Download raw file** (the arrow at the top right).
2. In Pomodoro Paws go to **Impostazioni → Suoni → Pacchetto di suoni** and press
   **Importa suoni…**, then choose the file.

The app says how many sounds were added, how many you already had and how many were discarded,
and shows the author and licence of the pack when it has them. The sounds join your list of own
sounds (limit: 20 in total); from there you can switch them on or off, rename them, change their
volume or pick one for a focus start or a break end. Older versions of the app (0.1.3) import the
same files too; they just do not show the credits.

## Share your own sounds

You need a few meows you recorded yourself. Then:

1. In the app, add your sounds in **Impostazioni → Suoni → I tuoi miagolii** and listen to them
   (the app cuts the silences; you can trim long files).
2. In **Pacchetto di suoni** write your name in **Autore** and tick the box that says the
   recordings are yours and you share them under CC BY 4.0. Press **Esporta i miei suoni** and
   keep the `.pks.json` file. (The box needs a name: the licence asks to credit you.)
3. Fork this repository and add the file as `sounds/<your-name>-<what-it-is>.pks.json`: lowercase
   letters, digits and hyphens only, for example `sounds/ada-verdi-kitchen-cat.pks.json`.
4. Open a pull request, one pack per pull request, and say in it that the recordings are yours.
   A maintainer reviews it and merges it.

### What we ask

- **Your own recordings only.** Your voice, your cat, your toy, your instrument. Nothing taken from
  a film, a song, a game, a video, a sound library or a website, and nothing recorded by or of
  other people without their consent. A recording that contains a recognisable person speaking
  is not welcome.
- **CC BY 4.0.** By opening the pull request you license the recordings under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): everybody may use, share and adapt
  them, also commercially, as long as they credit you. You keep the copyright. The licence cannot be
  revoked for copies already out there. If you used a generative tool you may contribute the result
  only if you are entitled to license it that way, and you say so in the pull request.
- **The pack comes from the app**, with the **Autore** filled in and the declaration ticked: the
  file then says `"license": "CC-BY-4.0"` and your name in `"author"`. Choose the name you want
  to be known by (a nickname is fine). Do not edit the file by hand.
- **Friendly.** Nothing hateful, sexual, violent or meant to mock someone; no shouting or sounds
  that can hurt: the app is used at work and at school, by people of every age.

### Sizes

- Up to **20 sounds** in a pack, and the whole file at most **6.5 MB** (the app refuses a larger one).
- Each sound lasts **0.15 to 5 seconds** once its silences are cut, and weighs about 240 KB at most.
- A short meow of 1-2 seconds is the ideal: it is heard every time a session ends.
- Please keep packs small and focused, **up to 10 sounds** is plenty.

### How review works

A maintainer imports the pack in the app and listens to every sound. We look at:

1. **Rights**: the declaration is there, the author name is a real credit, nothing sounds like
   somebody else's work.
2. **Quality**: no clipping or crackle, no loud noise or long silence, no hiss louder than
   the sound, no two sounds that are the same.
3. **Fit**: pleasant and short, it still works when heard for the hundredth time, and it is
   not startling at a quiet desk.
4. **Safety**: the file is what the app exports (`pks` 1, optional `author` and `license`,
   `sounds`), within the sizes above. Anything else is declined.

We may ask for changes or decline a pack; we say why.

### After the merge

Your pack stays in this folder under CC BY 4.0, with your name as the credit. If you want it
removed later, open an issue: we will take it out of the repository, though copies already
downloaded keep their licence.
