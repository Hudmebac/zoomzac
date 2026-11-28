# ZoomZac™

A slot-car racing game for young drivers (ages 4–10). Pick a racer, pick a world,
then hold the throttle and brake for the corners — corner speed is where the
skill is.

**A plain static site.** No build step, no package manager, no dependencies, no
bundler, no server code. Four files, served as-is; nothing to install and nothing
to compile.

## Run it locally

Straight from disk — open `index.html` in a browser:

```
start index.html        # Windows
open index.html         # macOS
```

Or serve the folder, which is handy for testing on a phone on the same network:

```
python -m http.server 8138 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8138/>. Python is only a convenience — any static
file server works (`npx serve`, nginx, GitHub Pages, Cloudflare Pages, an S3
bucket). To publish, upload the four files; there is no build output to produce.

## What each file does

| File | Role |
| --- | --- |
| `index.html` | All five screens as plain markup — title, racer select, world select, the race stage (canvas, HUD, pedals, hint) and the results card — plus the viewport meta and the favicon link. |
| `styles.css` | Every pixel of styling: the dark-ink and bright toy palette, the framed "console" race layout, HUD pills, speed gauge, pedals, results card, and the responsive rules for small and short screens. |
| `game.js` | The game itself. Track construction from track pieces, the slot-car physics model, rival AI, canvas rendering, HUD updates, Web Audio sound effects, and the wiring between screens and buttons. |
| `favicon.ico` | The tab icon: an ink badge with the logo's yellow/orange split and a lightning bolt, in 7 sizes from 16 to 256 px. |

## How to play

- **Gas:** hold `Space`, `↑` or `W` — or hold the green pedal on a touch screen.
- **Brake:** hold `↓` or `S` — or the red pedal.
- **Pause:** `Esc` or `P`.
- **Laps:** choose 1–9 on the world screen (three by default). Results show your place, total time and best lap.

You cannot steer — the cars are locked to their lane, like real slot cars. The
only decision is how fast to enter each corner. The HUD bar shows your speed with
a tick at the fastest safe speed for the corner ahead; it turns red when you are
over it. Braking a little early is slow but safe, braking late is quick but earns
a skid. The car only spins if you sit well over the limit for a moment, so a
slightly hot corner entry just scrubs speed and costs you time.

## Under the hood

Each circuit is a **closed polygon with its corners rounded into fixed-radius
curves**, so it closes exactly and every bend is a real track piece. The polygon
guarantees the loop meets itself; the radius at each corner decides how slow that
corner has to be taken. The finished loop is scaled to fill the canvas, and the
start/finish line is placed in the middle of the longest straight.

The handling model is one number: grip. A corner of curvature `k` can be taken at
`sqrt(GRIP / k)`; go over that and the tyres scrub, go far over it and the car
spins. Rivals use the same physics, braking early enough to make the corner.

Tuning lives in the constants at the top of `game.js` — `V_MAX`, `ACCEL`,
`BRAKE`, `GRIP`, track width `HALF`, lane offsets `LANES`, the lap range
`LAP_MIN` / `LAP_MAX`, the spin-out allowance `SPIN_OVER` / `SPIN_GRACE` and
corner scrub `CORNER_SCRUB`, and the HUD's `GAUGE_WINDOW` / `GAUGE_DECEL` (which
make the warning bar turn red earlier than the last possible braking point, so a
child has time to react).

To add a world, add an entry to `TRACKS` with a `shape()` built from
`roundedPolygon(vertices, radii)`, a theme, and a blurb — the card, thumbnail,
props, brake boards and start line all follow from it.

## Notes

- Requires a browser with Canvas 2D and Web Audio (any current Chrome, Edge,
  Firefox or Safari).
- No network requests at runtime — no fonts, images or scripts are fetched, so it
  works offline once loaded.
- Sound stays silent until your first tap or key press, as browsers require. The
  speaker button in the top corner mutes it; it steps aside for the pause button
  during a race.
