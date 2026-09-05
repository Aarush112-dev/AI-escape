import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');

assert.match(source, /FACILITY PLAN: the relay tower is north of the surveillance hub; the coolant stacks are east\./);
assert.match(source, /FEED 04: the relay tower is straight ahead; the coolant stacks appear on the right edge\./);
assert.match(source, /Which way is the camera facing\?/);
assert.match(source, /\],'n','Feed 04 faces north:/);
assert.doesNotMatch(source, /Feed headings are ordered N \/ E \/ S \/ W/);
assert.doesNotMatch(source, /Fourth heading is west/);

console.log('sector 10 spatial deduction checks passed');
