// Title, pause and results screens, drawn over the live 3D road so the grid
// and the victory lap stay visible behind every panel. Button rectangles are
// exported so main.js can hit-test mouse and touch clicks against them.

import { DIFFICULTIES, DRIVERS, PALETTE, VIEW, formatTime, ordinal } from './config.js';

export const DIFFICULTY_BUTTONS = DIFFICULTIES.map((d, i) => ({
  id: d.id,
  index: i,
  x: VIEW.width / 2 - 330 + i * 225,
  y: 548,
  w: 210,
  h: 52,
}));
export const START_BUTTON = { id: 'start', x: VIEW.width / 2 - 170, y: 612, w: 340, h: 58 };
export const AGAIN_BUTTON = { id: 'again', x: VIEW.width / 2 - 260, y: 612, w: 240, h: 54 };
export const TITLE_BUTTON = { id: 'title', x: VIEW.width / 2 + 20, y: 612, w: 240, h: 54 };

export function panel(ctx, x, y, w, h, radius = 18) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function button(ctx, rect, label, active, sublabel = null) {
  ctx.save();
  ctx.fillStyle = active ? PALETTE.saffron : 'rgba(38,16,54,0.78)';
  ctx.strokeStyle = active ? '#fff3d6' : PALETTE.hudPanelEdge;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active ? '#33135e' : PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${sublabel ? 19 : 22}px system-ui, sans-serif`;
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sublabel ? 10 : 0));
  if (sublabel) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(sublabel, rect.x + rect.w / 2, rect.y + rect.h / 2 + 15);
  }
  ctx.restore();
}

function outlinedText(ctx, text, x, y, font, fill, strokeWidth = 8) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(38,10,54,0.9)';
  ctx.lineWidth = strokeWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawTitle(ctx, meta) {
  const cx = VIEW.width / 2;
  // Banner behind the title so it reads over the sunset.
  const grad = ctx.createLinearGradient(0, 18, 0, 196);
  grad.addColorStop(0, 'rgba(51,19,94,0.88)');
  grad.addColorStop(1, 'rgba(51,19,94,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cx - 470, 18, 940, 178, 26);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  outlinedText(ctx, '🏁 SAFFRON SPRINT 🏁', cx, 78, '900 76px system-ui, sans-serif', PALETTE.saffron, 12);
  outlinedText(ctx, 'SPICE MARKET GRAND PRIX', cx, 140, '800 34px system-ui, sans-serif', PALETTE.cream, 7);
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('8 karts · 3 laps · spice crates, drift boosts and one hidden alley', cx, 174);

  DIFFICULTY_BUTTONS.forEach((rect, i) => {
    button(ctx, rect, DIFFICULTIES[i].label, i === meta.difficultyIndex, DIFFICULTIES[i].note);
  });
  const pulse = 0.75 + Math.sin(meta.now * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  button(ctx, START_BUTTON, '▶  START RACE', true);
  ctx.restore();

  panel(ctx, cx - 470, 678, 940, 34, 12);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    '←→ / A D steer · ↑ / W gas · ↓ / S brake · SHIFT drift · E item · P pause · R restart · M mute',
    cx, 695,
  );
  if (meta.bestTime) {
    outlinedText(ctx, `Best race ${formatTime(meta.bestTime)}`, cx, 522, '800 20px system-ui, sans-serif', PALETTE.cream, 5);
  }
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(30,10,48,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 260, 220, 520, 250, 24);
  outlinedText(ctx, '⏸ PAUSED', VIEW.width / 2, 290, '900 56px system-ui, sans-serif', PALETTE.saffron, 9);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P / Esc resume · R restart race', VIEW.width / 2, 352);
  ctx.fillText('Shift + steer to drift, release for boost', VIEW.width / 2, 390);
  ctx.fillText('Thread the spice alley inside the hairpin!', VIEW.width / 2, 428);
}

export function drawResults(ctx, race, meta) {
  const cx = VIEW.width / 2;
  const order = race.standings();
  const playerPlace = order.findIndex((r) => r.isPlayer) + 1;
  const player = race.state.player;
  const winnerTime = order[0].finishTime;

  ctx.fillStyle = 'rgba(30,10,48,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 330, 42, 660, 548, 26);

  const headline = playerPlace === 1 ? '🏆 YOU WIN!' : `🏁 ${ordinal(playerPlace).toUpperCase()} PLACE`;
  outlinedText(ctx, headline, cx, 96, '900 58px system-ui, sans-serif', playerPlace === 1 ? PALETTE.saffron : PALETTE.cream, 10);
  ctx.fillStyle = 'rgba(255,243,214,0.9)';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Race ${formatTime(player.finishTime)} · Best lap ${formatTime(player.bestLap)} · ${DIFFICULTIES[meta.difficultyIndex].label}`,
    cx, 140,
  );

  // Standings table: place, kart colour chip, name, time or gap.
  order.forEach((racer, i) => {
    const y = 176 + i * 47;
    const driver = DRIVERS[racer.driverIndex];
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.22)';
      ctx.beginPath();
      ctx.roundRect(cx - 300, y - 20, 600, 42, 12);
      ctx.fill();
    }
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i === 0 ? PALETTE.saffron : PALETTE.cream;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(ordinal(i + 1), cx - 238, y);
    ctx.fillStyle = driver.body;
    ctx.beginPath();
    ctx.roundRect(cx - 222, y - 13, 44, 26, 8);
    ctx.fill();
    ctx.fillStyle = driver.helmet;
    ctx.beginPath();
    ctx.arc(cx - 200, y - 13, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = racer.isPlayer ? '900 25px system-ui, sans-serif' : '700 23px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(racer.isPlayer ? 'YOU' : driver.name, cx - 162, y);
    ctx.textAlign = 'right';
    ctx.font = '700 22px system-ui, sans-serif';
    let result;
    if (racer.finished && winnerTime !== null && racer.finishTime !== null) {
      result = i === 0 ? formatTime(racer.finishTime) : `+${(racer.finishTime - winnerTime).toFixed(1)}s`;
    } else {
      const behind = Math.max(0, (order[0].progress - racer.progress) / 9000);
      result = `+${behind.toFixed(1)}s`;
    }
    ctx.fillText(result, cx + 282, y);
  });

  button(ctx, AGAIN_BUTTON, '↻ RACE AGAIN', true);
  button(ctx, TITLE_BUTTON, 'TITLE', false);
}
