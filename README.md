# ZoomZac™

A slot-car racing game for young drivers (ages 4–10). Pick a racer, pick a world
— or build your own circuit out of track pieces — then hold the throttle and
lift for the corners: corner speed is where the skill is.

Every racer turns up in their own car: eight body shapes, seven liveries and
their own trim colour, picked to match their theme. The picker shows each car
under its driver, and the same car races on the grid.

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
| `index.html` | All seven screens as plain markup — title, racer select, world select, the track builder, the garage, the race stage (canvas, HUD, pedal, hint) and the results card — plus the viewport meta and the favicon link. |
| `styles.css` | Every pixel of styling: the neon night-arcade palette (black cabinet, glowing rails, chrome lettering), the builder board, the framed race console, HUD pills, speed gauge, pedals, results card, and the responsive rules for small and short screens. |
| `game.js` | The game itself. Track construction from track pieces, the builder, the neon scene painter, the racer car painter, the slot-car physics model, rival AI, the car-following camera, the career garage (gold, cars, tuning, the cup), canvas rendering, HUD updates, Web Audio sound effects, and the wiring between screens and buttons. |
| `favicon.ico` | The tab icon: the logo's **Z** in its yellow-to-pink sweep, keylined in ink and glowing on a rounded navy badge, in 7 sizes from 16 to 256 px so the tab, the bookmark bar and a pinned tile each get a clean drawing. |

## How to play

- **Gas:** hold `Space`, `↑` or `W` — or hold the green pedal on a touch screen.
- **Slow down:** let go of the gas. There is no brake pedal — the car coasts down,
  and lifting early is how you make a corner.
- **Pause:** `Esc` or `P`.
- **Laps:** choose 1–9 on the world screen (three by default). Results show your place, total time and best lap.
- **Build a track:** tap *Build your own track* on the world screen and tap (or
  drag) on the board to lay pieces nose to tail. Boards come in four sizes — Small
  10 × 20, Medium 20 × 40, Large 40 × 80, Huge 80 × 160 — and the big ones scroll.
  The loop closes by itself when the nose comes back beside the start box, and it
  is then saved as *My Track*. Tap the head to take a piece back, *Undo* to reopen a
  finished loop, or the green **S** to start again.

## Be the Racer

The title screen's **Be the Racer** button opens a long career: a ladder of 150
races from Bronze I to Ascendant X, two tournaments, and cars you buy and tune
with the gold you win. The first time in, it asks for a racer and then a first
car (on the house); after that it opens straight into the garage, where you can
carry on or start over. **Play** is untouched — a quick race in a stock car.

- **Racer, then car.** Step one picks the driver, step two the first car — every
  car is free for that pick, and the three tuning bars on each card make the
  trade-offs obvious. Later cars come from the shop.
- **The ladder.** Fifteen ranks of ten rungs each — Bronze I to X, then Silver,
  Gold, Platinum, Emerald, Sapphire, Ruby, Diamond, Master, Grandmaster, Elite,
  Champion, Legend, Mythic and Ascendant — 150 races in all. A rank strip above
  the ladder jumps between them; each rank shows how many of its ten you have
  won. One rung unlocks the next as you **win** it: second or third keeps it
  locked, and a win puts *Next race* on the results card. There is no
  finishing-times fallback — a lost race pays its purse, keeps the rung locked
  and points at the tuning bench with the price of the next step, and re-racing
  the rung you are on is how you earn the gold for it. A locked row says which
  rung it is waiting on.
- **The circuits.** Bronze opens on the five hand-built tracks (Speedway Oval,
  Roundabout, Paperclip Park, Twin Bend and Lagoon Loop, 1 to 3 laps). Every rung
  after that gets its own generated layout — its own rotation, squash, corner
  count and bends — so the 145 later rungs are 145 different maps, and the
  scenery changes every couple of rungs rather than once a rank. They come in
  four sizes as the career climbs: **Small** through Silver, **Medium** through
  Emerald, **Large** through Diamond and **Huge** from Master up, each over 2 or
  3 laps, and the ladder row shows the size and the lap count. A size is a lap *length*, not
  just a scale, and the bands do not overlap: a Small lap is 760–980 units, a
  Medium 1000–1220, a Large 1260–1480 and a Huge 1520–1880, so every Large really
  is longer than every Medium. Each circuit picks its own length inside its band,
  and the ribbon narrows on the shorter loops so a tight track still reads at
  speed. Each rank adds
  corners and tightens the bends, so the top ranks are thirteen-corner tracks
  that punish a lift too late.
