# Walk the Quad

Choose **Walk the Quad** on the title screen. After the first frame loads, press **Start walking** to enable controls and audio. The tour is a separate, single-player experience. It runs without opening a match or connecting to a room.

| Control | Action |
| --- | --- |
| WASD, Shift, C | Walk, run or crouch |
| Mouse, drag or arrows | Look around |
| M, 1–9 | Open the map or jump to a landmark |
| Tab or Esc | Open the menu |
| P, H, F | Download a photograph, hide the interface or toggle fullscreen |

On a touch screen, use the pad on the left and drag the view on the right. Under **Camera & audio**, try **Cinematic** for more detailed light shafts, or reduce render scale for slower hardware. Turn off **Body camera** to steady the view. A single bell strike at Denny Chimes plays periodically. Distance and direction determine its loudness and stereo position.

The map is north up. Click an open area to walk from that point, or click a building to face its entrance. The nine stops include Denny Chimes, the Quad, Amelia Gayle Gorgas Library, Smith Hall, Gorgas House Museum, the President’s Mansion, the Alpha Omicron Pi house, the Walk of Champions and Bryant-Denny Stadium. A direct link such as `/walk.html?stop=3` starts at the library. Take the central aisle between the columns to go in. The [rooms](previews/library-inside.jpg) are open from the basement to floor 3, joined by four stairwells, with more doors on the street behind. The [Alpha Omicron Pi house](previews/aoii-inside.jpg) is open as well, from the basement to the bedrooms on the second floor. Nothing breaks in the tour. At the Mansion, use either curved stair approach.

## Map and scope

A local projection in metres aligns mapped building outlines, roads and paths around Denny Chimes. The tower reaches 115 feet. Seven landmarks use individually modeled facades. The other buildings use their mapped outlines with generated architecture. Gorgas Library and the Alpha Omicron Pi house can be explored on every floor, and there are short, furnished entrances at 184 other buildings. The tower itself is closed. Walking mode includes 124 animated pedestrians. Practice and multiplayer use the same full-scale landscape. They replace the pedestrian crowd with two teams, five objectives, six Joyride carts and 14 Veo bikes. In these modes, 135 buildings have fictional second floors reached by stairs.

The [map notes](map-tools/SOURCE.md) document the [OpenStreetMap data](https://www.openstreetmap.org/copyright), projection, regeneration process and estimated widths. The [model references](map-tools/REFS.md) identify the photography used to guide the landmark work. Most heights, doors, lobby layouts, plaques, trees and street furniture are interpretations. The scene has no on-site survey or Street View registration. The map database in `quad.json` is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

## Camera and materials

Both modes share a Three.js WebGL 2 pipeline. The scene renders into a half-float buffer where available, with an 8-bit fallback. A light meter adapts to changing brightness as you enter a lobby. Directional shadows, moving actors, volumetric shafts, reflections, bloom and camera motion feed the final tone-mapped image. This uses standard browser display output. The walking camera models alternating steps, torso movement, acceleration and banking. Aiming stabilizes the combat view.

Additional CC0 textures come from [Poly Haven](https://polyhaven.com/license). The tour uses [Grass Ground](https://polyhaven.com/a/grass_ground) and [Red Brick 03](https://polyhaven.com/a/red_brick_03) at 2K alongside [Brick Wall 005](https://polyhaven.com/a/brick_wall_005), [Marble Tiles](https://polyhaven.com/a/marble_tiles), [Roof Slates 02](https://polyhaven.com/a/roof_slates_02) and [Wood Floor](https://polyhaven.com/a/wood_floor) at 1K.
