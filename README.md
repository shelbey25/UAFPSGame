# Crimson Front

A two-player WebGL territory-control game for desktop browsers. Each commander leads four AI teammates in a five-versus-five match. Practice mode gives the other command slot to the computer.

## Explore Tuscaloosa

Choose **Walk the Quad** for a single-player golden hour walk on the full-scale map. Read the [controls and map notes](QUAD.md) or see in-game views of [Denny Chimes](previews/quad-chimes.jpg), [Gorgas Library](previews/quad-library.jpg) and the [sunset](previews/quad-light.jpg).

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

A bubble blocks shots in both directions. A barrier blocks movement and shots. Place it on a level surface away from terminals. Deploying a trap replaces your previous trap. Shockwaves can also launch you.

A **pulse scan** covers an 18 m radius for eight seconds. An **alarm** triggers within 5 m on its floor and then scans a 14 m radius for twelve seconds. During either scan, a red diamond tracks opponents in your view through walls and floors. Red dots also appear on the tactical map and minimap. Tracking continues for **three seconds** after an opponent leaves the last active scan or the field expires. Re-entry refreshes the timer.

On **Teammates**, select Atlas, Echo, Nova or Scout. Pick a weapon and attachment for each. Rifle users favor medium range. Snipers engage at longer distances and pistol users move faster and close the gap. Laser sights improve accuracy in motion, thermal optics detect through smoke and stabilizers improve follow-up shots. Teammate equipment stays locked through the match, including reconnects.

## Command the team

Press **M** to select a teammate by marker or name, or choose **All four**. Click a destination to move and hold. Shift-click queues up to five stops. Choose **Attack** or **Defend** and click a terminal to assign that objective. **Hunt** pursues opponents, **Follow** regroups the selection, and **Auto** restores autonomous play. Orders are private to your team. The map runs in real time.

## Ammo and refitting

Everyone drops their loaded and reserve ammunition on death. Walk over a gold ammo case to collect its rounds. Each pickup goes to the corresponding reserve. Press **B** at any friendly terminal to refill your magazines and reserves. A successful terminal refill starts a personal 30-second cooldown across all checkpoints. Teammates use finite ammunition, collect compatible drops and visit checkpoints when low.

Press **L** at a friendly terminal to change your own equipment and select **Apply loadout**. The match continues while you edit. Refitting preserves your ammo and cooldowns. Health starts recovering after six seconds without damage.

## Controls

| Control                  | Action                                                                      |
| ------------------------ | --------------------------------------------------------------------------- |
| W A S D, mouse           | Move and look. Click the game to capture the pointer.                       |
| Left click               | Fire                                                                        |
| Hold V or right-click    | Aim. Release to lower the weapon and exit the scope.                         |
| Shift, C or Ctrl, Space  | Sprint, crouch, jump                                                        |
| 1 / 2 / 3                | AR-28 rifle / SR-7 sniper / P-12 pistol                                     |
| R                        | Reload. Reloading with rounds left is faster and retains a chambered round. |
| Q / F                    | Use equipped throwables                                                     |
| Z                        | Deploy equipped trap                                                        |
| A–E while down           | Choose a friendly terminal to respawn                                       |
| Hold E                   | Capture at a terminal for 8 seconds                                         |
| B / L                    | Collect ammo / edit commander equipment at a friendly terminal              |
| E                        | Enter or exit a nearby rover away from the terminal                         |
| W S, A D, Space in rover | Accelerate and reverse, steer, brake                                        |
| M / G                    | Command map / regroup all four teammates                                    |
| Tab                      | Hold to see the scoreboard                                                  |
| Esc or P                 | Match menu. Practice pauses. Multiplayer continues.                         |

## Graphics and performance

The [loadout bar](previews/loadout-bar.png) shows loaded rounds and selection keys for all three weapons. The raised slot marks the active weapon. Gadget icons dim and show seconds left as they recharge. The right meter tracks the active magazine or reload progress.

See the [lounge](previews/lounge.png), [stadium](previews/stadium.png), [shield bubble](previews/checkpoint.png), [loadout](previews/loadout.png) and [teammates](previews/teammates.png). The [earlier golden-hour preview](previews/golden-hour.mp4) uses scripted camera movement and predates the interiors and terminal update. Compare the same view of the Quad [before](previews/quad-before.png) and [after](previews/quad-golden-hour.png) the lighting and modeling update.

Open **Settings** with the gear on the title screen or from the match menu. Changes are saved in this browser.

- **Render scale** controls the internal resolution. Try 0.75 on slower GPUs. Hardware acceleration makes a large difference. The first session loads roughly 45 MB of local surface maps and sky data.
- **Volumetric haze** sets the density of the sunlit fog. The default is 1. Lower it toward 0.45 to improve visibility in the distance.
- **Motion blur** affects camera movement. Set it to 0 to switch it off. Aiming disables blur automatically. The weapon and HUD stay sharp.
- **Lens effects & distortion** toggles the lens effects. **Reduce flash brightness** dims the flash overlay, fire particles and burst lighting.