- **Tournaments.** The Neon Cup (3 races, unlocked after 10 career races) and
  the Grand Prix (3 races, unlocked after 40) score 10 / 6 / 4 points a round,
  and 22 of 30 wins the cup. The Neon Cup pays 50 gold and the Grand Prix 100,
  with 20 / 40 for the runner-up.
- **The grid gets quicker.** Rivals run the stock pace in a quick race, and each
  ladder race sets its own pace: it climbs from the stock grid at Bronze I to
  about a third quicker at Ascendant X, cornering harder and committing more of
  their car as it goes. Bronze is measured so the starter car wins the first two
  rungs outright, needs a tidy lap for the fifth, and is a beat behind on Twin
  Bend and Lagoon until one tuning step closes it; after that every rank asks
  for a car that has kept up with the purse. A cup adds a step per round.
- **Gold.** Every career race pays 20 / 10 / 5 gold at Bronze, and each rank
  adds 6 / 3 / 1, plus 4 and the rank again for a spin-free run — so ten rungs of
  a rank roughly pay for the next tuning step. The results card shows the purse,
  and a *Garage* button takes you back to spend it.
- **Cars and tuning.** Every car has its own setup — a Formula is quick and
  nervous, a Truck corners hard and is slow in a straight line — and top speed,
  acceleration and cornering can each be tuned ten times, at 100, 150, 250, 400,
  600, 850, 1150, 1500, 1900 and 2400 gold a step. The steps are not equal:
  top speed is worth 4% a step, acceleration 6% and cornering 9%, because these
  tracks are decided in the turns. Cornering is what carries a long career and
  what the top ranks are paced against; a fully tuned car is a couple of tenths
  clear of the grid rather than out of sight. Rivals run stock settings only in a
  quick race, so in the career the car and its parts show on the stopwatch.
- **Your cars and the shop.** *Your cars* shows what you own — tap one to fit it.
  The *Shop* below lists everything else with its price, greyed out until you can
  afford it; buying a car fits it straight away.
- **Tier ceremonies.** Win all ten rungs of a rank and the tier is complete: an
  award ceremony pays a trophy bonus (40 gold, plus 20 for every tier above
  Bronze) and its button drops you straight into the first rung of the next
  tier. The bonus is paid once; if you leave the results card without watching
  it, a banner in the garage keeps the ceremony waiting.
- **The ZoomZac Files.** A button under *Be the Racer* opens a long read-only
  page about the world: the story of ZoomZac and the Glow Line, a back story for
  each of the 24 racers — every one drawn as a small looping portrait, the racer
  bobbing over their car running the lane with a trail in their own livery — the
  five classic circuits with their own history, the
  four track sizes and the ladder atlas — every one of the 145 generated circuits,
  drawn from its own centreline and grouped round by round, each card carrying your best lap there and how many times you have raced it — the workshop — pick
  any of the 24 cars and it runs its own six-stage build on the bench (blueprint, chassis, engine, wheels, shell, paint
  finish) next to that car's blueprint, its back story and its stock top speed,
  acceleration and cornering — the spec and upgrade tables, and the fifteen tiers
  with their size,
  laps, rival pace and purse. The Tiers tab leads with where the career is —
  the tier, the rung, the circuit they are on and its size and lap count, and how
  many of the tier's ten rungs are won — and marks that tier in the table. The page is split into six tabs — Story, Racers,
  Circuits, Workshop, Specs and Tiers — with the tab bar stuck to the top of the
  window while you read. It is all drawn from the same data the game runs on.
