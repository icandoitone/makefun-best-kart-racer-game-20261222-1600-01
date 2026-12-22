// The circuit: a loop of road segments through a sunset spice market and
// harbour town. Each segment knows its curve, its height, the scenery standing
// beside it, and whether it carries spice crates, a boost pad or the hidden
// alley shortcut. Built once from a seed so a race is the same every visit.

import { ROAD, easeInOut } from './config.js';

/** Small deterministic generator so scenery placement never changes between loads. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    },
    range(low, high) {
      return low + this.next() * (high - low);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length) % list.length];
    },
  };
}

const SCENERY_KINDS = ['palm', 'lantern', 'stall', 'sacks', 'barrels', 'sign', 'crate', 'palm', 'lantern', 'stall'];

/**
 * Build the segment loop. `addRoad` eases the curve and the height in and out
 * so corners and hills arrive smoothly instead of as steps.
 */
export function buildTrack(seed = 7) {
  const random = createRandom(seed);
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { y: lastY, z: n * ROAD.segmentLength }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
      sprites: [],
      crates: [],
      boostPad: false,
      alley: false,
      arch: null,
      zone: 'harbour',
      fog: 0,
      clip: 0,
      looped: false,
      color: Math.floor(n / ROAD.rumbleLength) % 2,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, dy, zone) {
    const startY = lastY;
    const endY = startY + dy * ROAD.segmentLength;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
    for (let n = segments.length - total; n < segments.length; n++) segments[n].zone = zone;
  }

  // The lap, zone by zone: harbour straight, lantern lane, palm bend, the
  // market esses, the hairpin with its alley, then home along the sunset wall.
  addRoad(16, 20, 14, 0, 0, 'harbour'); // start / finish straight
  addRoad(16, 20, 14, 2, 4, 'lantern'); // gentle right, rising
  addRoad(14, 16, 12, 0, 16, 'lantern'); // climb to the lantern terrace
  addRoad(20, 22, 18, -3, -8, 'palm'); // palm bend, falling left
  addRoad(14, 16, 14, 4, 0, 'market'); // market esses, right
  addRoad(14, 16, 14, -4, 0, 'market'); // market esses, left
  addRoad(16, 20, 14, 0, 2, 'market'); // spice row straight
  addRoad(24, 26, 20, 6, 12, 'hairpin'); // sunset hairpin (alley inside)
  addRoad(14, 16, 14, 0, -26, 'harbour'); // harbour drop
  addRoad(20, 22, 18, -2.5, -4, 'palm'); // long left sweep
  addRoad(18, 20, 16, 3.5, 6, 'lantern'); // lantern right
  addRoad(16, 22, 16, 0, -2, 'harbour'); // run to the line

  const trackLength = segments.length * ROAD.segmentLength;

  // Roadside dressing: stalls and sacks crowd the market, palms and lanterns
  // line the harbour, and every zone keeps a clear view of the racing line.
  for (const segment of segments) {
    const n = segment.index;
    if (n % 2 === 0) {
      const kind = segment.zone === 'market'
        ? random.pick(['stall', 'sacks', 'crate', 'lantern', 'stall'])
        : random.pick(SCENERY_KINDS);
      segment.sprites.push({ kind, offset: -random.range(2.0, 3.0), scale: random.range(0.85, 1.15), flip: false, hue: random.next() });
    }
    if (n % 2 === 1) {
      const kind = segment.zone === 'market'
        ? random.pick(['stall', 'barrels', 'sacks', 'sign', 'stall'])
        : random.pick(SCENERY_KINDS);
      segment.sprites.push({ kind, offset: random.range(2.0, 3.0), scale: random.range(0.85, 1.15), flip: true, hue: random.next() });
    }
    if (n % 17 === 5) segment.sprites.push({ kind: 'palm', offset: -random.range(3.2, 4.4), scale: 1.5, flip: false, hue: random.next() });
    if (n % 23 === 11) segment.sprites.push({ kind: 'palm', offset: random.range(3.2, 4.4), scale: 1.5, flip: true, hue: random.next() });
  }

  // Bunting arches straddle the road at the zone gates; the finish gantry
  // stands over segment 2 so the whole grid sees it at the countdown.
  for (const at of [110, 220, 340, 450, 560]) {
    if (segments[at]) segments[at].arch = 'bunting';
  }
  segments[2].arch = 'finish';
  segments[0].startLine = true;
  segments[1].startLine = true;

  // Spice crates in rows of three, spaced so a comeback item is never far.
  for (const at of [70, 165, 260, 320, 395, 490, 580]) {
    if (!segments[at]) continue;
    for (const offset of [-0.55, 0, 0.55]) {
      segments[at].crates.push({ offset, taken: false, respawn: 0, phase: random.next() * Math.PI * 2 });
    }
  }

  // Boost pads on the exits of the slow corners reward the brave line.
  for (const at of [200, 375, 520]) {
    if (segments[at]) segments[at].boostPad = true;
    if (segments[at + 1]) segments[at + 1].boostPad = true;
  }

  // The spice alley: a paved shortcut hugging the inside of the hairpin.
  // Riding the terracotta strip (right of the road) skips the gravel slowdown.
  for (let n = 348; n < 406 && n < segments.length; n++) segments[n].alley = true;

  return { segments, trackLength };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const index = Math.floor(z / ROAD.segmentLength) % n;
  return track.segments[(index + n) % n];
}

/** Fraction of the lap (0..1) for a progress value, for the minimap. */
export function lapFraction(track, progress) {
  const f = (progress % track.trackLength) / track.trackLength;
  return f < 0 ? f + 1 : f;
}
