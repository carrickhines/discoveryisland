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

## Target device

iPad (A16) on iPadOS 26, in Safari. 60 frames a second, never below 30. Use WebGL 2.
Budgets are checked by the test: 260 draw calls and 350,000 triangles, shadows
included. Sharpness drops before frame rate does (`measure()` in `main.js`).

## Where things are

| File | What it does |
| --- | --- |
| `src/config.js` | Every number worth tuning |
| `src/terrain.js` | Island shape, paths, ground and sea. `heightAt()` matches the drawn triangles exactly |
| `src/scenery.js` | Trees, village, landmarks, sky. Also what is solid (`addSolid`) and walkable (`decks`) |
| `src/people.js` | Mayors and villagers |
| `src/player.js` | Movement, collisions, camera |
| `src/controls.js` | Touch, keyboard and mouse |
| `src/save.js` | What this iPad remembers |
| `src/main.js` | Puts it together and runs each frame |

The island grows from a fixed seed, so both iPads get the same trees. Never use
`Math.random()` for anything both players can see.

## Milestones

1. **Walk the island.** Built. Done when it runs smoothly on both iPads.
2. **Share the island.** Firebase sign-in, two mayors who see each other, one shared woodpile. First tap wins.
3. **Teach one villager.** Counting, measuring and one instruction sentence, with full explanations.
4. **Build the first bridge.** One mayor designs, the other counts and supplies.
5. **Survive.** Farming, homes, nights. Hand work is slow, taught villagers are fast.
6. **Bring in the questions** from Learning Games, with explanations and the missing grade 4 and 5 topics.
7. **Outer islands.** Monsters, trained guards, mining, crafting, boats.
8. **Carry over the rest** of Learning Games.
9. **Fly**, then 10. **leave the planet.** Long-term. Do not design in detail yet.

## Testing

`npm test` walks every path, tries to break collisions, checks touch and saving,
and measures the drawing budget. `node test/smoke.js shots DIR` also saves
pictures: look at them, because most visual faults pass every check. Use
`SIZE=1180x820` for iPad landscape.
