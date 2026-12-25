# Credits & Third-Party Attributions

**Double Check ++** is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`LICENSE`](./LICENSE).

This project bundles and relies on the following open-source software and free/public-domain assets. No non-commercial (`CC BY-NC-SA`) or non-free assets are included.

## Chess Engine

- **Stockfish 19 Lite (single-threaded WASM NNUE)** (`public/stockfish/stockfish-19-lite-single.js`, `stockfish-19-lite-single.wasm`)
  - Upstream project: [Stockfish](https://stockfishchess.org/) · WebAssembly build: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js)
  - License: **GPL-3.0** (full notice: [`public/stockfish/Copying-sf19.txt`](./public/stockfish/Copying-sf19.txt))
- **Stockfish 10 WASM & pure-JS fallbacks** (`public/stockfish/stockfish.wasm.js`, `stockfish.wasm`, `stockfish.js`)
  - Upstream project: [Stockfish](https://stockfishchess.org/) · WebAssembly/JS port: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js)
  - License: **GPL-3.0** (full notice: [`public/stockfish/Copying.txt`](./public/stockfish/Copying.txt))

## Chessboard

- **Chessground** (`@lichess-org/chessground` `^10.5.0`)
  - Source: [lichess-org/chessground](https://github.com/lichess-org/chessground)
  - License: **GPL-3.0**

## Sound Sets

4 sound sets (24 MP3 files under `public/sounds/`) are vendored locally from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/sound). The `Standard` sound set was **not** copied, and `lisp` (`CC BY-NC-SA 4.0`) was excluded.

| Set | Directory | Files Included | Author | License |
| --- | --- | --- | --- | --- |
| SFX (default) | `public/sounds/sfx/` | `Move`, `Capture`, `Check`, `Victory`, `Defeat`, `Draw` | Enigmahack | **AGPLv3+** |
| Piano | `public/sounds/piano/` | `Move`, `Capture`, `Check`, `Victory`, `Defeat`, `Draw` | Enigmahack | **AGPLv3+** |
| NES | `public/sounds/nes/` | `Move`, `Capture`, `Check`, `Victory`, `Defeat`, `Draw` | Enigmahack | **AGPLv3+** |
| Futuristic | `public/sounds/futuristic/` | `Move`, `Capture`, `Check`, `Victory`, `Defeat`, `Draw` | Enigmahack | **AGPLv3+** |

*Notes:* In all four Lichess sound sets, `Checkmate.mp3` is a symlink pointing to `Check.mp3`, and none of the four sets provide separate `Castle` or `Promote` audio files. Castling and non-capturing promotions play `Move.mp3`; capturing promotions play `Capture.mp3`; checks play `Check.mp3`; game endings play `Victory.mp3`, `Defeat.mp3`, or `Draw.mp3`.

## 2D Board Themes

8 CSS board themes (`brown`, `green`, `blue`, `grey`, `olive`, `purple`, `ic`, `marble`) are authored in CSS inside `src/index.css`. 4 additional 2D board textures are vendored locally from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/images/board) (`chessboart.svg`, licensed `CC BY-NC-SA 4.0`, and `horsey` are excluded):

| Board | Asset | Authors | License |
| --- | --- | --- | --- |
| Wood | `public/boards/wood.jpg` | lila authors | **AGPLv3+** |
| Maple | `public/boards/maple.jpg` | lila authors | **AGPLv3+** |
| Blue Marble | `public/boards/blue-marble.jpg` | lila authors | **AGPLv3+** |
| Newspaper | `public/boards/newspaper.svg` | pirouetti / lila authors | **AGPLv3+** |

## Chess Piece Sets

All 14 free/libre piece sets (168 SVG files under `public/pieces/`) are vendored locally from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece) in accordance with its `COPYING.md`. All non-commercial (`CC BY-NC-SA`) and non-free exception sets (including `totoy` and `papercut`) are excluded.

| Set | Directory | Author | License |
| --- | --- | --- | --- |
| Cburnett (default) | `public/pieces/cburnett/` | Colin M.L. Burnett | **GPLv2+** |
| Merida | `public/pieces/merida/` | Armando Hernandez Marroquin | **GPLv2+** |
| Chessnut | `public/pieces/chessnut/` | Alexis Luengas | **Apache 2.0** |
| Spatial | `public/pieces/spatial/` | Maurizio Monge | **MIT** |
| Celtic | `public/pieces/celtic/` | Maurizio Monge | **MIT** |
| Rhosgfx | `public/pieces/rhosgfx/` | RhosGFX | **CC0 1.0 (Public Domain)** |
| Fantasy | `public/pieces/fantasy/` | Maurizio Monge | **MIT** |
| Firi | `public/pieces/firi/` | James Faure | **CC BY 4.0** |
| Kiwen-Suwi | `public/pieces/kiwen-suwi/` | neverRare | **CC BY 4.0** |
| MPChess | `public/pieces/mpchess/` | Maxime Chupin | **GPLv3+** |
| Pirouetti | `public/pieces/pirouetti/` | pirouetti | **AGPLv3+** |
| Pixel | `public/pieces/pixel/` | therealqtpi | **AGPLv3+** |
| Letter | `public/pieces/letter/` | usolando | **AGPLv3+** |
| Shapes | `public/pieces/shapes/` | flugsio | **CC BY-SA 4.0** |

## Opening Data

- **Lichess Chess Openings** (`public/openings/a.tsv` – `e.tsv`, compiled into `src/data/lichessOpenings.json`)
  - Source: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (Zenodo DOI: `10.5281/zenodo.19608774`)
  - License: **CC0 1.0 Universal (Public Domain Dedication)** (notice: [`public/openings/LICENSE-CC0.txt`](./public/openings/LICENSE-CC0.txt), dataset notes: [`public/openings/README.md`](./public/openings/README.md))

## Rules Engine

- **chess.js** (`^1.4.0`) — [jhlywa/chess.js](https://github.com/jhlywa/chess.js), **BSD-2-Clause**
