// Screenshot scenes behind ?shot=grid|race|boost|finish. Each stages the real
// race simulation — an autopilot drives the player's kart through the actual
// physics, items and AI — so every screenshot is a frame the game itself
// produces, identical for the same seed.

import { KART, STEP, clamp } from './config.js';
import { segmentAt } from './track.js';

/** A competent autopilot: racing line, crate hunting, braking for hairpins. */
function autopilotInput(race) {
  const state = race.state;
  const player = state.player;
  const L = state.track.trackLength;
  const z = ((player.progress % L) + L) % L;
  const ahead = segmentAt(state.track, z + 2600);
  let desired = clamp(-ahead.curve * 0.075, -0.52, 0.52);

  // Hunt the next spice-crate row when empty-handed.
  if (!player.item && player.rollTime <= 0) {
    for (let n = 4; n < 42; n++) {
      const segment = state.track.segments[(ahead.index + n) % state.track.segments.length];
      const crate = segment.crates.find((c) => !c.taken);
      if (crate) {
        desired = crate.offset;
        break;
      }
    }
  }
  // Do not rear-end a rival: slip to the emptier side.
  for (const rival of state.racers) {
    if (rival.isPlayer) continue;
    const dz = rival.progress - player.progress;
    if (dz > 0 && dz < 1700 && Math.abs(rival.x - player.x) < 0.42) {
      desired = rival.x + (player.x >= rival.x ? 0.72 : -0.72);
    }
  }
  const steer = desired - player.x > 0.07 ? 1 : desired - player.x < -0.07 ? -1 : 0;
  const sharp = Math.abs(ahead.curve) > 4.4;
  return {
    steer,
    gas: true,
    brake: sharp && player.speed > KART.maxSpeed * 0.80,
    drift: Math.abs(ahead.curve) > 3.4 && player.speed > KART.maxSpeed * 0.62 && steer !== 0,
  };
}

function driveFor(race, seconds, useItemsUntil = Infinity) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (race.state.player.item && race.state.time < useItemsUntil && race.state.position > 2) {
      race.useItem([]);
    }
    race.step(STEP, autopilotInput(race));
    if (race.state.phase === 'finished') break;
  }
}

/**
 * Stage one named scene on a fresh race. Returns the UI screen to draw and a
 * fixed clock value so crate bobbing and confetti are reproducible.
 */
export function stageShot(name, race) {
  const state = race.state;
  const player = state.player;

  if (name === 'race') {
    state.phase = 'racing';
    driveFor(race, 5.2, 3);
    if (!player.item && player.rollTime <= 0) {
      player.item = 'chili';
      player.itemCharges = 1;
    }
    race.setMessage('', 0);
    state.message = null;
    return { ui: 'race', now: 8.4, steer: 0 };
  }

  if (name === 'boost') {
    state.phase = 'racing';
    driveFor(race, 16, 9);
    // The action moment, staged on the spice-row straight of lap 2 where the
    // stalls and the next crate row frame it: mid-drift on full boost,
    // rivals right there, a peel on the line ahead, a starfruit in hand.
    player.progress = state.track.trackLength + 290 * 200;
    player.x = 0.12;
    player.lap = 2;
    player.boostTime = 1.7;
    player.drifting = true;
    player.driftDir = 1;
    player.driftCharge = 1.32;
    player.item = 'starfruit';
    player.itemCharges = 1;
    player.speed = KART.maxSpeed * 1.18;
    const offsets = [3400, 2100, -2700, 4500, -4400, 6100, 8000];
    const lanes = [-0.35, 0.42, 0.4, -0.28, -0.4, 0.15, -0.1];
    let i = 0;
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      racer.progress = player.progress + offsets[i];
      racer.x = lanes[i];
      racer.speed = KART.maxSpeed * 0.92;
      if (i === 0) racer.shieldTime = 6;
      if (i === 1) racer.boostTime = 1.4;
      i += 1;
    }
    state.peels.push({ progress: player.progress + 5200, x: -0.2, age: 2, owner: null });
    state.position = race.standings().indexOf(player) + 1;
    player.position = state.position;
    race.setMessage('SUPER DRIFT BOOST!', 5);
    state.messageAt = state.time - 0.4; // settled banner, past the pop-in
    return { ui: 'race', now: 5.1, steer: 1 };
  }

  if (name === 'finish') {
    state.phase = 'racing';
    driveFor(race, 12, 8);
    // Cross the line first with the pack right behind: real standings math
    // then renders the results table from these finish times and gaps.
    const L = state.track.trackLength;
    player.progress = 3 * L + 2400;
    player.finished = true;
    player.finishTime = 31.2;
    player.lap = 3;
    player.lapTimes = [11.4, 10.0, 9.8];
    player.bestLap = 9.8;
    player.item = null;
    player.boostTime = 0;
    player.speed = 6200;
    state.time = 31.2;
    const gaps = [1.8, 3.4, 5.1, 6.9, 9.2, 11.6, 14.3];
    let i = 0;
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      racer.progress = 3 * L - gaps[i] * 8200;
      racer.finished = i < 4;
      racer.finishTime = i < 4 ? 31.2 + gaps[i] : null;
      i += 1;
    }
    state.phase = 'finished';
    state.position = 1;
    player.position = 1;
    return { ui: 'results', now: 2.3, steer: 0 };
  }

  // grid: the title screen over the full starting grid, gantry ahead,
  // camera pulled back so all eight karts are in frame.
  return { ui: 'title', now: 1.2, steer: 0, cameraPull: 1500 };
}
