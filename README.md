# Animals vs Humans

A single-player 2D arcade game inspired by a handwritten game-design notebook. Choose Animal or Human and play in Land, Sky, or Ocean. Travel right, defeat the computer rival, and earn XP for your habitat. The scenery and weather can change, but stages stay in your chosen habitat. At level 10, the Sky Owl evolves into a Vulture.

Win the level-50 finale to finish your habitat and unlock **Endless** for that side and habitat. Keep battling as long as you like, or return to it later from the menu. Scenery and weather still change, but at level 50 weather is cosmetic, and fighters, gear, and difficulty stay at level 50.

Each habitat cycles through four different-looking arenas: **Land** has Forest, Plains, Desert, and City; **Sky** has Rocky Ledge, Cloud Islands, Thunderheads, and Treetops; **Ocean** has Coral Reef, Kelp Forest, Deep Trench, and Open Sea. The new scenery doesn't add obstacles or change combat.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys or WASD | Drag the circular stick at the bottom left |
| Jump | Space | Tap Jump |
| Boost | Either Shift | Hold Boost while moving |
| Attack | F | Tap Attack when close |
| Use unlocked human gear | E | Tap the item button |

When an exclamation mark appears over your rival, step away or jump, then counter. Boost, jumping, and attacks use stamina. **Start Adventure** enters fullscreen when your browser permits it; otherwise, the arena fills the tab. Land, Sky, and Ocean each save their own XP in this browser. Animal and Human share the same XP within a habitat; the current stage is not saved. If you have an older save, habitats with a recorded clear keep level 50, and any remaining XP goes to the first habitat you start.

Choose **Practice & Tutorial** on the start screen to learn moving, jumping, boosting, attacking, and using a Lasso against a harmless practice rival. Training uses a Human in Sky and does not change XP, coins, or unlocks. Return to the menu at any time.

An original arcade theme loops during battles. Music and the attack, jump, boost, and stage-clear sounds all work offline. Use **Sound: On** in the arena to mute both music and effects.

## Human gear unlocks

The menu shows all five Human items and their unlock levels for your chosen habitat. The arena shows the next item and draws the current one beside the Human fighter, so Animal players can see what their rival is carrying. The win screen announces when you earn an item. It replaces the previous item and is usable from the next stage.

Regular and mythic items have animated effects when used. Vehicles and Running Shoes leave movement trails, and the trampoline pulses when placed or bounced on.

Fighters run on land, sky animals flap their wings, and ocean animals swim with moving tails. Humans paddle and kick in the ocean, holding their items as they swim; vehicles keep their own riding animation.

| Level | Sky | Ocean | Land |
| --- | --- | --- | --- |
| 10 | Lasso | Fishing rod | Running shoes |
| 20 | Trampoline | Fishing net | Scooter |
| 30 | Grappling hook | Canoe | Bike |
| 40 | Plane | Boat | Garbage truck |
| 50 | Bomber | Submarine | Tank |

In Land, Running Shoes automatically make the Human faster while they are the current item. No button press or stamina is needed.

In Sky, press **E** or tap **Place Trampoline** to put it on the ground ahead of the Human. Either fighter automatically bounces high when they step or land on the mat. Move off the mat to stop bouncing. Press the item button again to move it; only one trampoline stays on the field, and it resets each stage.

At level 30, Sky stages have rock obstacles with gold rings. Face a nearby ring and press **E** or tap **Grappling hook** to zip over the rock. The ring lights up when it is in reach. Without the hook, jump over the rock or go around it.

Press **E** or tap **Board** on a vehicle's item button to get in or ride it, then steer with the usual movement controls. The Plane and Bomber take off automatically. Use **Jump** to climb over rocks. Both aircraft land and the Human gets out when their timers end. Once you are in the Tank or Bomber, press **E** again or tap **Fire** to use its special attack.

## Mythic shop

Each win earns **15 coins**, and each loss costs **10 coins** (your balance never goes below zero). Reaching level 10, 20, 30, 40, or 50 in a habitat also earns **50 bonus coins**, once per milestone. Existing levels do not receive retroactive bonuses. This applies to Animal and Human in Adventure and Endless. Choose Animal to shop for Land's **Unicorn**, Sky's **Dragon**, or Ocean's **Kraken**. Choose Human to shop for the **Meteor hammer**, **Storm blaster**, or **Tidal trident** in those habitats. Each costs **1,000 coins**. The shop uses only in-game coins, and your balance and purchases are saved in this browser.

