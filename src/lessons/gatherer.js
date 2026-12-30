// The Gatherer's skills: counting, first adding, letters and words. Everything is read aloud.
import * as D from './draw.js';
const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const near = (R, a, lo = 0, hi = 99) => R.shuffle([a - 2, a - 1, a + 1, a + 2, a + 3]).filter((v) => v >= lo && v <= hi);

const SOUND = [['🐟', 'fish', 'f'], ['🌙', 'moon', 'm'], ['🦆', 'duck', 'd'], ['🐷', 'pig', 'p'], ['🏠', 'house', 'h'], ['🔥', 'fire', 'f'], ['🐶', 'dog', 'd'], ['☀️', 'sun', 's'], ['🧦', 'sock', 's'], ['🐻', 'bear', 'b'], ['🌹', 'rose', 'r'], ['🐰', 'rabbit', 'r'], ['🌮', 'taco', 't'], ['🐢', 'turtle', 't'], ['🦁', 'lion', 'l'], ['🍋', 'lemon', 'l'], ['👃', 'nose', 'n'], ['🥜', 'nut', 'n'], ['🐐', 'goat', 'g'], ['🗺️', 'map', 'm'], ['🍕', 'pizza', 'p'], ['🎩', 'hat', 'h']];
const LETTERS = 'bdfghlmnprst'.split('');
const READ = [['🐱', 'cat'], ['🐶', 'dog'], ['🐷', 'pig'], ['☀️', 'sun'], ['🐔', 'hen'], ['🥜', 'nut'], ['🗺️', 'map'], ['🧢', 'cap'], ['🛏️', 'bed'], ['🚌', 'bus'], ['🐜', 'ant'], ['🥚', 'egg'], ['🦊', 'fox'], ['🐛', 'bug'], ['🎩', 'hat'], ['🔑', 'key']];
const READ2 = [['🐟', 'fish'], ['🦆', 'duck'], ['🌙', 'moon'], ['🌳', 'tree'], ['⭐', 'star'], ['🐸', 'frog'], ['🧦', 'sock'], ['🚪', 'door'], ['🎂', 'cake'], ['🐑', 'sheep'], ['🐢', 'turtle'], ['🥕', 'carrot'], ['🍎', 'apple'], ['🏠', 'house']];

