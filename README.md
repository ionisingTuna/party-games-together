# party games together

A pile of small party games in one page. One phone gets passed round the group, no accounts, no downloads, no server.

Everything is plain HTML, CSS and JavaScript modules. There is no build step and there are no dependencies, so it runs from any static file server.

## Run it

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080` on the phone, or on your laptop and use the browser's device toolbar.

Because it uses ES modules, it needs to be served over http rather than opened as a `file://` page.

## Games ready now

Pass and play, three to eight players:

- Doodle Liar: everyone draws the same word except one player, then vote for the faker
- Bad Captions: one strange generated picture, everyone writes a caption, vote for the best
- Who Said That: same question, secret answers, then guess who wrote each one
- Most Likely To: a prompt, a secret vote, every vote received is a point
- Wavelength Dial: one player sees the target on a spectrum and gives a clue, everyone else slides the dial
- Emoji Plot: describe a film in emoji only, everyone else picks the title from four options
- Liar's Ranking: the group ranks five things, one player has a secret different order
- Secret Mission: get somebody else to say your hidden word without saying it yourself
- The Price Is Wrong: guess what an odd object costs, closest wins the round
- Sketch Relay: three seconds to look at a drawing, then copy it from memory, player to player
- Timeline: five events, oldest first, everyone builds the order on their own
- Movie in 3 Words: describe a film in exactly three words, everyone else types a guess

## On the way

Seven real-time games (Bumper Balls, Paint Grab, Hot Potato Tag, Kart Scramble, Flashlight Hunt, Cannon Duel, Lava Hop) need a shared room server so five phones can play together. They come after the pass-and-play set.

## Layout

```
index.html               shell, top bar, mount point
styles.css               theme tokens first, then components
app.js                   hash router and the hub
play.js                  shared pass-and-play pieces: setup, handoffs, scoreboards
games.js                 the lineup
dom.js                   small element helper
pad.js                   finger drawing pad
picture.js               the generated picture for Bad Captions
sketches.js              line drawings and the similarity score for Sketch Relay
films.js                 film titles for the guessing games
game-*.js                one module per game
```

## Adding a game

A game module default-exports `{ id, mount(root, ctx) }` and returns a cleanup function. `mount` gets an empty element and a `ctx` with `goHome`. Import the helpers from `play.js` for the player setup screen, handoff screens, progress dots and the scoreboard, then add a card to `GAMES` in `games.js`.

Keep to the theme tokens in `styles.css` rather than one-off colours, keep tap targets at 48px or more, and check it on a 390px wide screen before calling it done.

## Notes

- Prices in The Price Is Wrong are rough typical prices in euro, editable in `game-price-is-wrong.js`.
- Timeline dates are fixed historical years in `game-timeline.js`.
- The picture in Bad Captions and the drawings in Sketch Relay are generated on a canvas, so there are no image assets to load.
