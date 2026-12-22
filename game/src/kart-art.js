// All artwork is drawn with canvas paths: rear-view karts with distinct
// drivers, palms, lanterns, market stalls, spice sacks, crates, bunting
// arches and the finish gantry. No image files anywhere in the game.

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * One kart seen from behind, origin at the ground contact point.
 * opts: yaw (-1..1 lean), bounce px, flame 0..1, shield, star, spin angle,
 * name (draw a tag), scarfPhase for the flutter.
 */
export function drawKart(ctx, x, y, w, driver, opts = {}) {
  const h = w * 0.82;
  const yaw = opts.yaw ?? 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.transform(1, 0, yaw * 0.12, 1, 0, 0);

  // Ground shadow.
  ellipse(ctx, 0, -h * 0.015, w * 0.52, h * 0.075, 'rgba(30,10,40,0.38)');

  const bounce = opts.bounce ?? 0;
  ctx.translate(0, -bounce);

  // Boost flames from the twin exhausts.
  if (opts.flame > 0) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.17;
      const len = h * (0.11 + opts.flame * 0.20);
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, -h * 0.16 + len);
      grad.addColorStop(0, 'rgba(255,243,214,0.95)');
      grad.addColorStop(0.35, 'rgba(255,170,40,0.9)');
      grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.075, -h * 0.17);
      ctx.lineTo(fx + w * 0.075, -h * 0.17);
      ctx.lineTo(fx, -h * 0.17 + len);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear tires with hubcaps and tread hints.
  for (const side of [-1, 1]) {
    const tx = side * w * 0.40;
    ctx.fillStyle = '#241a2e';
    roundRect(ctx, tx - w * 0.115, -h * 0.34, w * 0.23, h * 0.34, w * 0.07);
    ctx.fill();
    ctx.fillStyle = '#3a2b47';
    roundRect(ctx, tx - w * 0.09, -h * 0.315, w * 0.18, h * 0.29, w * 0.055);
    ctx.fill();
    ellipse(ctx, tx, -h * 0.17, w * 0.052, h * 0.075, '#cfd6e4');
    ellipse(ctx, tx, -h * 0.17, w * 0.026, h * 0.038, driver.body);
  }

  // Body shell with a darker under-tray and a cream racing stripe.
  ctx.fillStyle = driver.dark;
  roundRect(ctx, -w * 0.40, -h * 0.40, w * 0.80, h * 0.30, w * 0.09);
  ctx.fill();
  ctx.fillStyle = driver.body;
  roundRect(ctx, -w * 0.38, -h * 0.47, w * 0.76, h * 0.30, w * 0.10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  roundRect(ctx, -w * 0.07, -h * 0.47, w * 0.14, h * 0.29, w * 0.04);
  ctx.fill();
  // Side pods.
  for (const side of [-1, 1]) {
    ctx.fillStyle = driver.dark;
    roundRect(ctx, side * w * 0.30 - (side < 0 ? w * 0.13 : 0), -h * 0.44, w * 0.13, h * 0.17, w * 0.04);
    ctx.fill();
  }

  // Spoiler on two struts.
  ctx.fillStyle = '#241a2e';
  ctx.fillRect(-w * 0.26, -h * 0.62, w * 0.045, h * 0.17);
  ctx.fillRect(w * 0.215, -h * 0.62, w * 0.045, h * 0.17);
  ctx.fillStyle = driver.dark;
  roundRect(ctx, -w * 0.47, -h * 0.72, w * 0.94, h * 0.10, w * 0.04);
  ctx.fill();
  ctx.fillStyle = driver.body;
  roundRect(ctx, -w * 0.47, -h * 0.72, w * 0.94, h * 0.055, w * 0.03);
  ctx.fill();
  // Spoiler endplates.
  ctx.fillStyle = driver.dark;
  roundRect(ctx, -w * 0.49, -h * 0.78, w * 0.045, h * 0.17, w * 0.02);
  ctx.fill();
  roundRect(ctx, w * 0.445, -h * 0.78, w * 0.045, h * 0.17, w * 0.02);
  ctx.fill();

  // Exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8d94a6';
    roundRect(ctx, side * w * 0.17 - w * 0.045, -h * 0.20, w * 0.09, h * 0.07, w * 0.02);
    ctx.fill();
    ellipse(ctx, side * w * 0.17, -h * 0.145, w * 0.032, h * 0.022, '#241a2e');
  }

  // Seat back, driver torso and arms reaching to the wheel.
  ctx.fillStyle = '#2c1e3a';
  roundRect(ctx, -w * 0.20, -h * 0.66, w * 0.40, h * 0.26, w * 0.08);
  ctx.fill();
  ctx.fillStyle = driver.dark;
  roundRect(ctx, -w * 0.155, -h * 0.72, w * 0.31, h * 0.24, w * 0.09);
  ctx.fill();
  ctx.strokeStyle = driver.dark;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.14, -h * 0.66);
    ctx.quadraticCurveTo(side * w * 0.30, -h * 0.62, side * w * 0.28, -h * 0.50);
    ctx.stroke();
    ellipse(ctx, side * w * 0.28, -h * 0.49, w * 0.048, h * 0.042, '#f2c79b');
  }

  // Fluttering scarf behind the helmet.
  const flutter = Math.sin((opts.scarfPhase ?? 0) * 9) * w * 0.03;
  ctx.fillStyle = driver.scarf;
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.78);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.80 + flutter, -w * 0.40, -h * 0.70 + flutter * 1.6);
  ctx.quadraticCurveTo(-w * 0.24, -h * 0.68 + flutter, -w * 0.04, -h * 0.70);
  ctx.closePath();
  ctx.fill();

  // Helmet with a centre stripe and a dark visor band seen from behind.
  ellipse(ctx, 0, -h * 0.845, w * 0.148, h * 0.148, driver.helmet);
  ctx.fillStyle = driver.body;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.845, w * 0.048, h * 0.148, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(36,26,46,0.85)';
  roundRect(ctx, -w * 0.14, -h * 0.805, w * 0.28, h * 0.05, w * 0.025);
  ctx.fill();
  ellipse(ctx, -w * 0.06, -h * 0.915, w * 0.04, h * 0.032, 'rgba(255,255,255,0.55)');

  // Bubble shield and starfruit sparkle shell.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(120,225,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.fillStyle = 'rgba(120,225,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.58, h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, -w * 0.24, -h * 0.72, w * 0.09, h * 0.05, 'rgba(255,255,255,0.5)');
  }
  if (opts.star) {
    ctx.strokeStyle = 'rgba(255,210,63,0.95)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.setLineDash([w * 0.06, w * 0.045]);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.42, w * 0.60, h * 0.54, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  // Name tag floats above rival karts so the field reads at a glance.
  if (opts.name && w > 46) {
    ctx.save();
    ctx.font = `700 ${Math.max(11, Math.min(17, w * 0.11))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width + 14;
    ctx.fillStyle = 'rgba(38,16,54,0.68)';
    roundRect(ctx, x - tw / 2, y - h - 30, tw, 21, 10);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, x, y - h - 19);
    ctx.restore();
  }
}

/** A floating spice crate: wooden box, saffron glow, big question mark. */
export function drawCrate(ctx, x, y, size, phase) {
  const bob = Math.sin(phase) * size * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.95);
  glow.addColorStop(0, 'rgba(255,210,63,0.55)');
  glow.addColorStop(1, 'rgba(255,210,63,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
  ctx.fill();
  const squash = 0.82 + Math.abs(Math.cos(phase * 0.7)) * 0.18;
  ctx.scale(squash, 1);
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.12);
  ctx.fill();
  ctx.fillStyle = '#a86f36';
  roundRect(ctx, -size / 2, -size / 2, size, size * 0.42, size * 0.12);
  ctx.fill();
  ctx.strokeStyle = '#6e451d';
  ctx.lineWidth = Math.max(2, size * 0.055);
  ctx.strokeRect(-size / 2 + size * 0.07, -size / 2 + size * 0.07, size * 0.86, size * 0.86);
  ctx.beginPath();
  ctx.moveTo(-size / 2, 0);
  ctx.lineTo(size / 2, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 ${size * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

/** A slick peel lying on the road, waiting for an unwary kart. */
export function drawPeel(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, size * 0.16, size * 0.52, size * 0.14, 'rgba(30,10,40,0.35)');
  ctx.fillStyle = '#ffd23f';
  for (const angle of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.16, -size * 0.42, size * 0.34, -size * 0.5);
    ctx.quadraticCurveTo(size * 0.14, -size * 0.18, size * 0.05, size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-size * 0.045, -size * 0.30, size * 0.09, size * 0.30);
  ctx.restore();
}

const AWNING_COLORS = ['#e63b2e', '#0e9594', '#7b2ff7', '#ff8c1a', '#2e86ff', '#ff7bac'];
const SACK_COLORS = ['#e63b2e', '#f4c20d', '#ff8c1a', '#2fbf71', '#b83a68'];

/**
 * Roadside scenery, origin at the ground, `size` roughly its height in px.
 * `hue` (0..1, seeded per sprite) picks awning and sack colours.
 */
export function drawScenery(ctx, kind, x, y, size, flip, hue) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const u = size / 100; // draw in a 100-unit tall box
  ctx.scale(u, u);
  ellipse(ctx, 0, 0, 34, 5, 'rgba(30,10,40,0.30)');

  if (kind === 'palm') {
    ctx.strokeStyle = '#7a4a24';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -46, 16, -78);
    ctx.stroke();
    ctx.strokeStyle = '#1e8a5a';
    ctx.lineWidth = 5;
    for (let i = 0; i < 7; i++) {
      const angle = -Math.PI * (0.08 + i * 0.14);
      const ex = 16 + Math.cos(angle) * 44;
      const ey = -78 + Math.sin(angle) * 30 + 16;
      ctx.beginPath();
      ctx.moveTo(16, -78);
      ctx.quadraticCurveTo(16 + Math.cos(angle) * 28, -78 + Math.sin(angle) * 26 - 8, ex, ey);
      ctx.stroke();
    }
    ellipse(ctx, 11, -74, 5, 5, '#8a5a2b');
    ellipse(ctx, 21, -73, 5, 5, '#8a5a2b');
  } else if (kind === 'lantern') {
    ctx.fillStyle = '#3d2b1e';
    ctx.fillRect(-2.5, -86, 5, 86);
    ctx.fillRect(-2.5, -86, 26, 4);
    const glow = ctx.createRadialGradient(22, -66, 2, 22, -66, 30);
    glow.addColorStop(0, 'rgba(255,190,80,0.85)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(22, -66, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hue > 0.5 ? '#ff8c1a' : '#e63b2e';
    ctx.beginPath();
    ctx.ellipse(22, -66, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,0.55)';
    ctx.lineWidth = 1.6;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.ellipse(22 + dx * 0.4, -66, Math.abs(11 - Math.abs(dx)), 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(20.5, -48, 3, 9);
  } else if (kind === 'stall') {
    const awning = AWNING_COLORS[Math.floor(hue * AWNING_COLORS.length) % AWNING_COLORS.length];
    ctx.fillStyle = '#6e451d';
    ctx.fillRect(-34, -34, 68, 34);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-34, -38, 68, 7);
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, -24 + i * 12, -40, 7.5, 5, SACK_COLORS[(i + Math.floor(hue * 5)) % SACK_COLORS.length]);
    }
    ctx.fillStyle = '#4a2f16';
    ctx.fillRect(-36, -72, 4, 40);
    ctx.fillRect(32, -72, 4, 40);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d6' : awning;
      ctx.beginPath();
      ctx.moveTo(-42 + i * 14, -72);
      ctx.lineTo(-28 + i * 14, -72);
      ctx.lineTo(-24 + i * 14, -54);
      ctx.lineTo(-38 + i * 14, -54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = awning;
    ctx.beginPath();
    ctx.moveTo(-42, -72);
    ctx.lineTo(0, -88);
    ctx.lineTo(42, -72);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'sacks') {
    for (let i = 0; i < 3; i++) {
      const sx = -22 + i * 22;
      ctx.fillStyle = '#c9a15e';
      ctx.beginPath();
      ctx.moveTo(sx - 13, 0);
      ctx.quadraticCurveTo(sx - 14, -26, sx - 5, -30);
      ctx.lineTo(sx + 5, -30);
      ctx.quadraticCurveTo(sx + 14, -26, sx + 13, 0);
      ctx.closePath();
      ctx.fill();
      ellipse(ctx, sx, -30, 10, 4.5, SACK_COLORS[(i + Math.floor(hue * 5)) % SACK_COLORS.length]);
    }
  } else if (kind === 'barrels') {
    for (const [bx, by] of [[-16, 0], [14, 0], [-1, -30]]) {
      ctx.fillStyle = '#8a5a2b';
      roundRect(ctx, bx - 14, by - 32, 28, 32, 6);
      ctx.fill();
      ctx.fillStyle = '#6e451d';
      ctx.fillRect(bx - 14, by - 24, 28, 4);
      ctx.fillRect(bx - 14, by - 10, 28, 4);
      ellipse(ctx, bx, by - 32, 14, 4, '#a86f36');
    }
  } else if (kind === 'crate') {
    for (const [cx, cy, s] of [[-18, 0, 34], [16, 0, 28], [-2, -32, 26]]) {
      ctx.fillStyle = '#a86f36';
      ctx.fillRect(cx - s / 2, cy - s, s, s);
      ctx.strokeStyle = '#6e451d';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - s / 2 + 2, cy - s + 2, s - 4, s - 4);
      ctx.beginPath();
      ctx.moveTo(cx - s / 2, cy - s);
      ctx.lineTo(cx + s / 2, cy);
      ctx.moveTo(cx + s / 2, cy - s);
      ctx.lineTo(cx - s / 2, cy);
      ctx.stroke();
    }
  } else {
    // sign: a painted arrow board pointing along the racing line
    ctx.fillStyle = '#4a2f16';
    ctx.fillRect(-3, -58, 6, 58);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-26, -76);
    ctx.lineTo(14, -76);
    ctx.lineTo(30, -64);
    ctx.lineTo(14, -52);
    ctx.lineTo(-26, -52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8f1d14';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (flip) {
      // The board is mirrored; the word must not be.
      ctx.save();
      ctx.scale(-1, 1);
      ctx.fillText('GO', 4, -64);
      ctx.restore();
    } else {
      ctx.fillText('GO', -4, -64);
    }
  }
  ctx.restore();
}

/**
 * An arch straddling the road between screen points (x1,y1)-(x2,y2) at the
 * road edges, `height` px tall. kind: 'bunting' flags or the 'finish' gantry.
 */
export function drawArch(ctx, kind, x1, y1, x2, y2, height, phase) {
  const topY1 = y1 - height;
  const topY2 = y2 - height;
  ctx.save();
  ctx.strokeStyle = '#3d2b1e';
  ctx.lineWidth = Math.max(2, height * 0.035);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1, topY1);
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2, topY2);
  ctx.stroke();

  if (kind === 'finish') {
    const bannerH = height * 0.30;
    ctx.fillStyle = '#33135e';
    roundRect(ctx, x1, topY1 - bannerH * 0.2, x2 - x1, bannerH, bannerH * 0.18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = Math.max(2, height * 0.02);
    ctx.stroke();
    // Chequered trim along the banner foot.
    const cells = 18;
    const cw = (x2 - x1) / cells;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d6' : '#241a2e';
      ctx.fillRect(x1 + i * cw, topY1 + bannerH * 0.62, cw, bannerH * 0.18);
    }
    ctx.fillStyle = '#ffd23f';
    ctx.font = `900 ${Math.max(10, bannerH * 0.52)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAFFRON SPRINT', (x1 + x2) / 2, topY1 + bannerH * 0.28);
    // Flags on the poles.
    for (const [px, py] of [[x1, topY1], [x2, topY2]]) {
      ctx.fillStyle = '#e63b2e';
      ctx.beginPath();
      ctx.moveTo(px, py - bannerH * 0.2);
      ctx.quadraticCurveTo(px + height * 0.16, py - bannerH * 0.32 + Math.sin(phase * 6) * 3, px + height * 0.30, py - bannerH * 0.12);
      ctx.quadraticCurveTo(px + height * 0.15, py - bannerH * 0.02, px, py + bannerH * 0.06);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Two swags of bunting flags sagging between the poles.
    const flags = 14;
    for (let i = 0; i < flags; i++) {
      const t0 = i / flags;
      const t1 = (i + 1) / flags;
      const sag = (t) => Math.sin(t * Math.PI) * height * 0.16;
      const ax = x1 + (x2 - x1) * t0;
      const ay = topY1 + (topY2 - topY1) * t0 + sag(t0);
      const bx = x1 + (x2 - x1) * t1;
      const by = topY1 + (topY2 - topY1) * t1 + sag(t1);
      ctx.fillStyle = AWNING_COLORS[i % AWNING_COLORS.length];
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo((ax + bx) / 2, (ay + by) / 2 + height * 0.13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(61,43,30,0.8)';
    ctx.lineWidth = Math.max(1.5, height * 0.012);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const px = x1 + (x2 - x1) * t;
      const py = topY1 + (topY2 - topY1) * t + Math.sin(t * Math.PI) * height * 0.16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}
