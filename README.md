# Christmas lucky draw

A lucky draw and gift exchange page whose whole scene is drawn in ASCII characters.
Open `index.html` in a browser; there is no build step and nothing to install.

| File | What it holds |
| --- | --- |
| `index.html` | Page structure |
| `css/style.css` | Controls and layout |
| `js/engine.js` | ASCII screen (WebGL2, with a plain canvas fallback) and large lettering |
| `js/themes.js` | The six festivals: colours, scenery, passers-by, fireworks figures, tunes and wording |
| `js/scene.js` | Globe, lake, Christmas village, fireworks and the draw timeline |
| `js/audio.js` | Synthesised sound |
| `js/app.js` | Names, prizes, results, saving |

- Draws use `crypto.getRandomValues` with rejection sampling and a Fisher-Yates shuffle.
- A gift exchange is one closed loop of shuffled names, so nobody draws themselves.
- Everything is saved in the browser's localStorage only.
- The pointer lights the scene, stirs the snow and lake, and tips the globe. Click the globe, tree, sleigh, lake or sky.
- Characters are sized so about 76,000 fill the screen, on a phone or a 4K TV. A slow device gets larger ones by itself.
- Setup, Prizes: each prize has its own Names per round (1 to 50) and Spin seconds (2 to 600), the time the globe whirls before the lot comes out. A gift exchange, or a draw without prizes, has one spin time of its own.
- Fireworks take turns: star, forked spokes, round shell.
- The menu bar slides in when the pointer nears the top edge (tap the small handle on a phone).
- Pick a festival from Theme in the menu bar. Sample prizes change with it; your own names, prizes and results stay.
- Keys: Space or Enter draws (again to skip), Esc goes back, T changes the theme.
