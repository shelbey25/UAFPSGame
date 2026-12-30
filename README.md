# Crimson Front

A two-player WebGL territory-control game for desktop browsers. Each commander leads four AI teammates in a five-versus-five match. Practice mode gives the other command slot to the computer.

## Start a game

Use Node.js 22 or newer. On a fresh checkout, run `npm ci` once. Run `npm start` from this folder and open [the game](http://localhost:3000) in a desktop browser with WebGL 2 and graphics acceleration enabled.

- Select **Practice vs AI** to play immediately.
- Select **Host match** for two players. Share the lobby link with the second player on the same network. The link fills in the room code. They select **Join match** to begin.
- Alternatively, the second player can open the host's network address printed by the server, select **Join match**, and type the code. Both players must use the same server. A second computer's localhost address points to that computer.
- If a commander disconnects, AI takes over. Rejoin with the same link while the match is live. Select **Rematch** after the results screen to play again.
- For a different port, run `PORT=3100 npm start`. Stop the server with Ctrl+C.

The server is intended for a trusted local network. A public matchmaking or relay service is not included. Some Wi-Fi networks block connections between devices. Both clients can also connect from separate browser windows on one computer for testing.

## Win the match

Crimson starts with A and Cobalt with E. Approach a terminal on foot and **hold E for eight uninterrupted seconds** within the small illuminated ring. Leaving, releasing the key, firing, reloading or an enemy entering the ring resets the attempt. One operator must complete the hold. A second teammate cannot shorten it. Control transfers directly at completion.

Each checkpoint earns one point per second. Reach 600 points, lead after seven minutes or eliminate every opposing player while they hold no checkpoints. If your team loses its last checkpoint, surviving players can retake one. Until then, dead players wait on standby. AI teammates automatically return at the nearest friendly checkpoint after six seconds.

## Choose a respawn

After each death, use the [deployment map](previews/redeploy.png), select a terminal in the list or press its **A–E** key. Only terminals your team owns are available. You can change your choice during the four-second countdown. If you wait until the timer ends, choosing a terminal deploys you immediately. Losing the selected terminal cancels that choice. Press **M** to manage the squad while waiting.

Every commander returns with full magazines and the standard reserve plus one extra magazine per weapon for each respawn so far this match. For example, the rifle starts with 150 reserve rounds, gets 180 on the first return and 210 on the second. This bonus resets at the start of a new match. Respawning preserves both the 30-second terminal refill timer and equipment cooldowns.

## Before deployment

Use **Loadout** to pick your starting weapon and shared attachment. Click a slot and select an item. Q and F hold two distinct throwables. Z holds one trap. Only human commanders deploy gadgets. All cooldowns appear in the locker and on the HUD. Swapping equipment or respawning preserves cooldowns.

| Slot    | Choices                                                                                         | Cooldown               |
| ------- | ----------------------------------------------------------------------------------------------- | ---------------------- |
| Q and F | Smoke, flash, shockwave, proximity mine, shield bubble, pulse scan, med mist, stasis, EMP, frag | 16–28 seconds per slot |
| Z       | Spikes, poison gas, barrier, snare, alarm                                                       | 36–48 seconds          |

A bubble blocks shots in both directions. A barrier blocks movement and shots. Place it on open ground away from terminals. Deploying a trap replaces your previous trap. Shockwaves can also launch you. Pulse scans and alarms mark opponents on your map.

On **Teammates**, select Atlas, Echo, Nova or Scout. Pick a weapon and attachment for each. Rifle users favor medium range. Snipers engage at longer distances and pistol users move faster and close the gap. Laser sights improve accuracy in motion, thermal optics detect through smoke and stabilizers improve follow-up shots. Teammate equipment stays locked through the match, including reconnects.

## Command the team

Press **M** to select a teammate by marker or name, or choose **All four**. Click a destination to move and hold. Shift-click queues up to five stops. Choose **Attack** or **Defend** and click a terminal to assign that objective. **Hunt** pursues opponents, **Follow** regroups the selection, and **Auto** restores autonomous play. Orders are private to your team. The map runs in real time.

## Ride a Joyride

[Joyride golf carts](previews/joyride.png) are parked around campus and shown in gold on the map. Walk up to one and press **E** to get in, then press it again to hop out. Each cart seats four: the driver, a front passenger, the middle row and the back row. The first person aboard drives.

- Press **X** to move to the next seat. If a teammate is already there, the two of you trade places.
- Everyone except the driver can aim, fire and reload while riding. Gadgets stay stowed until you get out.
- Press **G** to call your squad. The first three to reach you fill the empty seats and shoot from them.
- If you move to a passenger seat, a teammate aboard takes the wheel. They follow the map orders you gave them, or head for the nearest terminal your team does not hold.
- Hitting an opponent at more than 32 km/h hurts them.

The panel above your ammo shows who is in each seat and how much damage the cart can still take. A cart starts with 500 health. When a rider is shot, the cart absorbs 44% of the damage. Smoke means it is in trouble. At a quarter health it catches fire and [explodes](previews/joyride-blast.png) within five seconds, so bail out. The blast kills everyone still aboard, injures the attacker's opponents within eight metres and can set off other carts. A new cart appears where the old one was first parked after 20 seconds.

Teammates never damage a cart their own side is using. An empty cart belongs to nobody, so either team can take it or destroy it. AI opponents fire at riders but do not use carts themselves.

## Ammo and refitting

Everyone drops their loaded and reserve ammunition on death. Walk over a gold ammo case to collect its rounds. Each pickup goes to the corresponding reserve. Press **B** at any friendly terminal to refill your magazines and reserves. A successful terminal refill starts a personal 30-second cooldown across all checkpoints. Teammates use finite ammunition, collect compatible drops and visit checkpoints when low.

Press **L** at a friendly terminal to change your own equipment and select **Apply loadout**. The match continues while you edit. Refitting preserves your ammo and cooldowns. Health starts recovering after six seconds without damage.

## Controls

| Control                       | Action                                                                      |
| ----------------------------- | --------------------------------------------------------------------------- |
| W A S D, mouse                | Move and look. Click the game to capture the pointer.                       |
| Left click / V                | Fire / toggle aim. Holding right-click also works.                          |
| Shift, C or Ctrl, Space       | Sprint, crouch, jump                                                        |
| 1 / 2 / 3                     | AR-28 rifle / SR-7 sniper / P-12 pistol                                     |
| R                             | Reload. Reloading with rounds left is faster and retains a chambered round. |
| Q / F                         | Use equipped throwables                                                     |
| Z                             | Deploy equipped trap                                                        |
| A–E while down                | Choose a friendly terminal to respawn                                       |
| Hold E                        | Capture at a terminal for 8 seconds                                         |
| B / L                         | Collect ammo / edit commander equipment at a friendly terminal              |
| E                             | Get in or out of a nearby Joyride away from the terminal                    |
| W S, A D, Space while driving | Accelerate and reverse, steer, brake                                        |
| X in a Joyride                | Move to the next seat                                                       |
| M / G                         | Command map / regroup all four teammates or call them aboard                |
| Tab                           | Hold to see the scoreboard                                                  |
| Esc or P                      | Match menu. Practice pauses. Multiplayer continues.                         |

## Graphics and performance

The [loadout bar](previews/loadout-bar.png) shows loaded rounds and selection keys for all three weapons. The raised slot marks the active weapon. Gadget icons dim and show seconds left as they recharge. The right meter tracks the active magazine or reload progress.

See the [Joyride](previews/joyride.png), [lounge](previews/lounge.png), [stadium](previews/stadium.png), [shield bubble](previews/checkpoint.png), [loadout](previews/loadout.png) and [teammates](previews/teammates.png). The [earlier golden-hour preview](previews/golden-hour.mp4) uses scripted camera movement and predates the interiors and terminal update. Compare the same view of the Quad [before](previews/quad-before.png) and [after](previews/quad-golden-hour.png) the lighting and modeling update.

Open **Settings** with the gear on the title screen or from the match menu. Changes are saved in this browser.

- **Render scale** controls the internal resolution. Try 0.75 on slower GPUs. Hardware acceleration makes a large difference. The first session loads about 18 MB of local surface maps and sky data.
- **Volumetric haze** sets the density of the sunlit fog. The default is 1. Lower it toward 0.45 to improve visibility in the distance.
- **Motion blur** affects camera movement. Set it to 0 to switch it off. Aiming disables blur automatically. The weapon and HUD stay sharp.
- **Lens flare & chromatic aberration** toggles the lens effects. **Reduce flash brightness** dims the flash overlay, fire particles and burst lighting. It also softens camera shake and removes the shockwave distortion when a cart explodes.

## The arena

The map compresses Tuscaloosa into a 316 by 216 game-metre outdoor arena. The Strip and Rounders are on the west end of University Boulevard. The stadium sits southwest of the Quad. Denny Chimes and Gorgas Library mark the south and north ends of the Quad. The Student Center lies northwest, with Fraternity Row east and Sorority Row south. All 43 building footprints have traversable ground-level spaces with front and rear openings. These include a library with stacks and reading rooms, lecture halls, lounges, residences, shops, a stadium concourse and a playing field. Upper floors and spectator seating are scenery. Interiors, distances, street connections, cover and capture zones are fictionalized. This is an independent game with original team and character designs.

The layout draws on [UA's campus map collection](https://alabamamaps.ua.edu/contemporarymaps/campus/), the [orientation map](https://parents.sl.ua.edu/wp-content/uploads/sites/29/2025/01/PandFP-OrientationMap-2025-accessible.pdf), the [Quad map](https://uagameday.com/wp-content/uploads/2019/08/Quad-map-1.pdf), and [Rounders' listing](https://roundersonthestrip.com/contact/).

## Development

- `npm test` runs the simulation tests. With the server running, `npm run test:live` opens three loopback clients to test room membership, order privacy, movement synchronization, disconnects, and practice isolation.
- `server.js` serves the game and runs a 30 Hz authoritative simulation. Clients send input and receive snapshots at 15 Hz during play.
- `game.js` owns combat, objectives, inventory and vehicles. `equipment.js` simulates gadgets using parameters in `public/rules.js`. `navigation.js` caches shared route fields, with a wider graph that keeps carts on the streets. `public/world.js` defines the campus and collision geometry used by server and client.
- `public/interiors.js` defines the floor plans shared by physics, navigation, the map and the renderer. `public/furnish.js` builds the furnishings and controls the nearest interior lights. `public/campus.js`, `grove.js` and `models.js` build the landmarks, vegetation, operators and first-person equipment. Instancing, distance culling and two detail levels for characters and carts keep the scene manageable.
- `public/cart.js` models the Joyride in code, including its lettering, stickers and the damage shader that spreads soot, embers and dents. `public/fleet.js` animates the carts: suspension, steering, smoke, fire, the explosion and its loose parts. Seats, health and timings are in `public/rules.js`.
- `public/materials.js` layers large-scale weathering over tiled PBR textures. A low directional light lines up with the HDR sky. A cached 4096 × 2048 shadow map handles fixed objects and a separate 2048 × 2048 map follows nearby moving objects.
- `public/camera.js` traces 12 samples per fog pixel through the sun shadows at half width and height. The final pass combines the scene, depth-aware camera blur, contact shadows, bloom, the weapon layer, a warm color grade and ACES tone mapping.
- `public/particles.js` uses instanced GPU particles for sparks, dust, muzzle flashes, smoke, gas, burning fuel and explosive bursts. Flash grenades and triggered traps produce the bursts. Damage and hit detection are still controlled by the simulation. `public/render.js` animates the scene and integrates these effects.
- `public/app.js`, `map.js`, and `audio.js` handle controls, UI, squad orders and synthesized effects. The [menu illustration and generation prompt](ART.md) are separate from the real-time scene.
- Dependencies are Three.js, ws and Fontsource packages for Anton, Barlow Condensed and Inter. All runtime assets are served locally.

## Material credits

The textures and HDR environment in `public/assets/surfaces` come from [Poly Haven under CC0](https://polyhaven.com/license).

- The sky uses [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) by Greg Zaal and Jarod Guest.
- The six surface sets are [Red Brick 03](https://polyhaven.com/a/red_brick_03), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Concrete Pavement 03](https://polyhaven.com/a/concrete_pavement_03), [Leafy Grass](https://polyhaven.com/a/leafy_grass), [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) and [Metal Plate](https://polyhaven.com/a/metal_plate). Each includes 1K color, OpenGL normal and packed occlusion, roughness and metalness maps.
