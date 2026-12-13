# Skybreak · 云海突围

**English** · [简体中文](README.zh-CN.md)

Skybreak is a mouse-controlled arcade shooter built with Three.js. Leave it idle and a formation cruises over the islands. Hover over the launch button and the same stretch of ocean becomes the first of five stages.

![Skybreak title screen with a silver aircraft between two islands and the cyan launch button below](preview/title.jpg)

## Play offline

1. Download [index.html](index.html) as a file, or extract the repository ZIP. Open the local HTML file in a desktop browser with **WebGL 2** enabled. The file is about 22.25 MiB and contains the entire game. No server, install or network connection is required.
2. Hold the pointer over **悬停出击** (Launch) near the bottom center for about 0.8 seconds. If the title has faded, move back to that spot.
3. Move the mouse to steer. The aircraft fires automatically and takes time to reach the pointer. Watch the **small ring on the fuselage** as you dodge. Bullets can pass over the wings.

The interface is in Simplified Chinese. All controls use hover, including the menus.

| On screen | What it does |
| --- | --- |
| Ⅱ / 悬停继续 | Hover over the pause icon at the top right of the playfield for about 0.6 seconds. Review the [pickup guide](preview/pickups.jpg) and hover over Continue to resume. |
| 重试本关 / 再战首领 | Retry the stage or, once reached, the boss. You return at full health with the score and loadout recorded at the checkpoint. |
| 返回巡航 / 再飞一次 | Leave the run for cruise mode, or start a fresh run after winning. |

Checkpoints and scores live in memory. Reloading the page or switching wallpapers ends the session.

| Stage 1 · Escort formation | Stage 1 · Boss airdrop |
| :---: | :---: |
| [![Enemy formation and the central hit marker](preview/escort.jpg)](preview/escort.jpg) | [![A speed boost drops during the first boss fight](preview/airdrop.jpg)](preview/airdrop.jpg) |

## How the game works

Each stage opens with 64–88 seconds of enemy formations and ends with a three-phase boss. Fly close to an item to collect it. Only one pickup can be on screen at a time, so you can decide whether a detour is worth the risk.

| Pickup | Effect |
| --- | --- |
| Main gun · 主炮 | Six patterns. Collect the same type to level up, or a different one to switch while keeping your level. |
| Missiles · 导弹副炮 | Three types. Every missile pickup equips its type and raises the missile level. Both weapons level independently up to 5. |
| Support · 战斗补给 | Main gun upgrade, repair, shield, faster fire or double score. The pause screen shows all 14 pickup icons. |

## Design principles and constraints

**Leave the desktop usable.** Skybreak started as an interactive wallpaper for RobertDesk. Hover timers and automatic fire leave clicks and keyboard shortcuts available to desktop apps. After about 12 seconds of idle time away from the controls, the title fades and the formation settles into cruise. There are no keyboard bindings.

**Keep dodging predictable.** A fixed overhead camera, the instrument overlay and collision checks share a coordinate system. The shorter edge spans 1,000 units. A wider window reveals more scenery on the sides while the playfield stays centered. The player's hit radius is 8 units. Boss beams use the same line for the warning and the hit test. At 68% and 34% health, the boss clears the previous pattern and gives the player 1.85 seconds to reposition before its next attack.

**Separate game time from drawing.** The simulation advances in 1/120-second steps. Rendering targets 30 frames per second to leave time for desktop work. Hiding the page or losing focus stops the loop. Resuming resets the clock so the aircraft does not have to dodge a backlog of shots.

**Keep the page portable.** The build embeds all scripts, the aircraft model, six terrain images and both license notices. Keep runtime assets local. A new module or asset must be included by [build.mjs](build.mjs) and checked by the [package test](test/package.test.mjs). The browser decodes the terrain before the first frame.

### Optional desktop integration

In RobertDesk, use **Settings → Background → Dynamic background → Add background** and select `index.html`. Choose a single wallpaper to avoid rotation during a run. The browser version works independently.

The host identifies the page as `threejs.cloud-run` and forwards pointer coordinates between 0 and 1. Changing desktop groups briefly lights the sea and leaves the stage unchanged. Keep the ID and the pause, resume, resize and dispose hooks intact when editing [main.mjs](src/main.mjs).

### Performance limits

An earlier browser test on Intel Arc Pro measured about 30 fps over 6.1 seconds per resolution at 1920×1080, 3440×1440 and 3840×2160. At each size, 93.4% of frame intervals were at most 50 ms, below the 95% target. Sustained performance in RobertDesk still needs a foreground test of at least 60 seconds per resolution. Older hosts cap the pixel ratio at 1.5, so a 1920×1080 viewport at 200% scaling can render at 2880×1620.

## Build and test

Use **Node.js 22 or newer** from the repository root. The build uses only built-in modules and writes `index.html`. No package installation is needed.

```sh
node build.mjs
node test/package.test.mjs
node test/game.test.mjs
```

The package test checks the embedded resources and notices, imports the modules and parses the model. The game test replays fixed random sequences for pickups, retries and all 15 boss phases. To check rendering, open the rebuilt file, start a run, pause, switch tabs, return and resize the window. Check that the aircraft, its center marker and incoming fire stay aligned.

| To change | Start here |
| --- | --- |
| Flight, waves, pickups and checkpoints | [flight.mjs](src/flight.mjs) and [tactics.mjs](src/tactics.mjs) |
| Aircraft, formations and effects | [air.mjs](src/air.mjs), [squadron.mjs](src/squadron.mjs) and [effects.mjs](src/effects.mjs) |
| Ocean, islands and clouds | [sea.mjs](src/sea.mjs), [textures.mjs](src/textures.mjs) and [terrain images](assets/terrain/) |
| Interface, inputs and frame timing | [hud.mjs](src/hud.mjs) and [main.mjs](src/main.mjs) |

Edit the sources and rebuild before sharing the HTML. The build joins eight modules in a fixed order into one scope. It keeps `tactics.mjs` separate so the simulation can also run in Node.js.

The [Blender project](blender/云海突围.blend) contains the original eight aircraft. The renderer replaces the player model at runtime. To regenerate the base models, copy [fleet.py](blender/fleet.py) and [hangar.py](blender/hangar.py) into an empty folder and run `blender --background --python hangar.py` there with Blender 5.x. The script refuses to overwrite existing outputs. The HTML build uses [assets/scene.glb](assets/scene.glb) directly, so Blender is optional.

## Credits and license

Robert releases the game code and original assets under the [MIT License](LICENSE). The five coastline textures and the landmark atlas were created with an image generation tool. The screenshots show the game in play.

Three.js r170, GLTFLoader and BufferGeometryUtils retain the [Three.js authors' MIT notice](vendor/LICENSE). The [vendor](vendor/) directory stores local copies compressed with Brotli (`.br`). Node.js unpacks them during the build.
