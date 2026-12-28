# Discovery Island

A 3D learning game for two players. Two mayors run a village whose villagers know
nothing until they are taught. Everything the villagers build works only as well
as the lesson behind it.

**Where it stands: milestone 1, walk the island.** You can pick a mayor, walk the
whole home island by touch, meet villagers and find six places. There are no
lessons, no saving between iPads and no shared play yet.

## Play it

It is a plain website with no build step, but it needs a web address: opening
`index.html` as a file will not work.

```sh
python3 -m http.server 8000    # then open http://localhost:8000
```

- **iPad:** left thumb walks, right thumb looks, yellow button jumps.
- **Computer:** WASD or arrows, drag to look, space to jump.

The number in the top corner is frames per second. Aim for 60, and never below 30.

## Test it

```sh
npm install && npx playwright install chromium
npm test
```

`CLAUDE.md` holds the plan and the rules for working on it.
