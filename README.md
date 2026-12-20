# Fighter Arena

## Browser game (recommended)

Play online: https://fighter-arena-update.vercel.app

Open `index.html` directly, or run:

```bash
./run-game.sh
```

The browser version runs locally and can be deployed directly to Vercel.

A polished local two-player fighting game built with C++17, SFML 3, and CMake.

## Features

- Local 1v1 combat for two players
- Kratos and Sub-Zero fighter selection
- Walking, jumping, attacking, hit reactions, and health
- Best-of-three rounds
- Main menu, character selection, pause, and match-result screens
- Persistent match history in `match-history.txt`
- Clean OOP structure with separate `Game` and `Fighter` classes

## Controls

| Action | Player 1 | Player 2 |
|---|---|---|
| Move | A / D | Left / Right |
| Jump | W | Up |
| Attack | F | / |
| Pause | Esc | Esc |

Use Up/Down and Enter in menus. In character selection, Player 1 uses A/D, Player 2 uses Left/Right, and Enter starts the match.

## Build

```bash
sudo apt install build-essential cmake libsfml-dev
cmake -S . -B build
cmake --build build -j
./build/FighterArena
```

## Credits

Built as an enhanced C++ OOP project inspired by the original Fighting Game community project.
