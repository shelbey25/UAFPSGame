# Crimson Front

A two-player WebGL territory-control game for desktop browsers. Frat Guys take on Sorority Girls in a five-versus-five match, and each commander leads four AI teammates. Practice mode gives the other command slot to the computer.

## Explore Tuscaloosa

Choose **Walk the Quad** for a single-player golden hour walk on the full-scale map. Read the [controls and map notes](QUAD.md) or see in-game views of [Denny Chimes](previews/quad-chimes.jpg), [Gorgas Library](previews/quad-library.jpg), [its rooms](previews/library-inside.jpg) and the [sunset](previews/quad-light.jpg).

## Start a game

Use Node.js 22 or newer. On a fresh checkout, run `npm ci` once. Run `npm start` from this folder and open [the game](http://localhost:3000) in a desktop browser with WebGL 2 and graphics acceleration enabled.

- Select **Practice vs AI** to play immediately.
- Select **Host match** for two players. Share the lobby link with the second player on the same network. The link fills in the room code. They select **Join match** to begin.
- Alternatively, the second player can open the host's network address printed by the server, select **Join match**, and type the code. Both players must use the same server. A second computer's localhost address points to that computer.
- If a commander disconnects, AI takes over. Rejoin with the same link while the match is live. Select **Rematch** after the results screen to play again.
- For a different port, run `PORT=3100 npm start`. Stop the server with Ctrl+C.

The Node server is intended for a trusted local network. The public Sites build runs the simulation in a host browser Web Worker and uses a separate room service. Some Wi-Fi networks block connections between devices. Both clients can also connect from separate browser windows on one computer for testing.

## Choose your character

Open [**Characters**](previews/characters.jpg) to pick who you play and one of eight skin tones. Drag the turntable to spin it and scroll to look closer. Your choice is saved in this browser.

| Side           | Characters                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Frat Guys      | **Frat Guy 1** wears a crimson polo, khaki shorts and a backwards cap. **Frat Guy 2** wears a navy blazer and a red tie.             |
| Sorority Girls | **Sorority Girl 1** wears a navy top and a white pleated skirt. **Sorority Girl 2** wears a red ruffled romper and tall white boots. |

Your character decides your side in practice and when you host. Whoever joins leads the other side, as the character they last chose for it. You can also give each AI teammate a character and skin tone on **Teammates**. Characters differ only in looks. A change shows up in your next match, or when you rejoin the current one.

## Win the match

The Frat Guys start with A and the Sorority Girls with E. Approach a terminal on foot and **hold E for eight uninterrupted seconds** within the small illuminated ring. Leaving, releasing the key, firing, reloading or an enemy entering the ring resets the attempt. One operator must complete the hold. A second teammate cannot shorten it. Control transfers directly at completion.

Each checkpoint earns one point per second. Reach 600 points, lead after seven minutes or eliminate every opposing player while they hold no checkpoints. If your team loses its last checkpoint, surviving players can retake one. Until then, dead players wait on standby. AI teammates automatically return after six seconds at the nearest friendly checkpoint that is not under capture.

## Choose a respawn

After each death, use the [deployment map](previews/redeploy.png), select a terminal in the list or press its **A–E** key. Only terminals your team owns are available. You can change your choice during the four-second countdown. If you wait until the timer ends, choosing a terminal deploys you immediately. Losing the selected terminal cancels that choice. Press **M** to manage the squad while waiting.

A terminal turns amber and **locks while an opponent there is holding E to capture it**. Nobody on your team can return there until they let go, and a choice already made for it is cancelled. Contesting the ring stops the capture but does not unlock the terminal while the key is down. An opponent who is only standing nearby does not lock it.

Every commander returns with full magazines and the standard reserve plus one extra magazine per weapon for each respawn so far this match. For example, the rifle starts with 150 reserve rounds, gets 180 on the first return and 210 on the second. This bonus resets at the start of a new match. Respawning preserves both the 30-second terminal refill timer and equipment cooldowns.

## Before deployment

Use **Loadout** to pick your starting weapon and shared attachment. Click a slot and select an item. Q and F hold two distinct throwables. Z holds one trap. Only human commanders deploy gadgets. All cooldowns appear in the locker and on the HUD. Swapping equipment or respawning preserves cooldowns.

| Slot    | Choices                                                                                         | Cooldown               |
| ------- | ----------------------------------------------------------------------------------------------- | ---------------------- |
| Q and F | Smoke, flash, shockwave, proximity mine, shield bubble, pulse scan, med mist, stasis, EMP, frag | 16–28 seconds per slot |
| Z       | Spikes, poison gas, barrier, snare, alarm                                                       | 36–48 seconds          |

Pick one attachment. It works with all three weapons.

| Attachment | Effect                                                                                                                                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Laser      | Tightens the aim from the hip, most of all on the move                                                                                                                                                           |
| Thermal    | Shows opponents through smoke while you aim                                                                                                                                                                      |
| Stabilizer | Reduces recoil and slows how fast the aim opens up as you fire                                                                                                                                                   |
| Knockback  | Each hit shoves the opponent away: about 0.8 m with the rifle, 1.1 m with the pistol and 2.6 m with the sniper                                                                                                   |
| Marker     | Each hit marks the opponent for your team for five seconds, as a scan does                                                                                                                                       |
| Explosive  | Rounds burst where they land. A body hit deals 32 instead of 28 with the rifle, 41 instead of 36 with the pistol and 98 instead of 87 with the sniper. Opponents within 2.2 m take a few points of splash damage |

Knockback does not move Joyride riders or anyone under spawn protection. Walls, barriers and shield bubbles stop the splash from explosive rounds. AI teammates hit for less, so their knockback and splash are weaker too.

A bubble blocks shots in both directions. A barrier blocks movement and shots. Place it on a level surface away from terminals. Deploying a trap replaces your previous trap. Shockwaves can also launch you.

A **pulse scan** covers an 18 m radius for eight seconds. An **alarm** triggers within 5 m on its floor and then scans a 14 m radius for twelve seconds. During either scan, a red diamond tracks opponents in your view through walls and floors. Any part of a marked opponent's body that is behind something shows as a **solid red shape with a bright outline**, while parts in plain view look normal. Smoke counts as cover. Red dots also appear on the tactical map and minimap. Only the team that marked them sees any of this. Tracking continues for **three seconds** after an opponent leaves the last active scan or the field expires. Re-entry refreshes the timer.

On **Teammates**, select Atlas, Echo, Nova or Scout. Pick a character, skin tone, weapon and attachment for each. Rifle users favor medium range. Snipers engage at longer distances and pistol users move faster and close the gap. Teammates can use all six attachments. Teammate equipment stays locked through the match, including reconnects.

## Aim and fire

The crosshair shows where a round can land. It opens up while you hold the trigger, move or jump, and closes about half a second after you stop. Aim down the sights, crouch or fire in short bursts to keep it tight. The first aimed shot goes where you point it. Each shot also kicks your view up and a little to the side, and the view settles by itself.

Rounds drop a little on long shots. The rifle hits where you aim out to about 50 m, then lands 25 cm low at 80 m. The sniper lands 13 cm low at 100 m, 63 cm at 150 m and 1.4 m at 200 m, and the marks under the middle of the scope show where to aim at each of those distances. Rifle damage fades from full at 40 m to 70% at 90 m, and pistol damage from full at 20 m to 60% at 55 m. The sniper hits equally hard at any range.

## Throw a gadget

Hold **Q** or **F** to line up a throw. A line shows the path the gadget will take, bounces included, and a ring shows the area it will cover. Release the key or left-click to throw. Right-click or pick a weapon to put it away. A quick tap throws right away. The ring stays up until the gadget lands or goes off. Only you see it.

## Command the team

Press **M** to select a teammate by marker or name, or choose **All four**. Click a destination to move and hold. Shift-click queues up to five stops. Choose **Attack** or **Defend** and click a terminal to assign that objective. **Hunt** pursues opponents, **Follow** regroups the selection, and **Auto** restores autonomous play. Orders are private to your team. The map runs in real time.

## Ride a Joyride

[Joyride golf carts](previews/joyride.png) are parked around campus and shown in gold on the map. Walk up to one and press **E** to get in, then press it again to hop out. Each cart has four seats including the driver, a front passenger and two rear riders. The first person aboard drives.

- Press **X** to move to the next seat. If a teammate is already there, the two of you trade places.
- Everyone except the driver can aim, fire and reload while riding. Gadgets stay stowed until you get out.
- Press **G** to call your squad. The first three to reach you fill the empty seats and shoot from them.
- If you move to a passenger seat, a teammate aboard takes the wheel. They follow the map orders you gave them, or head for the nearest terminal your team does not hold.
- Hitting an opponent at more than 32 km/h hurts them.

The panel above your ammo shows who is in each seat and how much damage the cart can still take. A cart starts with 500 health. When a rider is shot, the cart absorbs 44% of the damage. Smoke means it is in trouble. At a quarter health it catches fire and [explodes](previews/joyride-blast.png) within five seconds, so bail out. The blast kills everyone still aboard, injures the attacker's opponents within eight metres and can set off other carts. A new cart appears where the old one was first parked after 20 seconds.

Teammates never damage a cart their own side is using. An empty cart belongs to nobody, so either team can take it or destroy it. AI opponents fire at riders but do not use carts themselves.

## Fight inside Gorgas Library

[Gorgas Library](previews/library-inside.jpg) is open on every floor. The front steps lead to floor 2 and the street doors to floor 1. Four stairwells run from the basement to floor 3. The minimap shows the floor you are on. While you are inside, map orders within the building send teammates to your floor.

- **Windows and glass doors** stop you at walking pace. Shoot them out, or sprint and jump to crash through. For a glass door or partition, sprinting is enough. Falling never hurts you, so a window on any floor is a way out.
- **Lights** go out when they are shot, and the room gets darker. The basement is the dimmest floor and has no windows.
- Rounds pass through glass at full strength. Thrown gadgets break it too, but lose some speed. The throwing line takes that into account.
- Frags, mines, shockwaves, explosive rounds and exploding carts break the glass and lights around them.

Broken glass and lights stay broken until the match ends.

## Ammo and refitting

Everyone drops their loaded and reserve ammunition on death. Walk over a gold ammo case to collect its rounds. Each pickup goes to the corresponding reserve. Press **B** at any friendly terminal to refill your magazines and reserves. A successful terminal refill starts a personal 30-second cooldown across all checkpoints. Teammates use finite ammunition, collect compatible drops and visit checkpoints when low.

Press **L** at a friendly terminal to change your own equipment and select **Apply loadout**. The match continues while you edit. Refitting preserves your ammo and cooldowns. Health starts recovering after six seconds without damage.

## Controls

| Control                       | Action                                                                      |
| ----------------------------- | --------------------------------------------------------------------------- |
| W A S D, mouse                | Move and look. Click the game to capture the pointer.                       |
| Left click / V                | Fire / hold to aim. Holding right-click also works.                          |
| Shift, C or Ctrl, Space       | Sprint, crouch, jump. A running jump breaks library windows.                |
| 1 / 2 / 3                     | AR-28 rifle / SR-7 sniper / P-12 pistol                                     |
| R                             | Reload. Reloading with rounds left is faster and retains a chambered round. |
| Q / F                         | Hold to line up a throw, release to throw it. Right-click cancels.          |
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

See the [Joyride](previews/joyride.png), [lounge](previews/lounge.png), [stadium](previews/stadium.png), [shield bubble](previews/checkpoint.png), [loadout](previews/loadout.png) and [teammates](previews/teammates.png). These older screenshots show the previous arena. The [earlier golden-hour preview](previews/golden-hour.mp4) uses scripted camera movement and predates the interiors and terminal update. Compare the same view of the Quad [before](previews/quad-before.png) and [after](previews/quad-golden-hour.png) the lighting and modeling update.

Open **Settings** with the gear on the title screen or from the match menu. Changes are saved in this browser.

- **Render scale** controls the internal resolution. Try 0.75 on slower GPUs. Hardware acceleration makes a large difference. The first session loads roughly 50 MB of local surface maps, sky data and characters.
- **Volumetric haze** sets the density of the sunlit fog. The default is 1. Lower it toward 0.45 to improve visibility in the distance.
- **Motion blur** affects camera movement. Set it to 0 to switch it off. Aiming disables blur automatically. The weapon and HUD stay sharp.
- **Lens effects & distortion** toggles the lens effects. **Reduce flash brightness** dims the flash overlay, fire particles and burst lighting.

## The arena

Combat uses the same full-scale landscape as [Walk the Quad](QUAD.md). Both read the mapped roads, paths, building outlines and trees in `public/quad.json`. The game places five terminals and six four-seat [Joyrides](previews/quad-joyride.jpg) in that landscape. The two teams start within boarding distance of a parked cart. Pedestrians only appear in the walking tour.

Press **M** to see the tactical map. The gold stair marks identify 136 buildings with fictional two-storey play spaces. Walk through the signed entrance and take the stairs to reach the upper gallery. The minimap zooms and follows your floor. Floor slabs block shots and separate pickups and equipment. Squad members can follow orders up and down the stairs. Of the landmark buildings, only [Gorgas Library](#fight-inside-gorgas-library) is open throughout. The others keep the tour’s limited access.

The current map supersedes the compressed layout from the original KMZ and text offsets. The [geometry notes](map-tools/SOURCE.md) describe the projection and its limits. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Development

- `npm test` runs the simulation tests. With the server running, `npm run test:live` opens three loopback clients to test room membership, order privacy, movement synchronization, disconnects, and practice isolation.
- `server.js` serves the game and runs a 30 Hz authoritative simulation. Clients send input and receive snapshots at 15 Hz during play.
- `game.js` and `equipment.js` run the match and equipment logic. `navigation.js` handles squad and vehicle routing.
- `public/ballistics.js` sets how recoil, aim, falling rounds and thrown gadgets behave. The server and the client share it, so the crosshair and the throwing line match what happens. `public/arc.js` draws the line and the ring.
- `public/arena.js` and `public/world.js` provide shared collision geometry and movement. `public/landscape.js` builds the environment in both modes. The walking tour alone imports `crowd.js`. The simulation uses the precomputed static scenery in `props.json`.
- `public/lofts.js` fits rooms to mapped shells and supplies the same oriented boxes to navigation, collision, the tactical map and `loft-art.js`. `public/cart.js` and `public/fleet.js` model and animate the Joyrides.
- `public/gorgas.js` is the plan of Gorgas Library, with its walls, stairs, windows, lamps and furniture. The simulation, the maps and the renderer all read it. `gorgas-rooms.js` and `gorgas-shell.js` build the inside and the outside, `gorgas-finishes.js` holds the materials and `gorgas-glass.js` the panes and their pieces. `gorgas-light.js` works out how much light reaches each spot, and does so again when a lamp is shot out. `gorgas-art.js` ties these together. `stroll.js` gives the walking tour the same collision in there.
- `public/materials.js` layers large-scale weathering over tiled PBR textures. A low directional light lines up with the HDR sky. A cached 4096 × 2048 shadow map handles fixed objects and a separate 2048 × 2048 map follows nearby moving objects.
- `public/camera.js` traces 12, 26 or 40 samples per fog pixel through the sun shadows at half width and height. The final pass combines the scene, depth-aware camera blur, contact shadows, bloom, the weapon layer, a warm color grade and ACES tone mapping.
- `public/characters.js` loads the four characters from `public/assets/characters` and moves them with a nine-joint skeleton. Each file holds separate arms for rifles, pistols and the steering wheel, and a lighter version of the whole person for distance and shadows. One shader colors every skin tone. `public/stage.js` draws the menu turntable and portraits.
- `public/xray.js` redraws marked opponents against the finished depth buffer to find the parts that are covered. The final pass in `camera.js` paints those parts red. It adds no work while nobody is marked.
- `public/particles.js` uses instanced GPU particles for sparks, dust, muzzle flashes, smoke, gas and explosive bursts. Flash grenades, triggered traps and explosive rounds produce the bursts. Damage and hit detection are still controlled by the simulation. `public/render.js` animates the scene and integrates these effects.
- `public/app.js`, `map.js`, and `audio.js` handle controls, UI, squad orders and synthesized effects. [ART.md](ART.md) explains where the menu pictures come from.
- Dependencies are Three.js, ws and Fontsource packages for Anton, Barlow Condensed and Inter. All runtime assets are served locally.

## Material credits

The textures and HDR environment in `public/assets/surfaces` come from [Poly Haven under CC0](https://polyhaven.com/license).

- The sky uses [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) by Greg Zaal and Jarod Guest.
- The original six surface sets are [Red Brick 03](https://polyhaven.com/a/red_brick_03), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Concrete Pavement 03](https://polyhaven.com/a/concrete_pavement_03), [Leafy Grass](https://polyhaven.com/a/leafy_grass), [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) and [Metal Plate](https://polyhaven.com/a/metal_plate). Each includes 1K color, OpenGL normal and packed occlusion, roughness and metalness maps.

The four characters were made for this game. Their bodies start from the [MakeHuman](http://www.makehumancommunity.org) base mesh, which is [CC0](https://creativecommons.org/publicdomain/zero/1.0/). [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT) compresses the files, and the decoder that comes with Three.js reads them.