- **Starting over.** The bottom of the garage has *Start a new career*, which asks
  first, then resets gold, cars, races and trophies and runs the racer-and-car
  picker again.

The save is one `localStorage` key, `zoomzac.career.v1`: gold, the driver, the
cars you own, the fitted car, tuning levels, your best finish in each race, the best lap and race count on every circuit, your record against
every rival you have met, and your best points in each cup. Clearing site data starts a fresh career with 350
gold and your racer's own car.

You cannot steer — the cars are locked to their lane, like real slot cars. The
only decision is how fast to enter each corner, and **every corner has its own
limit**: a long sweeper can be taken almost flat, while a hairpin has to be
lifted for properly. The HUD bar shows your speed with a tick at the fastest safe
speed for the corner ahead; it turns red when you are over it.

Under the limit is clean. Over it, the tyres scrub speed away and you lose the
corner. Well over it — say, keeping the throttle pinned into a hairpin — the back
end steps out after a moment or two, and a spin costs you roughly a second plus
the run out of the bend. The further over the limit you are the sooner it
lets go, so the tighter the corner the harder the lesson. Holding the gas round
every corner is comfortably the slowest way round any of the worlds.

## Under the hood

Each circuit is a **closed polygon with its corners rounded into fixed-radius
curves**, so it closes exactly and every bend is a real track piece. The polygon
guarantees the loop meets itself; the radius at each corner decides how slow that
corner has to be taken. The finished loop is scaled to fill the canvas, and the
start/finish line is placed in the middle of the longest straight.

The builder works the same way: each box you tap is one piece, and the centres of
the boxes become the vertices of that polygon. Every bend gets the largest radius
its two neighbouring pieces allow, so a circuit you laid by hand is a real,
closed set of track pieces — not a hand-drawn line.

Bigger boards mean shorter pieces, and a short piece cannot carry a full-width
bend, so a builder circuit is built as a **narrower ribbon**: each circuit works
out its own surface width from its tightest corner. The **camera zooms in by the
same amount**, so every circuit — a five-cell loop on the small board or one
sprawling across the huge board — ends up on screen at the same scale as the
five worlds, with a car the same size on a track the same width. A loop that no
longer fits is followed instead of squashed: the view tracks your car with a
little look-ahead, so a big board is driven up close and you never see the whole
map at once. Upright builder loops are also turned on their side before scaling.

The handling model is one number: grip. A corner of curvature `k` can be taken at
`sqrt(GRIP / k)`; go over that and the tyres scrub, go far over it and the car
spins. Rivals use the same physics, lifting early enough to make the corner.
In the career a car's setup multiplies `V_MAX`, `ACCEL` and `GRIP` for your car
only, so the same corner is a different problem in every car.

Tuning lives in the constants at the top of `game.js` — `V_MAX`, `ACCEL`,
`COAST`, `GRIP`, track width `HALF`, lane offsets `LANES`, the lap range
`LAP_MIN` / `LAP_MAX`, and the grip model: `SPIN_OVER` (how far over the corner
limit the tyres still hold), `SPIN_GRACE` (how long they hold it), `SPIN_RUSH`
(how much faster a really hot corner breaks away), `SPIN_TIME` (what a spin
costs) and `CORNER_SCRUB`. The HUD's `GAUGE_WINDOW` / `GAUGE_DECEL` set where the
warning tick sits; it is a little earlier than the last possible moment to
lift, so a child has time to react.

To add a world, add an entry to `TRACKS` with a `shape()` built from
`roundedPolygon(vertices, radii)`, a theme, and a blurb — the card, thumbnail,
props, warning boards and start line all follow from it.

## Notes

- Requires a browser with Canvas 2D and Web Audio (any current Chrome, Edge,
  Firefox or Safari).
- No network requests at runtime — no fonts, images or scripts are fetched, so it
  works offline once loaded.
- Sound stays silent until your first tap or key press, as browsers require. The
  speaker button in the top corner mutes it; it steps aside for the pause button
  during a race.
