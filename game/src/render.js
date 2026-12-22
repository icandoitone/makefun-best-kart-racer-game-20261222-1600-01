// Renderer: a pseudo-3D segmented road under a sunset spice-market sky.
// Segments are projected from the camera behind the player's kart, painted
// front to back with a clipping horizon, then scenery, crates, peels, rival
// karts and arches are painted back to front into the same projection.
// The HUD (lap, position, item, speed, minimap, standings) sits on top.

import { DRIVERS, ITEMS, KART, LAPS, PALETTE, ROAD, VIEW, clamp, formatTime, ordinal } from './config.js';
import { drawArch, drawCrate, drawKart, drawPeel, drawScenery } from './kart-art.js';
import { drawPause, drawResults, drawTitle, panel } from './screens.js';
import { lapFraction } from './track.js';
import { PEDALS } from './input.js';

const SCENERY_HEIGHT = { palm: 2450, lantern: 1850, stall: 1500, sacks: 900, barrels: 950, crate: 1050, sign: 1350 };
const KART_WORLD_WIDTH = 640;

/** Minimap circuit outline (closed loop, normalised coordinates). */
const MAP_POINTS = [
  [0.30, 0.88], [0.62, 0.92], [0.88, 0.78], [0.94, 0.52], [0.78, 0.34],
  [0.86, 0.14], [0.60, 0.05], [0.38, 0.16], [0.16, 0.10], [0.05, 0.32],
  [0.18, 0.52], [0.07, 0.72],
];

