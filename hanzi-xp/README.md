# Hanzi XP

A Mandarin learning game built around one scoring rule set. You earn XP for the kinds of practice
that actually build a language, and nothing else.

Open `index.html` in a browser (or with VS Code Live Server). There is no build step.

## The rules

Each activity pays once per day. The day turns over at 4 in the morning.

| Tier | Activity | In the game | XP |
| --- | --- | --- | --- |
| 1 | Native conversation | 聊 Real Talk (logged, with three lines to say) | 50 |
| 1 | Speaking/writing from memory | 默 From Memory (type, write blind, say aloud) | 40 |
| 1 | SRS reviews cleared | 复 Reviews (the only place words move up or down) | 35 |
| 1 | Shadowing | 跟 Shadow (listen, together, alone, then rebuild) | 30 |
| 1 | Got corrected + redid it | 改 Fix It (the mistakes book) | 30 |
| 2 | Comprehensible input | 听 Listen & Read (only words you have studied) | 25 |
| 2 | Predict-then-check | 猜 Guess First (the only source of new words) | 20 |
| 2 | Mixed-skill session | 混 Mix (three match boards, two sentence builds) | 20 |
| 2 | Culture learning | 文 Culture (one card a day, 36 cards) | 15 |
| 2 | Self-talk in the language | 自 Self-talk (60 seconds out loud) | 15 |

Multipliers, applied to the day's base and rounded once:

- **Streak** ×1.1 for every 7 days in a row, up to ×1.5 at 35 days.
- **Did something uncomfortable** ×1.5: win the daily Dare (the hard form of the activity you
  have done least, three lives, one try) or log a real conversation.
- **Only passive listening** ×0.5: applies when Listen & Read is all you did (Culture beside it
  does not lift it; any active task does).

Self-talk was given no value in the original rules, so it is set to 15, the same as Culture.

XP is never stored. It is computed from the record of what was done each day
(`js/00-xp.js`), so it cannot drift and it survives backups.

## Layout

- `js/00-xp.js` the scoring engine (pure; `node tools/test-engine.js` runs its tests)
- `js/01`…`08` helpers, data, saved state, speech, memory model, shell, round runner, answer parts
- `js/09-scene.js` the world behind the game: an ink-painting valley that follows the clock, lights a
  lantern for each activity done today and fills in as the rank rises; also sparks, fireworks, the
  drifting fireflies and petals (all cosmetic; the look itself is described at the top of `styles.css`)
- `js/10`…`12` home, sheets (ledger, log, settings), words
- `js/20`…`29` the ten activities, one file each
- `js/c-*.js` hand-written content: starter sentences, teaching order, culture cards, prompts
- `data/`, `vendor/`, `fonts/` word lists, sentences, stroke data, Hanzi Writer, numerals font
- `android/` the Android wrapper (built by `.github/workflows/hanzi-xp-android.yml`)
- `tools/play-test.js` plays the real game for nine days in a headless browser and checks the score

Words, characters, sentences and stroke data are the same HSK 1 to 6 set as Hanzi Flow
(7,419 words). A Hanzi Flow backup can be pasted into Settings to carry your words over.

## The recorded voice

The game speaks with a recorded voice when it has a clip for the line, and with the device's own
Chinese voice when it does not. The clips live in `voice/`: `index.js` lists them and the
`pN.bin` files hold the audio (Ogg Opus). Settings has a switch between the two voices.

Every clip was checked by a Mandarin speech recognizer against the word's pinyin. Clips that did
not match were recorded again until they did; about 700 lines that never passed (mostly single
characters) have no clip on purpose, so the device voice speaks them.

To record more lines, or another voice:

    node tools/voice-list.js http://localhost:5500/index.html texts.json
    ELEVENLABS_API_KEY=... node tools/make-voice.js texts.json

It needs `ffmpeg`, skips lines that already have a clip, and can be stopped and run again. The
voice is chosen at the top of `tools/make-voice.js`. Never commit the key.

## Credits

Words: complete-hsk-vocabulary (MIT) with CC-CEDICT definitions (CC BY-SA 4.0). Characters and
strokes: Make Me a Hanzi (LGPL-3.0, Arphic Public License). Sentences: iam-nazmul/chinese (MIT)
and Tatoeba through hsk-annotated-corpus (CC BY 2.0 FR). Writing: Hanzi Writer (MIT).
Numerals: Barlow Condensed (OFL).
