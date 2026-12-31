# Discovery Island

A 3D learning game for two players. Two mayors run a village whose villagers know
nothing until they are taught. Everything the villagers build works only as well
as the lesson behind it.

**Where it stands: a first playable version.** Stone villagers sleep around the
island. Teach one something true and it wakes, lights a rune on the Sleeping Ring
and starts gathering wood and stone. Teach it something wrong and it does exactly
what it was told, then the game shows what happened, why, and how to get it right.

- **Two paths, never mixed.** Gatherer: counting, adding, tens, shapes, clocks,
  coins, rhymes, letters and words, read aloud. Builder: long multiplication and
  division, fractions, decimals, percents, ratios, averages, negative numbers,
  angles, volume, coordinates and careful words. A mayor only meets his own stones.
- **Your own house.** Pick a spot, a size and colors, answer the building questions,
  then walk in and sleep until morning.
- **Tools and a cave.** Make an axe, a pickaxe and a lantern at the workbench, break
  into the Humming Cave and mine gems that grow back each morning. A rune door at the
  back opens only when eight stones have been taught to the top level.
- **Four pets.** A dog, a hamster, a chicken and a moose. Name them and teach them
  tricks. Each can learn a talent: fetching logs, digging up gems, laying a surprise
  egg, or carrying you.
- **A real stockpile.** Every log and stone is there in the village, ten to a layer,
  and bundled in tens on the screen.
- **Always one next step:** a light, arrows on the ground and a card that says what
  to do. Tap the card to hear it.
- **Village projects:** shore lamps, the Long Hall and the broken bridge.
- **Menu, For parents:** what each mayor has practiced and the most common slip.

Not here yet: seeing each other on two iPads. For now each iPad keeps its own island.

## Play it

It is a plain website with no build step, but it needs a web address: opening
`index.html` as a file will not work.

```sh
python3 -m http.server 8000    # then open http://localhost:8000
```

- **iPad:** left thumb walks, right thumb looks, the round button jumps, the glowing button does things.
- **Computer:** WASD or arrows, drag to look, space to jump.

The number in the top corner is frames per second. Aim for 60, and never below 30.

## Test it

```sh
npm install && npx playwright install chromium
npm test
```

`CLAUDE.md` holds the plan and the rules for working on it.