Buying a mythic creature selects it for your next Animal battle in that habitat. Use **Use regular animal** to switch back, and equip your purchased creature again for free. Mythics have at least 250 health and 100 damage (or four times the regular Animal's health and three times its damage, whichever is higher), and twice the speed stat at your habitat level. Previously purchased mythics remain owned.

Buying a Human mythic item selects it for the next Human battle in that habitat. Each deals 210 damage, recharges quickly, and uses half the stamina of ordinary attack items. Press **E** or tap the item button to use one in range. An equipped mythic item replaces the Human's usual item until you choose **Use regular item**; re-equipping is free. Mythic creatures and items are separate purchases, and can only be used by their respective sides.

## Play offline or install

Open the [GitHub Pages game](https://madskristensen.github.io/AnimalsVsHumans/) while online and wait for **Ready to play offline on this device**. Use **Install game** or your browser's install option. On iPhone or iPad, use Safari's Share menu and choose **Add to Home Screen**. Open the installed copy online once before taking it offline. Clearing site data can remove both the downloaded game and its XP. There are no accounts, backend, analytics, or external game assets.

When online, the game loads from its offline cache and checks for updates on launch and when you return to it. When an update is ready, choose **Update game** on the menu. If you are in a battle, return to **Menu** first so your battle isn't interrupted. When upgrading an older installed copy, you may need to refresh or close and reopen it once more. Don't clear site data: it contains your saved progress.

## Notebook choices

- Levels 1 to 50 use cumulative XP (100 XP per level number, with level 1 available from the start). Victories award 50, 150, 250, 350, 450, or 550 XP based on the rival's tier. Gear, animals, and stats change at levels 10, 20, 30, 40, and 50.
- The item roster gives the trampoline at level 20 and grappling hook at level 30; the control sketch appears to swap them. The game follows the roster. Human starting HP is read as 50 and bomber HP as 80. Vehicle HP and armor are extra shield; the tank and bomber's unlisted ranges are arcade tuning values.
- The adventure uses a computer rival. Arena scale and weather effects are tuned for the screen rather than a physical-size conversion.

## Gameplay references

- [Shredder's Revenge](https://www.dotemu.com/games/teenage-mutant-ninja-turtles-shredders-revenge/) is the closest genre reference: a side-scrolling brawler where character poses and attack cues matter more than precision platform jumps.
- [Celeste & Forgiveness](https://maddythorson.medium.com/celeste-forgiveness-31e4a40399f1) inspires the short input window for jumps and attacks, so a slightly early tap can still count.
- [Dead Cells on mobile](https://playdigious.com/games/dead-cells) keeps direct combat control and offers optional auto-hit and adjustable touch targets. Here, the left thumb steers with a circular stick while the right thumb attacks and jumps, without a controller or keyboard.
- [Super Mario Run](https://supermariorun.com/en/) is deliberately simpler: Mario moves automatically, so timing is the main input. This game keeps direct movement so players can approach, line up, and back away. The first encounter introduces **move**, then **attack**, then **dodge** as those actions become relevant.
- [Leo's Fortune on iPad](https://uk.pcmag.com/ipad-apps/57857/leos-fortune-for-ipad) uses a forgiving float instead of a precise jump. Here, a brief buffer lets a quick or slightly early tap register. The [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) also recommend large, spaced touch targets and cues that don't rely on color alone.

## Development

On Windows with Node.js installed, double-click `play-local.cmd` to open the game at [127.0.0.1:8097](http://127.0.0.1:8097/). The launcher doesn't download anything. Press Ctrl+C in its window to stop it. You can also run `play-local.cmd 8098` to use another port. The browser keeps XP for this address separate from the old `localhost` preview.

The site itself has no build or dependencies. You can also serve the repository root with any static file server on `localhost` to test the service worker; opening `index.html` directly does not support it. Run `node --test rules.test.mjs sw.test.mjs` to test the game rules and offline updates. Update the service worker's precache list if shipped assets are added or removed; the deployment workflow automatically versions the cache with the commit SHA. If Edge or Chrome shows a cached version during development, use **DevTools > Application > Service Workers > Bypass for network** and reload. Uncheck it when testing offline. Every push to `main` runs the tests and deploys the site to GitHub Pages using Actions; the workflow can also be started manually.
