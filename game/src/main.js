// Boot and the one loop: title (over the starting grid), countdown, race,
// pause and results. Fixed 1/60 s simulation steps, canvas rendering, and
// ?shot=grid|race|boost|finish staging for screenshots (see shots.js).

import { DIFFICULTIES, STEP, VIEW, clamp } from './config.js';
import { buildTrack, createRandom } from './track.js';
import { createRace } from './race.js';
import { createRenderer } from './render.js';
import { ACTION_CONFIRM, ACTION_ITEM, ACTION_LEFT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_RIGHT, createInput } from './input.js';
import { AGAIN_BUTTON, DIFFICULTY_BUTTONS, START_BUTTON, TITLE_BUTTON } from './screens.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

function inside(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function readBest() {
  try {
    const value = Number.parseFloat(window.localStorage.getItem('saffron-sprint-best') ?? '');
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('saffron-sprint-best', String(value));
  } catch {
    // Storage can be off; the best time then lasts this visit only.
  }
}

let difficultyIndex = 1; // GRAND PRIX
let race = null;
let ui = 'title';
let bestTime = readBest();
let finishTimer = 0;
let announcedLap = 1;

function newRace() {
  const track = buildTrack(seed);
  race = createRace(track, DIFFICULTIES[difficultyIndex], createRandom(seed * 31 + difficultyIndex));
  announcedLap = 1;
  finishTimer = 0;
}

function announce(text) {
  status.textContent = text;
}

function startRace() {
  newRace();
  ui = 'race';
  audio.unlock();
  announce('Countdown. Three laps, eight karts. Good luck!');
}

function toTitle() {
  newRace();
  ui = 'title';
  announce('Saffron Sprint. Press Enter or tap Start Race.');
}

function playEvents(events) {
  for (const event of events) {
    if (event === 'count') audio.countdown(false);
    else if (event === 'go') audio.countdown(true);
    else if (event === 'pickup') audio.pickup();
    else if (event === 'boost') audio.boost();
    else if (event === 'shield' || event === 'shield-pop') audio.shield();
    else if (event === 'drop') audio.drop();
    else if (event === 'spin') audio.spin();
    else if (event === 'bump') audio.bump();
    else if (event === 'lap') audio.lap(false);
    else if (event === 'final-lap') audio.lap(true);
    else if (event === 'finish') audio.finish(false);
    else if (event === 'finish-win') audio.finish(true);
  }
}

// Screenshot mode: stage the scene, paint it, flag readiness for the camera.
const shot = params.get('shot');
if (shot) {
  newRace();
  const scene = stageShot(shot, race);
  let painted = 0;
  const paint = () => {
    renderer.draw(race, scene.ui, {
      difficultyIndex,
      muted: false,
      bestTime: null,
      showPedals: false,
      pedalDown: () => false,
      steer: scene.steer,
      now: scene.now,
      cameraPull: scene.cameraPull ?? 0,
    }, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas, toLogical);
  let showPedals = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (ui === 'race') showPedals = true;
  });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  newRace();
  announce('Saffron Sprint, Spice Market Grand Prix. Press Enter to race.');
  let accumulator = 0;
  let last = performance.now();
  const startedAt = last;

  function handleActions() {
    const actions = input.takeActions();
    const pointer = input.takePointer();
    if (actions & ACTION_MUTE) audio.toggleMute();

    if (ui === 'title') {
      if (actions & ACTION_LEFT) difficultyIndex = (difficultyIndex + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
      if (actions & ACTION_RIGHT) difficultyIndex = (difficultyIndex + 1) % DIFFICULTIES.length;
      if (pointer) {
        const picked = DIFFICULTY_BUTTONS.find((rect) => inside(pointer, rect));
        if (picked) {
          difficultyIndex = picked.index;
          audio.click();
        } else if (inside(pointer, START_BUTTON)) {
          startRace();
          return;
        }
      }
      if (actions & ACTION_CONFIRM) startRace();
      return;
    }

    if (ui === 'results') {
      if (pointer && inside(pointer, TITLE_BUTTON)) toTitle();
      else if ((pointer && inside(pointer, AGAIN_BUTTON)) || (actions & (ACTION_CONFIRM | ACTION_RESTART))) startRace();
      else if (actions & ACTION_PAUSE) toTitle();
      return;
    }

    // Racing or paused.
    if (actions & ACTION_PAUSE) {
      ui = ui === 'paused' ? 'race' : 'paused';
      announce(ui === 'paused' ? 'Paused.' : 'Racing.');
    }
    if (actions & ACTION_RESTART) startRace();
    if ((actions & ACTION_ITEM) && ui === 'race') {
      const events = [];
      race.useItem(events);
      playEvents(events);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();

    if (ui === 'race') {
      accumulator += dt;
      while (accumulator >= STEP) {
        const events = race.step(STEP, {
          steer: input.steer(),
          gas: input.gas(),
          brake: input.brake(),
          drift: input.drift(),
        });
        playEvents(events);
        accumulator -= STEP;
        if (race.state.phase === 'finished') break;
      }
      const state = race.state;
      if (state.player.lap !== announcedLap) {
        announcedLap = state.player.lap;
        announce(announcedLap === 3 ? 'Final lap!' : `Lap ${announcedLap}. Position ${state.position} of 8.`);
      }
      if (state.phase === 'finished') {
        finishTimer += dt;
        if (finishTimer === dt) {
          race.setMessage('🏁 FINISH!', 1.4);
          const finishTime = state.player.finishTime;
          if (finishTime && (bestTime === null || finishTime < bestTime)) {
            bestTime = finishTime;
            saveBest(bestTime);
          }
          announce(`Finished in position ${state.position} of 8.`);
        }
        if (finishTimer > 1.5) ui = 'results';
      }
    } else {
      accumulator = 0;
      // The results backdrop keeps rolling on the victory lap.
      if (ui === 'results') {
        race.step(STEP, { steer: 0, gas: true, brake: false, drift: false });
      }
    }

    const state = race.state;
    audio.update(
      dt,
      clamp(state.player.speed / 12200, 0, 1.35),
      state.player.drifting,
      ui === 'race' && state.phase === 'racing',
    );
    renderer.draw(race, ui, {
      difficultyIndex,
      muted: audio.muted,
      bestTime,
      showPedals: showPedals && ui === 'race',
      pedalDown: (id) => input.pedalIsDown(id),
      steer: ui === 'race' ? input.steer() : 0,
      now: (now - startedAt) / 1000,
      // Title shows the whole grid; the countdown swoops in behind the kart.
      cameraPull: ui === 'title'
        ? 1500
        : state.phase === 'countdown'
          ? 1500 * Math.max(0, state.countdown / 3.6) ** 1.4
          : 0,
    }, ui === 'paused' ? 0 : dt);
  }
  requestAnimationFrame(frame);
}