function mapSamples() {
  const samples = [];
  const n = MAP_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = MAP_POINTS[(i + n - 1) % n];
    const p1 = MAP_POINTS[i];
    const p2 = MAP_POINTS[(i + 1) % n];
    const p3 = MAP_POINTS[(i + 2) % n];
    for (let j = 0; j < 24; j++) {
      const t = j / 24;
      const t2 = t * t;
      const t3 = t2 * t;
      samples.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return samples;
}
const MAP_SAMPLES = mapSamples();

function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = (point.world.x ?? 0) - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = ROAD.cameraDepth / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW.width / 2 + point.screen.scale * point.camera.x * VIEW.width / 2);
  point.screen.y = Math.round(VIEW.height / 2 - point.screen.scale * point.camera.y * VIEW.height / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD.width * VIEW.width / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  let skyOffset = 0;
  let hillOffset = 0;

  function drawSky(state, dt) {
    const { width: W, height: H } = VIEW;
    const horizon = H / 2;
    const speedPercent = clamp(state.player.speed / KART.maxSpeed, 0, 1.3);
    const curve = state.track.segments[Math.floor(((state.player.progress % state.track.trackLength) + state.track.trackLength) % state.track.trackLength / ROAD.segmentLength)].curve;
    skyOffset = (skyOffset + curve * speedPercent * dt * 14) % W;
    hillOffset = (hillOffset + curve * speedPercent * dt * 34) % W;

    const sky = ctx.createLinearGradient(0, 0, 0, horizon + 30);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.52, PALETTE.skyMid);
    sky.addColorStop(0.86, PALETTE.skyLow);
    sky.addColorStop(1, '#ffc98a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 30);

    // Low sun with a soft halo, drifting against the corners.
    const sunX = W * 0.70 - skyOffset * 0.35;
    const sunY = horizon - 52;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    halo.addColorStop(0, 'rgba(255,217,138,0.9)');
    halo.addColorStop(0.35, 'rgba(255,170,90,0.45)');
    halo.addColorStop(1, 'rgba(255,154,92,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
    ctx.fill();

    // Early stars up top.
    ctx.fillStyle = 'rgba(255,243,214,0.8)';
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 173.3 - skyOffset * 0.5) % W + W) % W;
      const sy = (i * 47.7) % 150;
      ctx.globalAlpha = 0.25 + ((i * 29) % 10) / 16;
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;

    // The sea along the horizon, glittering under the sun.
    ctx.fillStyle = PALETTE.sea;
    ctx.fillRect(0, horizon - 16, W, 20);
    ctx.fillStyle = PALETTE.seaSparkle;
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 97.1 - hillOffset * 0.6) % W + W) % W;
      const sy = horizon - 13 + ((i * 13) % 14);
      ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 14;
      ctx.fillRect(sx, sy, 14 + (i % 4) * 7, 1.8);
    }
    ctx.globalAlpha = 1;

    // Two silhouette layers of harbour town: domes, towers, a lighthouse.
    drawSkyline(horizon - 12, skyOffset, 0.38, PALETTE.silhouetteFar, 7);
    drawSkyline(horizon - 4, hillOffset, 0.66, PALETTE.silhouetteNear, 13);
  }

  function drawSkyline(baseY, offset, scale, color, seed) {
    const W = VIEW.width;
    ctx.fillStyle = color;
    const period = 640;
    for (let copy = -1; copy < 3; copy++) {
      const ox = copy * period - (offset % period);
      let x = ox;
      for (let i = 0; i < 9; i++) {
        const w = 44 + ((i * seed * 17) % 46);
        const h = (34 + ((i * seed * 29) % 74)) * scale;
        ctx.fillRect(x, baseY - h, w, h);
        if ((i + seed) % 3 === 0) { // dome
          ctx.beginPath();
          ctx.arc(x + w / 2, baseY - h, w * 0.34, Math.PI, 0);
          ctx.fill();
          ctx.fillRect(x + w / 2 - 1.5, baseY - h - w * 0.34 - 12 * scale, 3, 12 * scale);
        } else if ((i + seed) % 3 === 1) { // minaret / tower
          ctx.fillRect(x + w / 2 - 4, baseY - h - 34 * scale, 8, 34 * scale);
          ctx.beginPath();
          ctx.moveTo(x + w / 2 - 8, baseY - h - 34 * scale);
          ctx.lineTo(x + w / 2, baseY - h - 52 * scale);
          ctx.lineTo(x + w / 2 + 8, baseY - h - 34 * scale);
          ctx.closePath();
          ctx.fill();
        }
        // Lit windows.
        ctx.fillStyle = 'rgba(255,210,120,0.85)';
        for (let wy = 0; wy < 3; wy++) {
          for (let wx = 0; wx < 3; wx++) {
            if ((i * 7 + wy * 3 + wx + seed) % 3 === 0) {
              ctx.fillRect(x + 8 + wx * (w / 3.4), baseY - h + 10 + wy * 16 * scale, 4, 5);
            }
          }
        }
        ctx.fillStyle = color;
        x += w + 14;
      }
      // Lighthouse at the end of each period.
      const lx = ox + period - 52;
      ctx.fillRect(lx, baseY - 96 * scale, 20, 96 * scale);
      ctx.beginPath();
      ctx.moveTo(lx - 4, baseY - 96 * scale);
      ctx.lineTo(lx + 10, baseY - 116 * scale);
      ctx.lineTo(lx + 24, baseY - 96 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,230,160,0.95)';
      ctx.beginPath();
      ctx.arc(lx + 10, baseY - 100 * scale, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
    }
  }

  function drawRoadAndSprites(state, meta) {
    const track = state.track;
    const player = state.player;
    const L = track.trackLength;
    const playerZ = ((player.progress % L) + L) % L;
    // Title / countdown camera pulls back so the whole grid is in frame.
    const position = ((playerZ - (meta.cameraPull ?? 0)) % L + L) % L;
    const baseSegment = track.segments[Math.floor(position / ROAD.segmentLength) % track.segments.length];
    const basePercent = (position % ROAD.segmentLength) / ROAD.segmentLength;
    const playerSegment = track.segments[Math.floor((position + 984) / ROAD.segmentLength) % track.segments.length];
    const playerPercent = ((position + 984) % ROAD.segmentLength) / ROAD.segmentLength;
    const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

    let maxy = VIEW.height;
    let x = 0;
    let dx = -(basePercent * baseSegment.curve);

    // Rivals and peels grouped by the segment they stand on.
    const bySegment = new Map();
    const addTo = (index, entry) => {
      if (!bySegment.has(index)) bySegment.set(index, []);
      bySegment.get(index).push(entry);
    };
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      const z = ((racer.progress % L) + L) % L;
      addTo(Math.floor(z / ROAD.segmentLength) % track.segments.length, { kind: 'kart', racer, z });
    }
    for (const peel of state.peels) {
      const z = ((peel.progress % L) + L) % L;
      addTo(Math.floor(z / ROAD.segmentLength) % track.segments.length, { kind: 'peel', peel, z });
    }

    for (let n = 0; n < ROAD.drawDistance; n++) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      segment.looped = segment.index < baseSegment.index;
      segment.fog = Math.pow(n / ROAD.drawDistance, 2.1);
      segment.clip = maxy;
      const cameraZ = position - (segment.looped ? L : 0);
      project(segment.p1, player.x * ROAD.width - x, ROAD.cameraHeight + playerY, cameraZ);
      project(segment.p2, player.x * ROAD.width - x - dx, ROAD.cameraHeight + playerY, cameraZ);
      x += dx;
      dx += segment.curve;

      if (segment.p1.camera.z <= ROAD.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) {
        continue;
      }
      const p1 = segment.p1.screen;
      const p2 = segment.p2.screen;
      const light = segment.color === 0;
      const market = segment.zone === 'market' || segment.zone === 'hairpin';

      // Ground strip.
      ctx.fillStyle = market
        ? (light ? PALETTE.plazaLight : PALETTE.plazaDark)
        : (light ? PALETTE.sandLight : PALETTE.sandDark);
      ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);

      // The spice alley: paved terracotta strip inside the hairpin.
      if (segment.alley) {
        polygon(ctx,
          p1.x + p1.w, p1.y, p1.x + p1.w * 2.05, p1.y,
          p2.x + p2.w * 2.05, p2.y, p2.x + p2.w, p2.y, PALETTE.alley);
      }

      // Rumble edges, then the asphalt.
      const r1 = p1.w / 7.5;
      const r2 = p2.w / 7.5;
      const rumble = light ? PALETTE.rumbleLight : PALETTE.rumbleDark;
      polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
      polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
      polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
        light ? PALETTE.asphaltLight : PALETTE.asphaltDark);

      // Lane dashes.
      if (light) {
        const lw1 = p1.w * 0.018;
        const lw2 = p2.w * 0.018;
        for (const laneX of [-1 / 3, 1 / 3]) {
          polygon(ctx,
            p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
            p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, PALETTE.lane);
        }
      }

      // Chequered start / finish line.
      if (segment.startLine) {
        const cells = 10;
        for (let i = 0; i < cells; i++) {
          const a = -1 + (2 * i) / cells;
          const b = -1 + (2 * (i + 1)) / cells;
          polygon(ctx,
            p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y,
            p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y,
            i % 2 ? '#fff3d6' : '#241a2e');
        }
      }

      // Boost pad: glowing teal chevrons on the centre line.
      if (segment.boostPad) {
        const pulse = 0.65 + Math.sin(meta.now * 7) * 0.35;
        ctx.fillStyle = `rgba(25,194,184,${0.55 * pulse})`;
        polygon(ctx, p1.x - p1.w * 0.62, p1.y, p1.x + p1.w * 0.62, p1.y,
          p2.x + p2.w * 0.62, p2.y, p2.x - p2.w * 0.62, p2.y, ctx.fillStyle);
        ctx.fillStyle = `rgba(190,255,250,${0.85 * pulse})`;
        polygon(ctx, p1.x - p1.w * 0.34, p1.y, p1.x, (p1.y + p2.y) / 2,
          p2.x + p2.w * 0.34, p2.y, p2.x, (p1.y + p2.y) / 2, ctx.fillStyle);
      }

      // Sunset haze over the far road.
      if (segment.fog > 0.02) {
        ctx.fillStyle = `rgba(255,154,92,${segment.fog * 0.72})`;
        ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
      }
      maxy = p1.y;
    }

    // Sprites, crates, peels, karts and arches, far to near.
    for (let n = ROAD.drawDistance - 1; n >= 0; n--) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      const p1 = segment.p1.screen;
      if (segment.p1.camera.z <= ROAD.cameraDepth) continue;
      const scale = p1.scale;
      const pxPerUnit = scale * VIEW.width / 2;
      ctx.save();
      if (p1.y > segment.clip) {
        ctx.beginPath();
        ctx.rect(0, 0, VIEW.width, segment.clip);
        ctx.clip();
      }
      ctx.globalAlpha = 1 - segment.fog * 0.55;

      for (const sprite of segment.sprites) {
        const destX = p1.x + scale * sprite.offset * ROAD.width * VIEW.width / 2;
        const size = SCENERY_HEIGHT[sprite.kind] * sprite.scale * pxPerUnit;
        if (size < 3 || destX < -size || destX > VIEW.width + size) continue;
        drawScenery(ctx, sprite.kind, destX, p1.y, size, sprite.flip, sprite.hue);
      }

      if (segment.arch) {
        const archH = p1.w * 1.02;
        if (archH > 26) {
          drawArch(ctx, segment.arch, p1.x - p1.w * 1.22, p1.y, p1.x + p1.w * 1.22, p1.y, archH, meta.now);
        }
      }

      for (const crate of segment.crates) {
        if (crate.taken) continue;
        const destX = p1.x + scale * crate.offset * ROAD.width * VIEW.width / 2;
        const size = Math.min(168, 560 * pxPerUnit);
        if (size < 4) continue;
        drawCrate(ctx, destX, p1.y - size * 0.72, size, meta.now * 2.6 + crate.phase);
      }

      const entries = bySegment.get(segment.index) ?? [];
      for (const entry of entries) {
        // Skip anything behind the camera plane (e.g. a rival we just passed
        // who now sits on a segment the loop wraps to).
        let rel = entry.kind === 'kart' ? entry.racer.progress - player.progress : entry.peel.progress - player.progress;
        if (rel < -L / 2) rel += L;
        if (rel > L / 2) rel -= L;
        if (rel < -500 || rel > ROAD.drawDistance * ROAD.segmentLength) continue;
        if (entry.kind === 'peel') {
          const destX = p1.x + scale * entry.peel.x * ROAD.width * VIEW.width / 2;
          const size = 560 * pxPerUnit;
          if (size > 4) drawPeel(ctx, destX, p1.y, size);
        } else {
          const racer = entry.racer;
          const destX = p1.x + scale * racer.x * ROAD.width * VIEW.width / 2;
          const w = KART_WORLD_WIDTH * pxPerUnit;
          if (w < 5) continue;
          const bounce = Math.abs(Math.sin(meta.now * 16 + racer.phase)) * w * 0.012 * clamp(racer.speed / KART.maxSpeed, 0, 1);
          drawKart(ctx, destX, p1.y, w, DRIVERS[racer.driverIndex], {
            yaw: clamp(Math.sin(meta.now * 0.8 + racer.phase) * 0.35, -1, 1),
            bounce,
            flame: racer.boostTime > 0 ? 0.85 : 0,
            shield: racer.shieldTime > 0,
            star: racer.starTime > 0,
            spin: racer.spinTime > 0 ? (1.15 - racer.spinTime) * Math.PI * 2.4 : 0,
            name: DRIVERS[racer.driverIndex].name,
            scarfPhase: meta.now + racer.phase,
          });
        }
      }
      ctx.restore();
    }
  }

  function drawPlayerKart(state, meta) {
    const player = state.player;
    const speedPercent = clamp(player.speed / KART.maxSpeed, 0, 1.35);
    const boosting = player.boostTime > 0;
    const pull = meta.cameraPull ?? 0;
    const pullF = 984 / (984 + pull);
    const w = 318 * (boosting ? 1.045 : 1) * pullF;
    const lean = (meta.steer * 26 + (player.drifting ? player.driftDir * 34 : 0)) * pullF;
    const bounce = player.offRoad
      ? Math.abs(Math.sin(meta.now * 34)) * 7
      : Math.abs(Math.sin(meta.now * 15)) * 2.4 * speedPercent;
    const x = VIEW.width / 2 + lean;
    const y = VIEW.height / 2 + (VIEW.height - 14 - VIEW.height / 2) * pullF;

    // Drift sparks and off-road dust at the rear tires.
    if (player.drifting || (player.offRoad && player.speed > 2500)) {
      for (let i = 0; i < 40; i++) {
        const t = (meta.now * 3 + i * 0.618) % 1;
        const side = i % 2 ? -1 : 1;
        const sx = x + side * w * 0.42 - player.driftDir * t * 170 + Math.sin(i * 39.7) * 22;
        const sy = y - 4 - t * 62 + Math.cos(i * 17.3) * 10;
        ctx.globalAlpha = (1 - t) * 0.95;
        ctx.fillStyle = player.offRoad && !player.drifting
          ? '#d9a066'
          : player.driftCharge > 1.15 ? '#ff5ce1' : player.driftCharge > 0.55 ? '#19c2b8' : '#ffd23f';
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + t * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawKart(ctx, x, y, w, DRIVERS[0], {
      yaw: meta.steer * 0.8 + (player.drifting ? player.driftDir * 0.9 : 0),
      bounce,
      flame: boosting ? 0.75 + Math.sin(meta.now * 26) * 0.25 : 0,
      shield: player.shieldTime > 0,
      star: player.starTime > 0,
      spin: player.spinTime > 0 ? (1.15 - player.spinTime) * Math.PI * 2.4 : 0,
      scarfPhase: meta.now,
    });

    // Speed streaks and a warm vignette while boosting.
    if (boosting) {
      ctx.strokeStyle = 'rgba(255,243,214,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2 + meta.now * 0.7;
        const r0 = 330 + ((i * 53) % 120);
        const cx = VIEW.width / 2;
        const cy = VIEW.height * 0.52;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0 * 0.62);
        ctx.lineTo(cx + Math.cos(angle) * (r0 + 74), cy + Math.sin(angle) * (r0 + 74) * 0.62);
        ctx.stroke();
      }
    }
  }

  function drawMinimap(state, x, y, w, h) {
    panel(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPICE MARKET CIRCUIT', x + 12, y + 16);
    const px = (p) => x + 14 + p[0] * (w - 28);
    const py = (p) => y + 30 + p[1] * (h - 44);
    ctx.strokeStyle = 'rgba(255,243,214,0.92)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    MAP_SAMPLES.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,74,99,0.95)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Start tick.
    const start = MAP_SAMPLES[0];
    ctx.fillStyle = PALETTE.saffron;
    ctx.fillRect(px(start) - 2, py(start) - 8, 4, 16);
    for (const racer of state.racers) {
      const f = lapFraction(state.track, racer.progress);
      const p = MAP_SAMPLES[Math.floor(f * MAP_SAMPLES.length) % MAP_SAMPLES.length];
      ctx.fillStyle = DRIVERS[racer.driverIndex].body;
      ctx.beginPath();
      ctx.arc(px(p), py(p), racer.isPlayer ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (racer.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  }

  function drawHud(state, race, meta) {
    const player = state.player;
    ctx.textBaseline = 'middle';

    // Lap and times, top left.
    panel(ctx, 16, 14, 216, 96, 16);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.saffron;
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(`LAP ${player.lap}/${LAPS}`, 32, 48);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(`⏱ ${formatTime(state.time)}`, 32, 84);
    ctx.fillText(`Best ${formatTime(player.bestLap)}`, 128, 84);

    // Live standings under the lap panel.
    const order = race.standings();
    panel(ctx, 16, 120, 172, 8 * 24 + 14, 14);
    order.forEach((racer, i) => {
      const y = 140 + i * 24;
      if (racer.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,63,0.28)';
        ctx.beginPath();
        ctx.roundRect(22, y - 11, 160, 22, 8);
        ctx.fill();
      }
      ctx.fillStyle = DRIVERS[racer.driverIndex].body;
      ctx.beginPath();
      ctx.roundRect(30, y - 7, 20, 14, 4);
      ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.font = racer.isPlayer ? '900 16px system-ui, sans-serif' : '700 15px system-ui, sans-serif';
      ctx.fillText(`${i + 1}. ${racer.isPlayer ? 'YOU' : DRIVERS[racer.driverIndex].name}`, 58, y);
    });

    // Position, top right.
    panel(ctx, VIEW.width - 232, 14, 216, 96, 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.position === 1 ? PALETTE.saffron : PALETTE.cream;
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText(ordinal(state.position), VIEW.width - 92, 52);
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.8)';
    ctx.fillText('/ 8', VIEW.width - 34, 58);
    ctx.font = '700 16px system-ui, sans-serif';
    const leader = order[0];
    ctx.fillText(
      state.position === 1 ? 'You lead the pack!' : `Leader: ${DRIVERS[leader.driverIndex].name}`,
      VIEW.width - 32, 90,
    );

    // Item slot, top centre.
    const slotX = VIEW.width / 2 - 58;
    panel(ctx, slotX, 14, 116, 116, 18);
    ctx.textAlign = 'center';
    if (player.rollTime > 0 && player.rollDisplay) {
      ctx.font = '52px system-ui, sans-serif';
      ctx.fillText(ITEMS[player.rollDisplay].icon, VIEW.width / 2, 62);
      ctx.fillStyle = PALETTE.saffron;
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.fillText('ROLLING…', VIEW.width / 2, 108);
    } else if (player.item) {
      const item = ITEMS[player.item];
      ctx.font = player.item === 'triple' ? '34px system-ui, sans-serif' : '54px system-ui, sans-serif';
      ctx.fillText(item.icon, VIEW.width / 2, 58);
      ctx.fillStyle = PALETTE.saffron;
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillText(item.label, VIEW.width / 2, 98);
      ctx.fillStyle = 'rgba(255,243,214,0.85)';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(player.item === 'triple' ? `E to use ×${player.itemCharges}` : 'Press E to use', VIEW.width / 2, 118);
    } else {
      ctx.fillStyle = 'rgba(255,243,214,0.4)';
      ctx.font = '900 52px system-ui, sans-serif';
      ctx.fillText('?', VIEW.width / 2, 60);
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('Grab a spice crate', VIEW.width / 2, 106);
    }

    // Speedometer, bottom right above the pedals.
    panel(ctx, VIEW.width - 232, 428, 216, 104, 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = player.boostTime > 0 ? PALETTE.saffron : PALETTE.cream;
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(String(Math.max(0, Math.round(player.speed / 100))), VIEW.width - 92, 472);
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.fillText('km/h', VIEW.width - 32, 482);
    // Speed bar, saffron into chili as boost kicks in.
    const frac = clamp(player.speed / (KART.maxSpeed * 1.32), 0, 1);
    ctx.fillStyle = 'rgba(255,243,214,0.22)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 212, 502, 176, 13, 7);
    ctx.fill();
    ctx.fillStyle = player.boostTime > 0 ? PALETTE.chili : PALETTE.teal;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 212, 502, 176 * frac, 13, 7);
    ctx.fill();
    if (player.drifting) {
      ctx.textAlign = 'center';
      ctx.fillStyle = player.driftCharge > 1.15 ? '#ff5ce1' : player.driftCharge > 0.55 ? PALETTE.teal : PALETTE.saffron;
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillText(player.driftCharge > 0.55 ? 'RELEASE FOR BOOST!' : 'DRIFTING…', VIEW.width - 124, 552);
    }

    drawMinimap(state, 16, 428, 216, 168);

    // Centre banner messages: final lap, items, spin-outs.
    if (state.message) {
      const age = state.time - (state.messageAt ?? 0);
      const scale = age < 0.18 ? 1.35 - age * 1.95 : 1;
      ctx.save();
      ctx.translate(VIEW.width / 2, 196);
      ctx.scale(scale, scale);
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(38,10,54,0.92)';
      ctx.lineWidth = 10;
      ctx.strokeText(state.message, 0, 0);
      ctx.fillStyle = PALETTE.saffron;
      ctx.fillText(state.message, 0, 0);
      ctx.restore();
    }

    if (state.wrongWay) {
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.chili;
      ctx.fillText('⚠ WRONG WAY!', VIEW.width / 2, 268);
    }

    // Countdown lights and the big number.
    if (state.phase === 'countdown') {
      const shown = clamp(Math.ceil(state.countdown - 0.6), 0, 3);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = shown === 0 ? '#2fbf71' : i < 4 - shown ? PALETTE.chili : 'rgba(38,16,54,0.7)';
        ctx.beginPath();
        ctx.arc(VIEW.width / 2 - 70 + i * 70, 252, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,243,214,0.8)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (shown > 0) {
        ctx.font = '900 150px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(38,10,54,0.92)';
        ctx.lineWidth = 18;
        ctx.strokeText(String(shown), VIEW.width / 2, 420);
        ctx.fillStyle = PALETTE.cream;
        ctx.fillText(String(shown), VIEW.width / 2, 420);
      }
    }

    if (meta.muted) {
      ctx.fillStyle = 'rgba(255,243,214,0.75)';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('🔇 muted (M)', VIEW.width - 20, 124);
    }
  }

  function drawPedals(meta) {
    if (!meta.showPedals) return;
    for (const pedal of PEDALS) {
      const active = meta.pedalDown(pedal.id);
      ctx.fillStyle = active ? 'rgba(255,210,63,0.75)' : 'rgba(38,16,54,0.45)';
      ctx.strokeStyle = 'rgba(255,243,214,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pedal.x, pedal.y, pedal.w, pedal.h, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#33135e' : PALETTE.cream;
      ctx.font = pedal.label.length > 1 ? '900 19px system-ui, sans-serif' : '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pedal.label, pedal.x + pedal.w / 2, pedal.y + pedal.h / 2);
    }
  }

  function drawConfetti(now) {
    const colors = ['#ffd23f', '#e63b2e', '#19c2b8', '#ff7bac', '#7b2ff7', '#fff3d6'];
    for (let i = 0; i < 130; i++) {
      const speed = 60 + (i % 7) * 22;
      const x = ((i * 167.3 + Math.sin(now * 2 + i) * 26) % VIEW.width + VIEW.width) % VIEW.width;
      const y = ((i * 89.7 + now * speed) % (VIEW.height + 40)) - 20;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(now * (2 + (i % 5)) + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }

  /**
   * Paint one frame. `ui` is 'title' | 'race' | 'paused' | 'results';
   * meta carries difficulty, mute, pedal and timing details for overlays.
   */
  function draw(race, ui, meta, dt) {
    const state = race.state;
    drawSky(state, dt);
    drawRoadAndSprites(state, meta);
    drawPlayerKart(state, meta);
    if (ui === 'title') {
      drawTitle(ctx, meta);
    } else if (ui === 'results') {
      drawConfetti(meta.now);
      drawResults(ctx, race, meta);
    } else {
      drawHud(state, race, meta);
      drawPedals(meta);
      if (ui === 'paused') drawPause(ctx);
    }
  }

  return { draw };
}
