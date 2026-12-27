# zanyWord

Guess the word before the balloons pop. A web game for phones, also packaged for the Google Play Store.

**Play:** https://zaniestp.github.io/zanyword/

- **Solo:** levels, streaks, coins and hints. Every 10th level is a boss word.
- **2 players, one phone:** Duel over the same word, or type your own in Stump me.
- **Race friends:** 2 to 4 phones, same word, live. First to 3 rounds wins.
- **Scores:** Me, This phone, and a World board for races (off until an adult switches it on).
- **15 characters** take turns on the balloons, and a demo screen plays when nobody's touching the game.
- **Read aloud:** tap the speaker to hear a clue, or the word once it's over. The game's own words and clues are recordings (`docs/voice/`). Typed words use the device's voice.
- **Class games:** teachers pick an age group or their own words, choose when the game ends, and share it with a QR code or link (Settings > Class games). Includes Listen and spell.
- **Listen and spell:** also on the home screen for anyone. Tap the speaker for the word, or the light bulb for its meaning.
- **Harder levels:** a switch in Settings, solo only.
- **Look out for:** a seagull on 20% of words, and music that changes as balloons run out.
- Made for ages 6 to 18.
- 20 seconds for each guess and 7 balloons, unless a class game or Harder levels says otherwise. IDs are up to 4 characters in any language, or emoji.
- QWERTY keyboard, or ABC with bigger keys (in Settings).

Solo and two-player work offline after the first visit. No ads, purchases or tracking.

## What's in this repo

| Folder or file | What it is |
| --- | --- |
| `docs/` | The game itself. GitHub Pages publishes this folder. No build step. |
| `docs/words.json` | The word list, made by `tools/build_words.py` |
| `docs/voice/` | Recordings of every word and clue, made by `tools/build_voice.py` |
| `docs/config.js` | The address of the race server |
| `worker/` | The race server and World board (Cloudflare Worker) |
| `android/` | The Android app: a thin wrapper (Trusted Web Activity) around the website |
| `play-store/` | Icon, pictures and text for the store listing |
| `tools/` | Word list builder, with `add.txt` and `remove.txt` |
| `.github/workflows/` | Automatic tests, and the Android build |

First-time setup, step by step: **[SETUP.md](SETUP.md)**. Change history: `CHANGELOG.txt`.

## Everyday changes

- **Change the game:** edit files in `docs/` and push. The website and the Android app both update. No Play Store upload needed.
- **Add or remove words:** edit `tools/add.txt` or `tools/remove.txt`, run `tools/build_words.py` (instructions are at the top of the file), then push.
- **Fix how a word is said:** add it to `tools/pronounce.txt` with its phonetics and run `tools/build_voice.py`. Run it after changing the words too, or new ones will have no recording.
- **Remove a rude ID from the World board:** open `/zanyword/admin.html` and enter your admin key.
- **Test on a computer:** `cd docs && python3 -m http.server 8080`, then open http://localhost:8080. Run `node --test worker/test/*.test.js` for the automatic tests.

## Good to know

- The website shares its address (`zaniestp.github.io`) with SG Bus Map. Everything zanyWord saves starts with `zanyword-`, and it only ever deletes its own files. Keep it that way.
- The game rules in `docs/core.js` are used by both the game and the server. After changing them or the words, the Worker must be redeployed too. That's automatic if it's connected to this repo.

- Class game links hold the whole game after `#class=`. Browsers never send that part to a server, and `docs/classdata.js` checks everything in it before play.

## Credits

Code: MIT licence. Many clues are adapted from WordNet 3.0, © 2006 Princeton University. Font: Grandstander (SIL Open Font License). Voice: Emma, made with Kokoro-82M (Apache 2.0). Full text in `docs/licenses.txt`.
