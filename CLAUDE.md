# Discovery Island

Two mayors, one shared 3D island. Villagers know nothing and do exactly what they
are taught, so a wrong lesson shows up in the world and then gets explained.
Exploring is the goal. Math opens each stage.

This repo is public. Keep names, ages, school details and test scores out of it.

## Rules

- **Never lose a child's progress.** Saves live under `di_save_v1`. Never rename
  the key, only add fields, and nothing in `save.js` may throw.
- **Leave Learning Games alone.** `lg_save_v1` and `lg_log_v1` belong to
  `carrickhines/learninggames` on the same web address. Read them if needed, never
  write them.
- **Nothing earned is ever taken away.** A failed build costs time. Materials come back.
- **Every wrong answer is taught:** what happened, why, how to get there, the right
  answer, then a new one to try.
- **One right answer per question,** and every explanation is run to prove it
  reaches the stored answer.
- **Flight and space open only by mastering the math.** Never by gold, items or time.
- **Never listen to the child.** No speech recognition.
- **US spelling and units first,** metric beside them.
- **Original names and art.** Do not copy items, characters or looks from other games.
- **No build step, no outside requests.** Three.js (r187) is copied into `vendor/`.
- **Paths stay apart.** A mayor never gets a question from the other path, not even
  on shared jobs. `stones.only()` hides the other path's sleeping stones.
- **Always one clear next step,** spoken for the Gatherer. New features need a goal
  in `goals.js`.
- **Tools come from learning,** gems only make them stronger. The rune door opens for
  eight stones at the top level, never for gems.
- **Pets are never sad, hungry or lost.** They wait happily in the meadow. No feeding
  chores and nothing that makes a child feel he must come back.

## Look

"Waking Stones": low, warm light, dark slate and brass, moss, and a pale blue glow
that always means "something to learn or use here". The villagers are stonefolk,
invented for this game. Never people in masks or anything taken from a real culture.

## Adding a lesson

A skill returns a question with `answer` and `wrong: [[value, slip, why]]`. Each
wrong value must come from a real mistake, so the explanation fits it. `steps` must
end at the answer. Give it a stone and a home in `stones.js`. `node test/lessons.mjs
show` prints samples.

## Target device

iPad (A16) on iPadOS 26, in Safari. 60 frames a second, never below 30. Use WebGL 2.
Budgets are checked by the test: 260 draw calls and 620,000 triangles, shadows
included. Sharpness drops before frame rate does (`measure()` in `main.js`).

## Where things are

| File | What it does |
| --- | --- |
| `src/config.js` | Every number worth tuning |
| `src/terrain.js` | Island shape, paths, ground and sea. `heightAt()` matches the drawn triangles exactly |
| `src/scenery.js` | Trees, village, landmarks, sky. Also what is solid (`addSolid`) and walkable (`decks`) |
| `src/sky.js` | Time of day, light, clouds, glowing halos |
| `src/people.js` | The two mayors, from the sculpted parts |
| `src/stones.js` | The stonefolk: where they sleep, how they wake and work |
| `src/lessons/` | Every lesson. No 3D in here. `gatherer.js` and `builder.js` hold the skills, `harder.js` the Builder's levels 4 and 5, `more.js` later skills for both, `house.js` the building questions, `cave.js` tools, geodes and what the rune door needs, `pets.js` tricks, `draw.js` the pictures, `index.js` levels, review dates and the bridge |
| `src/teach.js` | The lesson panel, village plans, bridge and parent page |
| `src/goals.js` | The one next thing to do. Never returns nothing, never sends a mayor to the other path |
| `src/houses.js` | House plots, the four building steps, walking in, the bed |
| `src/piles.js` | The stockpile: one real log or stone for each one owned, ten to a layer |
| `src/cave.js` | The Humming Cave, its gems, the workbench and tool shapes. The inside is built out over the sea and the mayor is moved there |
| `src/pets.js` | The four pets and their meadow: following, tricks, talents, riding |
| `src/voice.js` | Reading aloud and sounds |
| `tools/sculpt.mjs` | Makes `models/cast.bin`. Run it after changing a shape, never edit the .bin |
| `src/player.js` | Movement, collisions, camera |
| `src/controls.js` | Touch, keyboard and mouse |
| `src/save.js` | What this iPad remembers |
| `src/main.js` | Puts it together and runs each frame |

The island grows from a fixed seed, so both iPads get the same trees. Never use
`Math.random()` for anything both players can see.

## Milestones

1. **Walk the island.** Built. Done when it runs smoothly on both iPads.
2. **Share the island.** Next. Firebase sign-in, two mayors who see each other, one shared woodpile. First tap wins.
3. **Teach the villagers.** Built: 33 skills on two paths, three to five levels each. Builders start at 3 (`place()`).
4. **Build the first bridge.** Built, for one iPad. Sharing the job needs step 2.
5. **Survive.** Houses and sleep are built. Next: farming, food, nights that matter. Hand work is slow, taught villagers are fast.
6. **Bring in the questions** from Learning Games, with explanations and the missing grade 4 and 5 topics.
7. **Outer islands.** Monsters, trained guards, crafting, boats. Mining and tools are built, in the Humming Cave. Voltanite is being saved for the first sword.
8. **Carry over the rest** of Learning Games.
9. **Fly**, then 10. **leave the planet.** Long-term. Do not design in detail yet.

## Testing

`npm test` runs every lesson 1,200 times, walks every path, plays a lesson and the bridge, tries to break collisions, checks touch and saving,
and measures the drawing budget. `node test/smoke.js shots DIR` also saves
pictures: look at them, because most visual faults pass every check. Use
`SIZE=1180x820` for iPad landscape.
