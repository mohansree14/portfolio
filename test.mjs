// node test.mjs — checks the two bits of real logic in app.js
import assert from 'node:assert/strict';
import { contribLevel, formatStat, zoneOffsetMinutes, formatOffset, monthsBetween, formatDuration } from './app.js';

// no contributions -> empty square, whatever the max
assert.equal(contribLevel(0, 40), 0);
// busiest day is always the darkest bucket
assert.equal(contribLevel(40, 40), 4);
// a single contribution still shows, never rounds down to empty
assert.equal(contribLevel(1, 40), 1);
// buckets stay inside 1..4 and scale with the max
assert.equal(contribLevel(10, 40), 1);
assert.equal(contribLevel(11, 40), 2);
assert.equal(contribLevel(30, 40), 3);
// a bad max (no data yet) must not produce NaN or a negative bucket
assert.equal(contribLevel(5, 0), 0);

assert.equal(formatStat(200, '<', 'ms'), '<200ms');
assert.equal(formatStat(12), '12');

// time-zone maths behind the "between us" card
const noon = new Date('2026-09-10T12:00:00Z');
assert.equal(zoneOffsetMinutes('UTC', noon), 0);
assert.equal(zoneOffsetMinutes('Asia/Kolkata', noon), 330);
assert.equal(zoneOffsetMinutes('Europe/London', noon), 60);   // BST in September
assert.equal(zoneOffsetMinutes('America/New_York', noon), -240);
// and the same across a UTC day boundary, where a naive diff wraps
const lateUK = new Date('2026-09-10T23:30:00Z');
assert.equal(zoneOffsetMinutes('Asia/Kolkata', lateUK), 330);

assert.equal(formatOffset(0), 'same clock as me');
assert.equal(formatOffset(270), '4h 30m ahead of me');
assert.equal(formatOffset(-300), '5h behind me');
assert.equal(formatOffset(45), '45m ahead of me');

// role durations driving the experience bars
assert.equal(monthsBetween('2024-03', '2024-11'), 9);   // inclusive of both ends
assert.equal(monthsBetween('2023-03', '2023-05'), 3);
assert.equal(monthsBetween('2025-10', '2026-01'), 4);   // spans a year boundary
assert.equal(monthsBetween('2026-06', '2026-06'), 1);

assert.equal(formatDuration(23), '1 yr 11 mo');
assert.equal(formatDuration(12), '1 yr');
assert.equal(formatDuration(4), '4 mo');

console.log('ok');
