# Alphabet Animals

An iPad game for learning the alphabet, which works without internet. Each level teaches three letters with an animal for each, then tests them twice. One mistake goes back to A B C.
Owner: Alma Peterson. Purpose and scope: [docs/brief.md](docs/brief.md).

## Run and test
Needs Node 22+ and Python 3. There is nothing to install.

    npm start    # play at http://localhost:8081
    npm test
    npm run build    # after ANY change in public/: refreshes the offline file list

## Change the game
- Animals: `public/letters.js`, pictures in `public/art/` (drawn by `python3 scripts/draw_art.py`)
- Voice: replace any `public/voice/sound-a.mp3` or `name-ant.mp3` with your own recording of the same name
- Letters per level and tests per level: `rules` in `public/game.js`
- Turn features off: `public/flags.js`

## Put it on an iPad (needs Wi-Fi once)
Address: https://almapeterson.github.io/alphabet-animals/ (published from `main` when tests pass)
1. Open it in Safari. Tap Share, then Add to Home Screen.
2. While still on Wi-Fi, open it **from the new icon** and wait for "Ready to play without internet".

To update, tap **Check for updates** on the home screen. To roll back, publish the earlier commit.

## How it fits together
`letters.js` (content) and `game.js` (rules, no screen code) feed `app.js` (screen and taps). `voice.js` plays the letter sounds and animal names in `public/voice/`, `feedback.js` makes sounds and confetti, `offline.js` and `sw.js` handle offline play and updates. All pictures are our own drawings. The letter sounds are from [Letter Sounds](https://github.com/bblodget/Letter_Sounds) by Bob and Brandon Blodget (GPL 3.0, see `public/voice/LICENSE.txt`). The animal names were made with Kokoro (Apache 2.0). Started from the sister game, Word Match.