## The arena

The [tactical map](previews/tuscaloosa.png) spans 316 × 264 game metres. **Gold stair symbols** mark 35 two-storey buildings, including Rounders, Gorgas Library, Gorgas House Museum and Smith Hall. To try one near the Crimson start, enter Rounders from University Boulevard at A, turn right and walk up the [signed stairs](previews/stairs.png). No jump or interaction key is needed. The minimap zooms in and shows the floor. Return to the same stairwell to walk back down.

Upstairs windows provide views and firing lanes. Solid floors block shots, and ammo and traps stay on the surface where they land. **Follow** and **Hunt** can take AI players upstairs or downstairs. While you’re upstairs, a move order inside your building sends a teammate to that floor. Orders outside it take them back down.

The six landmark centres use the approximate points from `Tuscaloosa-Tour.kmz` and local offsets from `Tuscaloosa-Layout.txt`. One game metre represents five horizontal metres between markers. Denny Chimes anchors the south end of the Quad at C. The library sits slightly east of north at D, the smaller Gorgas House Museum is northwest of it, and Smith Hall is east. B is on Saban Field inside Bryant-Denny Stadium, southwest of Chimes. The roofed Coleman Coliseum is across campus in the southeast.

The tower uses its supplied height of 35.052 m. The supplied KMZ contains no floor plans or building meshes. Footprints, interiors, other heights, streets, cover and objectives are fictionalized for play. All 47 buildings have ground-level passages. Spectator seating is scenery. This is an independent game with original team and character designs.

Tour map references include Mapcarta and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The layout draws on [UA's campus map collection](https://alabamamaps.ua.edu/contemporarymaps/campus/), the [orientation map](https://parents.sl.ua.edu/wp-content/uploads/sites/29/2025/01/PandFP-OrientationMap-2025-accessible.pdf), the [Quad map](https://uagameday.com/wp-content/uploads/2019/08/Quad-map-1.pdf), and [Rounders' listing](https://roundersonthestrip.com/contact/).

## Development

- `npm test` runs the simulation tests. With the server running, `npm run test:live` opens three loopback clients to test room membership, order privacy, movement synchronization, disconnects, and practice isolation.
- `server.js` serves the game and runs a 30 Hz authoritative simulation. Clients send input and receive snapshots at 15 Hz during play.
- `game.js` owns combat, objectives, inventory and vehicles. `equipment.js` simulates gadgets using parameters in `public/rules.js`. `navigation.js` caches shared route fields. `public/world.js` defines the campus and collision geometry used by server and client.
- `public/interiors.js` and `public/coliseum.js` define the floor plans shared by physics, navigation, the map and the renderer. `public/furnish.js` builds the furnishings and controls the nearest interior lights. `public/campus.js`, `grove.js` and `models.js` build the landmarks, vegetation, vehicles, operators and first-person equipment. Instancing, distance culling and two character detail levels keep the scene manageable.
- `public/materials.js` layers large-scale weathering over tiled PBR textures. A low directional light lines up with the HDR sky. A cached 4096 × 2048 shadow map handles fixed objects and a separate 1024 × 1024 map follows nearby moving objects.
- `public/camera.js` traces 12, 26 or 40 samples per fog pixel through the sun shadows at half width and height. The final pass combines the scene, depth-aware camera blur, contact shadows, bloom, the weapon layer, a warm color grade and ACES tone mapping.
- `public/particles.js` uses instanced GPU particles for sparks, dust, muzzle flashes, smoke, gas and explosive bursts. Flash grenades and triggered traps produce the bursts. Damage and hit detection are still controlled by the simulation. `public/render.js` animates the scene and integrates these effects.
- `public/app.js`, `map.js`, and `audio.js` handle controls, UI, squad orders and synthesized effects. The [menu illustration and generation prompt](ART.md) are separate from the real-time scene.
- Dependencies are Three.js, ws and Fontsource packages for Anton, Barlow Condensed and Inter. All runtime assets are served locally.

## Material credits

The textures and HDR environment in `public/assets/surfaces` come from [Poly Haven under CC0](https://polyhaven.com/license).

- The sky uses [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) by Greg Zaal and Jarod Guest.
- The original six surface sets are [Red Brick 03](https://polyhaven.com/a/red_brick_03), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Concrete Pavement 03](https://polyhaven.com/a/concrete_pavement_03), [Leafy Grass](https://polyhaven.com/a/leafy_grass), [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) and [Metal Plate](https://polyhaven.com/a/metal_plate). Each includes 1K color, OpenGL normal and packed occlusion, roughness and metalness maps.