export const GATHERER = [
  { id: 'g-count', name: 'Pebble', title: 'Counting', area: 'Number', job: 'carries logs', gives: 'wood', make(R, lv) {
    const n = lv < 2 ? R.int(2, 6) : lv < 3 ? R.int(6, 12) : R.int(11, 20);
    return { key: `${n}`, q: `How many logs should {name} carry?`, slate: '1 2 3', pic: D.items('log', n), pick: true, answer: n,
      wrong: near(R, n, 1).map((v) => [v, v < n ? 'missed some' : 'counted one twice', v < n ? `Some logs were not counted. Touch each log once and say one number for it.` : `A log was counted more than once. Touch each log just one time.`]),
      did: (v) => [`{name} carried ${s(v, 'log')}. There were ${n}.`, D.items('log', v)], steps: [n > 10 ? `Count the top row first: 10 logs.` : `Point to the first log. Say "1".`, n > 10 ? `Keep going from 10, one number for each log.` : `Touch the next log and say the next number.`, `The last number you say is how many: ${n}.`], after: D.items('log', n) }; } },
  { id: 'g-more', name: 'Flint', title: 'One more, one less', area: 'Number', job: 'stacks stones', gives: 'stone', make(R, lv) {
    const n = lv < 2 ? R.int(2, 8) : lv < 3 ? R.int(9, 19) : R.int(19, 98), up = R.chance(0.55), a = up ? n + 1 : n - 1;
    return { key: `${n}${up}`, q: `{name} has ${s(n, 'stone')}. ${up ? 'One more is added' : 'One falls off'}. How many now?`, slate: up ? `${n}+1` : `${n}−1`, pic: n <= 20 ? D.items('stone', n) : D.big(`${n}`), pick: true, answer: a,
      wrong: [[up ? n - 1 : n + 1, 'went the wrong way', up ? `That is one less. One more means the next number up.` : `That is one more. One less means the number just before.`], [n, 'did not change the number', `That is how many there were before. Now ${up ? 'add' : 'take away'} one.`], [up ? n + 2 : n - 2, 'moved two', `That is a jump of two. We only want a jump of one.`]].filter((w) => w[0] >= 0),
      did: (v) => [`{name} stacked ${v}. ${up ? 'One more than' : 'One less than'} ${n} is ${a}.`, n <= 20 ? D.items('stone', v) : D.big(`${v}`, { fill: D.INK.bad })], steps: [`Start at ${n}.`, up ? `One more is the next number when you count up.` : `One less is the number just before when you count.`, `That number is ${a}.`], after: n <= 12 ? D.hops(n, up ? 1 : -1, 1) : D.big(`${n} → ${a}`) }; } },
  { id: 'g-ten', name: 'Mica', title: 'Making ten', area: 'Number', job: 'fills carts', gives: 'stone', make(R, lv) {
    const n = lv < 2 ? R.int(5, 9) : R.int(1, 9), a = 10 - n;
    return { key: `${n}`, q: `The cart holds 10 stones. It has ${n}. How many more fill it?`, slate: '10', pic: D.cart(n), pick: true, answer: a,
      wrong: [[n, 'gave how many are there', `${n} is how many are in the cart already. We need the empty spaces.`], ...near(R, a, 0, 10).map((v) => [v, v < a ? 'left spaces empty' : 'too many for the cart', v < a ? `There would still be empty spaces.` : `There is not room for that many.`])],
      did: (v) => [v < a ? `{name} added ${v}. The cart still has ${s(a - v, 'empty space')}.` : `{name} added ${v}. ${v - a} did not fit!`, D.cart(n, v)], steps: [`Look for the empty spaces in the cart.`, `Count only the empty ones.`, `${n} and ${a} make 10, so we need ${a}.`], after: D.cart(n, a) }; } },
  { id: 'g-add', name: 'Cobble', title: 'Adding', area: 'Operations', job: 'brings wood', gives: 'wood', make(R, lv) {
    const a = lv < 2 ? R.int(1, 5) : lv < 3 ? R.int(3, 9) : R.int(11, 40), b = lv < 2 ? R.int(1, 4) : lv < 3 ? R.int(2, 9) : R.int(3, 9), t = a + b;
    return { key: `${a}+${b}`, q: `{name} has ${s(a, 'log')}. You give ${b} more. How many now?`, slate: `${a}+${b}`, pic: t <= 20 ? D.items('log', t, { extra: b }) : D.big(`${a} + ${b}`), pick: true, answer: t,
      wrong: [[a, 'forgot to add', `That is how many there were at the start. Now put ${b} more with them.`], [t - 1, 'counted the start number', `Start counting from the number after ${a}. Do not count ${a} again.`], [t + 1, 'counted one too many', `That is one too many. Count each new log just once.`], [Math.abs(a - b), 'took away', `That is taking away. "More" means we put them together.`]].filter((w) => w[0] > 0),
      did: (v) => [`{name} set out ${s(v, 'log')}. ${a} and ${b} more is ${t}.`, v <= 20 ? D.items('log', v) : D.big(`${v}`, { fill: D.INK.bad })], steps: [`Start with ${a}. Keep it in your head.`, `Count up ${b} more: ${Array.from({ length: b }, (_, i) => a + i + 1).join(', ')}.`, `So ${a} + ${b} = ${t}.`], after: D.hops(a, 1, b) }; } },
  { id: 'g-sub', name: 'Marl', title: 'Taking away', area: 'Operations', job: 'shares berries', gives: 'wood', make(R, lv) {
    const a = lv < 2 ? R.int(4, 9) : lv < 3 ? R.int(8, 18) : R.int(15, 20), b = lv < 2 ? R.int(1, 3) : R.int(2, Math.min(9, a - 1)), t = a - b;
    return { key: `${a}-${b}`, q: `There are ${a} berries. {name} eats ${b}. How many are left?`, slate: `${a}−${b}`, pic: D.items('berry', a, { gone: b }), pick: true, answer: t,
      wrong: [[a + b, 'added', `That is putting together. Eating berries takes them away.`], [b, 'gave the eaten ones', `That is how many were eaten. We want the ones still there.`], [t + 1, 'counted the start number', `Take one more away. Count back from ${a} without counting ${a} itself.`], [t - 1, 'took one too many', `One too many went away. Only ${b} were eaten.`]].filter((w) => w[0] >= 0),
      did: (v) => [`{name} thinks ${v} ${v === 1 ? 'is' : 'are'} left. ${t} ${t === 1 ? 'is' : 'are'} still there.`, D.items('berry', Math.min(v, 30))], steps: [`Start with ${a} berries.`, `Count back ${b}: ${Array.from({ length: b }, (_, i) => a - i - 1).join(', ')}.`, `So ${a} − ${b} = ${t}.`], after: D.items('berry', t) }; } },
  { id: 'g-skip', name: 'Shale', title: 'Counting by groups', area: 'Operations', job: 'splits logs', gives: 'wood', make(R, lv) {
    const g = lv < 2 ? 2 : lv < 3 ? R.pick([2, 5]) : R.pick([2, 5, 10]), k = R.int(2, lv < 2 ? 5 : 8), t = g * k, w = g === 2 ? 'planks' : g === 5 ? 'pegs' : 'chips';
    return { key: `${g}x${k}`, q: `Each log makes ${g} ${w}. How many ${w} do ${k} logs make?`, slate: `${g} ${g * 2} ${g * 3}`, pic: D.items('log', k), pick: true, answer: t,
      wrong: [[k, 'counted the logs', `That is how many logs. Each log makes ${g} ${w}.`], [k + g, 'added the two numbers', `Do not add ${k} and ${g}. Count by ${g}s, once for each log.`], [t - g, 'missed one log', `One log was missed. Say one number for every log.`], [t + g, 'counted an extra log', `That is one log too many.`]],
      did: (v) => [`{name} set out ${v} ${w}. ${k} logs make ${t}.`, D.big(`${v}`, { fill: D.INK.bad })], steps: [`Point to each log and count by ${g}s.`, `${Array.from({ length: k }, (_, i) => g * (i + 1)).join(', ')}.`, `${k} logs make ${t} ${w}.`], after: D.hops(0, g, k) }; } },
  { id: 'g-tens', name: 'Tuff', title: 'Tens and ones', area: 'Number', job: 'ties bundles', gives: 'wood', make(R, lv) {
    const t = lv < 2 ? 1 : R.int(2, lv < 3 ? 4 : 7), o = R.int(1, 9), n = t * 10 + o;
    return { key: `${n}`, q: `Each bundle has 10 sticks. How many sticks are there?`, slate: '10+?', pic: D.tens(t, o), pick: true, answer: n,
      wrong: [[t + o, 'counted a bundle as one', `A bundle is not 1 stick. It has 10 sticks inside.`], [o * 10 + t, 'swapped tens and ones', `The bundles are the tens, so they come first.`], [n + 10, 'one ten too many', `That is one bundle too many.`], [t * 10, 'forgot the loose ones', `Do not forget the loose sticks.`]],
      did: (v) => [`{name} wrote ${v}. There are ${n} sticks.`, D.tens(Math.min(7, Math.floor(v / 10)), v % 10)], steps: [`Count the bundles by tens: ${Array.from({ length: t }, (_, i) => (i + 1) * 10).join(', ')}.`, `Then count on the ${o} loose stick${o === 1 ? '' : 's'}.`, `${t * 10} and ${o} make ${n}.`], after: D.tens(t, o) }; } },
  { id: 'g-measure', name: 'Agate', title: 'Measuring', area: 'Measurement', job: 'sorts planks', gives: 'wood', make(R, lv) {
    const n = lv < 2 ? R.int(3, 6) : R.int(5, 11);
    return { key: `${n}`, q: `How many blocks long is the plank?`, slate: '|—|', pic: D.measure(n), pick: true, answer: n,
      wrong: near(R, n, 1).map((v) => [v, v < n ? 'stopped early' : 'went past the end', v < n ? `The blocks must go all the way to the end of the plank.` : `Stop when you reach the end of the plank.`]),
      did: (v) => [`{name} cut a plank ${v} blocks long. The old one was ${n}.`, D.measure(n, { count: v })], steps: [`Start at one end of the plank.`, `Count each block, with no gaps.`, `The last block is number ${n}, so it is ${n} blocks long.`], after: D.measure(n, { numbers: true }) }; } },
  { id: 'g-sound', name: 'Opal', title: 'First sounds', area: 'Letters', job: 'calls the others', gives: 'stone', make(R, lv) {
    const [e, w, l] = R.pick(SOUND), last = w[w.length - 1], other = R.shuffle(LETTERS.filter((c) => c !== l)), show = (c) => (lv < 2 ? c.toUpperCase() : c);
    return { key: w, q: `What letter does ${w} start with?`, slate: 'A b c', pic: D.picture(e), pick: true, answer: show(l),
      wrong: [...(LETTERS.includes(last) && last !== l ? [[show(last), 'used the last sound', `That is the sound at the end. Listen to the very start.`]] : []), ...other.filter((c) => c !== last).map((c) => [show(c), 'mixed up the first sound', `"${w}" does not start with that sound. Say it slowly.`])],
      did: (v) => [`{name} called out a word that starts with ${v}. Nobody brought the ${w}!`, D.big(`${v}?`, { fill: D.INK.bad })], steps: [`Say the word slowly: ${w}.`, `Listen to the very first sound.`, `"${w}" starts with ${show(l)}.`], after: D.big(lv < 2 ? w[0].toUpperCase() + w.slice(1) : w) }; } },
  { id: 'g-read', name: 'Jasper', title: 'Reading words', area: 'Letters', job: 'reads the signs', gives: 'stone', make(R, lv) {
    const list = lv < 3 ? READ : READ2, [e, w] = R.pick(list), close = R.shuffle(list.filter((p) => p[1] !== w)).sort((p, q) => same(q[1], w) - same(p[1], w));
    return { key: w, q: `Read the word. Which picture is it?`, slate: w, pic: D.big(w), pick: true, pictures: true, answer: e,
      wrong: close.map(([v, x]) => [v, `read "${w}" as "${x}"`, `That is "${x}". Look at every letter: ${[...w].join(' ')}.`]),
      did: (v) => { const x = list.find((p) => p[0] === v)[1]; return [`The sign said "${w}", but {name} went to find a ${x}.`, D.picture(v)]; }, steps: [`Look at the letters: ${[...w].join(', ')}.`, `Say each sound, then push them together.`, `The word is "${w}". ${e}`], after: D.picture(e) }; } },
];
const same = (a, b) => [...a].filter((c, i) => c === b[i]).length;
