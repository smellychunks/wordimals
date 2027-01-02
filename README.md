# Wordimals

A Wordle-style game where every answer is an animal. Forked from the Reactle
codebase (React, TypeScript, Tailwind), self-hostable as a single nginx
container.

## How it plays

- Each round picks a random word length from **4 to 7 letters**, then a random
  animal of that length. The width of the board is the only hint about the
  length.
- You get 6 guesses at every length.
- **Any English word is a valid guess**, not just animals.
- When a round ends, a **Play again** button starts a new one. It never repeats
  the word you just played, and avoids words you have already finished until
  every animal of that length has come up.
- A round in progress survives a page refresh. Stats, dark mode, high contrast
  and hard mode work as in Reactle. There is no daily word.

## Run it

```bash
npm install
npm run start     # dev server on http://localhost:3000
npm run test      # unit and component tests
npm run build     # production build in build/
```

### Docker

```bash
# production image: nginx serving the build on port 8080
docker build --target=prod -t wordimals:prod -f docker/Dockerfile .
docker run -d -p 80:8080 --name wordimals wordimals:prod
```

Development with live reload: `docker compose up` (port 3000).

The share button needs HTTPS to copy results to the clipboard.

## How it opens on a phone

- The page is saved on the phone and opens from there; a newer version is
  fetched in the background and shows on the **next** launch. Over HTTPS the
  service worker (`public/sw.js`) does this and the app also works offline.
  Over plain HTTP the browser's own cache does it (`Cache-Control` in
  `server/server.js`), which the phone may clear at any time.
- iPhones show `public/splash/` while the app opens. To change the logo or add
  a screen size, run `scripts/make_splash.py`. iPhones read these when the icon
  is added to the Home Screen.
- The top bar must stay sticky, full width and a solid color, or iOS 26 and
  later blur the top of the installed app
  ([details](https://github.com/rexdotsh/ios-pwa-top-blur)).

## Changing the words

- **Answers:** edit `src/constants/animals.ts`. Add words to the one list in any
  order; they are sorted into length buckets automatically. A test checks that
  each word is lowercase letters only, unique, and accepted as a guess.
- **Lengths:** `MIN_WORD_LENGTH` and `MAX_WORD_LENGTH` in the same file set the
  range. The guess dictionary in `src/constants/dictionary.ts` covers 4 to 7
  letters, so widening the range also means regenerating it.
- **Guess dictionary:** `src/constants/dictionary.ts` is generated from the
  [`word-list`](https://github.com/sindresorhus/word-list) package (MIT) plus
  the original Reactle 5-letter lists. It filters out many common bad words.

## Layout of the changes from Reactle

- `src/lib/words.ts`: picks the random length and animal, validates guesses.
- `src/App.tsx`: owns the current round, so Play again resets it in place.
- `src/index.css` (`.cell-box`): tile size depends on the word length so a
  7-letter board still fits on a small phone.
- Removed: daily word and archive date picker, countdown to the next word, and
  the promo pages and footer that came with the fork.

## License

MIT, as in the original project. See `LICENSE`.


## Wordimals: running it

TrueNAS SCALE / GitHub image build: see [DEPLOY.md](DEPLOY.md).

```sh
docker compose up -d --build        # http://localhost:8080
HISTORY_MODE=device docker compose up -d   # history kept per browser instead
```

`HISTORY_MODE` (runtime, no rebuild):

- `device` - the played-word history lives in each browser. Nothing is stored on the server.
- `profile` - on first visit players type a name (case, spacing and `&`-style characters are fine; capitals are shown back as typed). History is kept in `/data` (mount a volume) keyed by the normalized name, and merges across devices by taking the larger count per word. There is no password: anyone who types a name shares that history.

`PORT` (default 8080) and `DATA_DIR` (default `/data`) can also be set. The server has no dependencies; tests: `node --test server/server.test.js`.

## Middling (second game)

Pick it from the title menu or Settings > Game. A secret everyday word sits alphabetically between two bars. Each bar shows the closest known word on its side and how many dictionary words lie between it and the secret; the bars fill and turn from red to green as you close in. Both start about 10,000 words away. Ten guesses, typed on the on-screen keyboard, and a new random puzzle each round. When a round ends you can list every guess with its bar and distance.

Guesses and distances use a dictionary of about 437,000 words (`src/constants/fullDictionary.ts`): the MIT-licensed `word-list` and `an-array-of-english-words` packages, `profane-words`, and the largest level of [SCOWL](http://wordlist.aspell.net/) (Copyright 2000-2020 Kevin Atkinson; free to use and distribute with this notice). Rude words are valid guesses but never answers, and racial and ethnic slurs are left out. Hexicon uses the 272,000-word core without the SCOWL additions. Answers (everyday base-form words) and starting words come from SCOWL via the `wordlist-english` package (see `src/constants/middling.ts`).

Puzzles are picked with a histogram of the dictionary by first two letters: the starting words are about 10,000 words from the secret, the secret sits in or near the middle bin between them, and it never comes from a bin bigger than half that window (`un`, `co`, `re`, `pr`), so halving by letters roughly halves the words.

## Hexicon (third game)

Seven letters on a honeycomb, one in the centre. Make words of 4+ letters that use the centre letter (letters may repeat). A 4-letter word scores 1, longer words score their length, and a pangram (all seven letters) adds 7. Any dictionary word is accepted and scores. Ranks (Beginner up to Queen Bee) are percentages of the points available from everyday words (`src/constants/hexicon.ts`, SCOWL tiers 10-35), and Queen Bee needs every everyday word. Reaching Genius counts as a win in the stats; you can give up at any time to see every word. The code is written from scratch for this app (no code copied from other projects); the closest open-source relative is the MIT-licensed [ConorSheehan1/spelling-bee](https://github.com/ConorSheehan1/spelling-bee).
