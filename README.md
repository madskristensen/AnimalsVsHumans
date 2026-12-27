# Animals vs Humans

A 2D arcade game inspired by a handwritten game-design notebook. Choose Animal or Human and start in Land, Sky, or Ocean. In **Adventure**, travel right, defeat the rival, and earn XP for your chosen side. Biomes and weather change as you advance. In **Local duel**, two people share the same screen; duels don't earn XP.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | WASD | Arrow keys |
| Jump | Space | `/` |
| Boost | Left Shift | Right Shift |
| Attack | F | `.` |
| Use human gear | E | `,` |

Tablets and phones can use the on-screen pads. Watch for the rival's yellow wind-up ring: step away or jump, then counter. Boost, jumping, and attacks use stamina. XP is saved separately for both sides in this browser's storage; the current stage is not saved.

## Play offline or install

Open the [GitHub Pages game](https://madskristensen.github.io/AnimalsVsHumans/) while online and wait for **Ready to play offline on this device**. Use **Install game** or your browser's install option. On iPhone or iPad, use Safari's Share menu and choose **Add to Home Screen**. Open the installed copy online once before taking it offline. Clearing site data can remove both the downloaded game and its XP. There are no accounts, backend, analytics, or external game assets.

## Notebook choices

- Levels 1 to 50 use cumulative XP (100 XP per level number, with level 1 available from the start). Victories award 50, 150, 250, 350, 450, or 550 XP based on the rival's tier. Gear, animals, and stats change at levels 10, 20, 30, 40, and 50.
- The item roster gives the trampoline at level 20 and grappling hook at level 30; the control sketch appears to swap them. The game follows the roster. Human starting HP is read as 50 and bomber HP as 80. Vehicle HP and armor are extra shield; the tank and bomber's unlisted ranges are arcade tuning values.
- PvP is same-device, and the adventure uses a computer rival. Arena scale and weather effects are tuned for the screen rather than a physical-size conversion.

## Development

No build or packages are required. Serve the repository root using any static file server on `localhost` to test the service worker; opening `index.html` directly does not support it. Run `node --test rules.test.mjs` to test the progression and stage rules. When changing shipped assets, bump the cache version in `sw.js` and update the precache list if files were added or removed. GitHub Pages publishes from the root of `main`.