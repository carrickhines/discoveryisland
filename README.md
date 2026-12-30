# Discovery Island

A 3D learning game for two players. Two mayors run a village whose villagers know
nothing until they are taught. Everything the villagers build works only as well
as the lesson behind it.

**Where it stands: a first playable version.** Stone villagers sleep around the
island. Teach one something true and it wakes, lights a rune on the Sleeping Ring
and starts gathering wood and stone. Teach it something wrong and it does exactly
what it was told, then the game shows what happened, why, and how to get it right.

- **Two paths.** Gatherer: counting, adding, tens, measuring, letters and words,
  read aloud. Builder: feet and inches, area, long multiplication and division,
  fractions, angles, decimals, volume, coordinates and careful words.
- **Things to build** with what the stones gather: shore lamps, the Long Hall, and
  a bridge that one mayor designs while the other counts the logs.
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
