// Race simulation: countdown, player physics with drift and boost, seven
// rival drivers with rubber-banding, spice-crate items, peels, lap timing,
// positions and the finish. Pure state and stepping — drawing lives in
// render.js, sound in audio.js, and both read the events this returns.

import { DRIVERS, ITEMS, KART, LAPS, clamp, overlap } from './config.js';
import { segmentAt } from './track.js';

export const ITEM_ORDER = Object.keys(ITEMS);

/** Grid slots front to back; the player starts last, alone in the centre,
 *  with all seven rivals in view ahead to hunt through. */
const GRID = [
  { driver: 3, back: 0, x: -0.46 },
  { driver: 1, back: 0, x: 0.46 },
  { driver: 5, back: 950, x: -0.46 },
  { driver: 2, back: 950, x: 0.46 },
  { driver: 6, back: 1900, x: -0.46 },
  { driver: 4, back: 1900, x: 0.46 },
  { driver: 7, back: 2850, x: 0 },
  { driver: 0, back: 3800, x: 0 },
];

export function createRace(track, difficulty, random) {
  const racers = GRID.map((slot) => {
    const driverIndex = slot.driver;
    return {
      driverIndex,
      isPlayer: driverIndex === 0,
      progress: -800 - slot.back,
      x: slot.x,
      speed: 0,
      laneBase: (random.next() - 0.5) * 0.7,
      phase: random.next() * Math.PI * 2,
      spinTime: 0,
      boostTime: 0,
      shieldTime: 0,
      starTime: 0,
      finished: false,
      finishTime: null,
      pendingItem: null,
      pendingTimer: 0,
      bumpCooldown: 0,
    };
  });
  const player = racers.find((r) => r.isPlayer);
  Object.assign(player, {
    item: null,
    itemCharges: 0,
    rollTime: 0,
    rollDisplay: null,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    position: 8,
    offRoad: false,
    inAlley: false,
    alleyAnnounced: false,
  });

  const state = {
    track,
    difficulty,
    random,
    racers,
    player,
    peels: [],
    phase: 'countdown', // countdown -> racing -> finished
    countdown: 3.6,
    countdownShown: 4,
    time: 0,
    message: null,
    messageUntil: 0,
    messageAt: 0,
    position: 8,
    wrongWay: false,
  };

  function setMessage(text, seconds = 1.8) {
    state.message = text;
    state.messageAt = state.time;
    state.messageUntil = state.time + seconds;
  }

  function zOf(racer) {
    const L = track.trackLength;
    return ((racer.progress % L) + L) % L;
  }

  function rollItem() {
    const band = state.position <= 2 ? 0 : state.position <= 5 ? 1 : 2;
    let total = 0;
    for (const key of ITEM_ORDER) total += ITEMS[key].weight[band];
    let pick = random.next() * total;
    for (const key of ITEM_ORDER) {
      pick -= ITEMS[key].weight[band];
      if (pick <= 0) return key;
    }
    return 'chili';
  }

  function spinOut(racer, events) {
    if (racer.starTime > 0) return false;
    if (racer.shieldTime > 0) {
      racer.shieldTime = 0;
      if (racer.isPlayer) {
        setMessage('SHIELD SAVED YOU!');
        events.push('shield-pop');
      }
      return false;
    }
    if (racer.spinTime > 0) return false;
    racer.spinTime = 1.15;
    racer.drifting = false;
    racer.driftCharge = 0;
    if (racer.isPlayer) {
      setMessage('SPUN OUT!');
      events.push('spin');
    }
    return true;
  }

  function grantCrate(racer, events) {
    if (racer.isPlayer) {
      if (player.item || player.rollTime > 0) return;
      player.rollTime = 0.75;
      events.push('pickup');
    } else if (!racer.pendingItem) {
      // Rivals mostly boost, sometimes shield, and drop a peel when ahead.
      const ahead = racer.progress > player.progress;
      const roll = random.next();
      racer.pendingItem = ahead && roll < 0.3 ? 'peel' : roll < 0.72 ? 'chili' : 'bubble';
      racer.pendingTimer = random.range(0.8, 2.2);
    }
  }

  function checkCrates(racer, events) {
    const segment = segmentAt(track, zOf(racer));
    for (const crate of segment.crates) {
      if (crate.taken) continue;
      if (overlap(racer.x, 0.55, crate.offset, 0.5, 0.9)) {
        if (racer.isPlayer && (player.item || player.rollTime > 0)) continue;
        crate.taken = true;
        crate.respawn = 7;
        grantCrate(racer, events);
      }
    }
  }

  function useItem(events) {
    if (state.phase !== 'racing' || !player.item || player.spinTime > 0) return;
    const item = player.item;
    if (item === 'chili' || item === 'triple') {
      player.boostTime = Math.max(player.boostTime, 1.9);
      setMessage('CHILI BOOST! 🌶');
      events.push('boost');
      if (item === 'triple' && --player.itemCharges > 0) return;
    } else if (item === 'bubble') {
      player.shieldTime = 9;
      setMessage('BUBBLE SHIELD UP!');
      events.push('shield');
    } else if (item === 'peel') {
      state.peels.push({ progress: player.progress - 420, x: player.x, age: 0, owner: player });
      setMessage('SLICK PEEL DROPPED!');
      events.push('drop');
    } else if (item === 'starfruit') {
      player.starTime = 4.2;
      player.boostTime = Math.max(player.boostTime, 4.2);
      setMessage('STARFRUIT SURGE! ⭐');
      events.push('boost');
    }
    player.item = null;
    player.itemCharges = 0;
  }

  function updatePlayer(dt, input, events) {
    const segment = segmentAt(track, zOf(player));
    const speedPercent = player.speed / KART.maxSpeed;
    const boosting = player.boostTime > 0;
    const topSpeed = KART.maxSpeed * (player.starTime > 0 ? 1.36 : boosting ? 1.30 : 1);
    player.inAlley = segment.alley && player.x > 1 && player.x < 1.95;
    player.offRoad = Math.abs(player.x) > 1 && !player.inAlley;
    if (player.inAlley && !player.alleyAnnounced) {
      player.alleyAnnounced = true;
      setMessage('SPICE ALLEY SHORTCUT!', 2.2);
      events.push('pickup');
    }

    // Steering, with a drift that trades grip for a charged boost.
    const wantDrift = input.drift && input.steer !== 0 && player.speed > KART.maxSpeed * 0.48 && !player.offRoad;
    if (player.spinTime > 0) {
      player.drifting = false;
      player.driftCharge = 0;
    } else if (wantDrift) {
      if (!player.drifting) {
        player.drifting = true;
        player.driftDir = input.steer;
        player.driftCharge = 0;
      }
      player.driftCharge += dt;
      player.x += input.steer * KART.driftSteerRate * dt * (0.55 + speedPercent * 0.6);
    } else {
      if (player.drifting && player.driftCharge > 0.55) {
        player.boostTime = Math.max(player.boostTime, Math.min(1.7, player.driftCharge * 0.95));
        setMessage(player.driftCharge > 1.15 ? 'SUPER DRIFT BOOST!' : 'DRIFT BOOST!');
        events.push('boost');
      }
      player.drifting = false;
      player.driftCharge = 0;
      if (player.spinTime <= 0) {
        player.x += input.steer * KART.steerRate * dt * (0.35 + speedPercent * 0.85);
      }
    }
    // The corner itself pushes the kart wide; braking or drifting answers it.
    player.x -= segment.curve * speedPercent * dt * 0.62;
    player.x = clamp(player.x, -2.7, 2.7);

    // Longitudinal physics.
    if (player.spinTime > 0) {
      player.speed += (KART.maxSpeed * 0.12 - player.speed) * Math.min(1, dt * 3.2);
    } else if (input.gas || boosting) {
      player.speed += KART.accel * (boosting ? 1.7 : 1) * dt;
    } else if (input.brake) {
      player.speed += (player.speed > 400 ? KART.brake : -2600) * dt;
    } else {
      player.speed += KART.decel * dt;
    }
    if (player.offRoad && player.speed > KART.offRoadLimit) {
      player.speed += KART.offRoadDecel * dt;
    }
    // Sharp corners scrub speed unless the kart is drifting through them:
    // braking and drift lines are how the hairpin is won.
    if (!player.drifting && Math.abs(segment.curve) > 3 && player.speed > KART.maxSpeed * 0.62) {
      player.speed -= (Math.abs(segment.curve) - 3) * 1050 * dt;
    }
    player.speed = clamp(player.speed, KART.reverseMax, topSpeed);
    if (!boosting && player.speed > KART.maxSpeed) {
      player.speed = Math.max(KART.maxSpeed, player.speed - 5200 * dt);
    }
    state.wrongWay = player.speed < -300;

    // Boost pads are a free chili for whoever threads the centre line.
    if (segment.boostPad && Math.abs(player.x) < 0.72 && player.speed > 2000) {
      if (player.boostTime < 0.75) events.push('boost');
      player.boostTime = Math.max(player.boostTime, 0.95);
    }

    checkCrates(player, events);
    if (player.rollTime > 0) {
      player.rollTime -= dt;
      player.rollDisplay = ITEM_ORDER[Math.floor(state.time * 14) % ITEM_ORDER.length];
      if (player.rollTime <= 0) {
        player.item = rollItem();
        player.itemCharges = player.item === 'triple' ? 3 : 1;
        player.rollDisplay = null;
        setMessage(`${ITEMS[player.item].icon} ${ITEMS[player.item].label}`, 1.5);
        events.push('pickup');
      }
    }
  }

  function updateRival(rival, dt, events) {
    const segment = segmentAt(track, zOf(rival));
    const driver = DRIVERS[rival.driverIndex];
    const gap = player.progress - rival.progress;
    const rubber = 1 + clamp(gap / 65000, -1, 1) * difficulty.rubber;
    const curveFactor = 1 - Math.min(0.22, Math.abs(segment.curve) * 0.030);
    let target = KART.maxSpeed * difficulty.rivalTop * (1 + driver.skill) * rubber * curveFactor;
    if (rival.boostTime > 0) target = KART.maxSpeed * 1.24;
    if (rival.spinTime > 0) target = KART.maxSpeed * 0.10;
    if (rival.finished) target = KART.maxSpeed * 0.55;

    const rate = target > rival.speed ? 4300 : 6500;
    rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
    rival.speed = clamp(rival.speed, 0, KART.maxSpeed * 1.3);

    // Racing line: lean into the corner, keep a personal lane, dodge peels.
    let lane = clamp(-segment.curve * 0.085, -0.55, 0.55) + rival.laneBase * 0.55
      + Math.sin(state.time * 0.35 + rival.phase) * 0.14;
    for (const peel of state.peels) {
      const ahead = peel.progress - rival.progress;
      if (ahead > 0 && ahead < 1500 && Math.abs(peel.x - rival.x) < 0.45) {
        lane = peel.x + (rival.x >= peel.x ? 0.75 : -0.75);
      }
    }
    if (rival.spinTime <= 0) {
      rival.x += clamp(lane - rival.x, -0.85 * dt, 0.85 * dt);
    }
    rival.x = clamp(rival.x, -1.25, 1.25);

    checkCrates(rival, events);
    if (rival.pendingItem) {
      rival.pendingTimer -= dt;
      if (rival.pendingTimer <= 0) {
        if (rival.pendingItem === 'chili') rival.boostTime = Math.max(rival.boostTime, 1.8);
        else if (rival.pendingItem === 'bubble') rival.shieldTime = 8;
        else state.peels.push({ progress: rival.progress - 420, x: rival.x, age: 0, owner: rival });
        rival.pendingItem = null;
      }
    }
  }

  function updateCollisions(dt, events) {
    // Player against rivals: a bump, or a star-powered send.
    for (const rival of racers) {
      if (rival.isPlayer) continue;
      const dz = rival.progress - player.progress;
      if (Math.abs(dz) > 360 || Math.abs(rival.x - player.x) > 0.36) continue;
      if (player.starTime > 0) {
        if (spinOut(rival, events)) setMessage(`${DRIVERS[rival.driverIndex].name} SENT SPINNING!`);
        continue;
      }
      const push = player.x >= rival.x ? 1 : -1;
      player.x += push * dt * 1.5;
      rival.x -= push * dt * 0.7;
      if (dz > 0 && player.speed > rival.speed + 600) {
        player.speed = rival.speed + 600;
        if (player.bumpCooldown <= 0) {
          events.push('bump');
          player.bumpCooldown = 0.5;
        }
      }
    }
    // Peels catch anyone who threads them, owner included after a moment.
    for (const peel of state.peels) {
      peel.age += dt;
      for (const racer of racers) {
        if (peel.age < 0.6 && peel.owner === racer) continue;
        if (Math.abs(peel.progress - racer.progress) < 300 && Math.abs(peel.x - racer.x) < 0.30) {
          if (spinOut(racer, events) && !racer.isPlayer) {
            setMessage(`${DRIVERS[racer.driverIndex].name} HIT A PEEL!`);
          }
          peel.dead = true;
        }
      }
    }
    state.peels = state.peels.filter((peel) => !peel.dead && peel.age < 40);
  }

  function standings() {
    return [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  function updateProgress(dt, events) {
    for (const racer of racers) {
      racer.progress += racer.speed * dt;
      racer.spinTime = Math.max(0, racer.spinTime - dt);
      racer.boostTime = Math.max(0, racer.boostTime - dt);
      racer.shieldTime = Math.max(0, racer.shieldTime - dt);
      racer.starTime = Math.max(0, racer.starTime - dt);
      racer.bumpCooldown = Math.max(0, (racer.bumpCooldown ?? 0) - dt);
      if (!racer.finished && racer.progress >= LAPS * track.trackLength) {
        racer.finished = true;
        racer.finishTime = state.time;
        if (racer.isPlayer) {
          state.phase = 'finished';
          events.push(state.position === 1 ? 'finish-win' : 'finish');
        }
      }
    }
    const order = standings();
    state.position = order.indexOf(player) + 1;
    player.position = state.position;

    // Lap bookkeeping from total progress (the grid starts behind the line).
    const lapNow = clamp(Math.floor(player.progress / track.trackLength) + 1, 1, LAPS);
    if (lapNow > player.lap) {
      const lapTime = state.time - player.lapStart;
      player.lapTimes.push(lapTime);
      player.bestLap = player.bestLap === null ? lapTime : Math.min(player.bestLap, lapTime);
      player.lapStart = state.time;
      player.lap = lapNow;
      player.alleyAnnounced = false;
      setMessage(lapNow === LAPS ? '🏁 FINAL LAP!' : `LAP ${lapNow}`, 2.0);
      events.push(lapNow === LAPS ? 'final-lap' : 'lap');
    }
    if (player.finished && player.lapTimes.length < LAPS) {
      const lapTime = state.time - player.lapStart;
      player.lapTimes.push(lapTime);
      player.bestLap = player.bestLap === null ? lapTime : Math.min(player.bestLap, lapTime);
    }
  }

  /** Advance the race one fixed step. Returns sound/event names for audio. */
  function step(dt, input) {
    const events = [];
    // Spice crates grow back so the pack behind always has a chance.
    for (const segment of track.segments) {
      for (const crate of segment.crates) {
        if (crate.taken) {
          crate.respawn -= dt;
          if (crate.respawn <= 0) crate.taken = false;
        }
      }
    }

    if (state.phase === 'countdown') {
      state.countdown -= dt;
      const shown = Math.ceil(state.countdown - 0.6);
      if (shown !== state.countdownShown && shown >= 0) {
        state.countdownShown = shown;
        events.push(shown === 0 ? 'go' : 'count');
        if (shown === 0) {
          state.phase = 'racing';
          setMessage('GO! GO! GO!', 1.2);
        }
      }
      return events;
    }

    state.time += dt;
    if (state.phase === 'finished') {
      // Victory lap autopilot behind the results panel.
      updatePlayer(dt, { steer: clamp(-player.x, -1, 1), gas: true, brake: false, drift: false }, events);
    } else {
      updatePlayer(dt, input, events);
    }
    for (const rival of racers) {
      if (!rival.isPlayer) updateRival(rival, dt, events);
    }
    updateCollisions(dt, events);
    updateProgress(dt, events);
    if (state.message && state.time > state.messageUntil) state.message = null;
    return events;
  }

  return { state, step, useItem, standings, setMessage, zOf };
}
