// Canvas rendering: harbor stadium at dusk deepening into night as the
// clock runs, waving flags, a Mexican-wave crowd with phone lights, sea
// mist, sweeping celebration spotlights, striped pitch, animated players,
// goals with nets, HUD scoreboard/clock, power + stamina bars, an animated
// GOAL banner, slow-motion replay framing, the mode-select menu, the
// how-to-play screen and the Harbor Cup bracket between knockout ties.
import {
  BRACKET_BUTTON, CUP_ROUNDS, DIFFICULTY_BUTTONS, MATCH_SECONDS,
  MENU_BUTTONS, PITCH, TEAMS, VIEW, clamp, matchMinute,
} from './config.js';

// Deterministic crowd so the stands look identical every frame.
const CROWD = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const colors = ['#ffd9a0', '#ffb3a0', '#a0e8ff', '#c8ffd8', '#fff3c8', '#f0b8ff', '#ffe0ec'];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 150; i++) {
      CROWD.push({
        x: 18 + i * 8.4 + rand() * 4, y: 34 + row * 15 + rand() * 5,
        r: 2.6 + rand() * 1.6, c: colors[Math.floor(rand() * colors.length)],
        bob: rand() * Math.PI * 2, phone: rand() < 0.09,
      });
    }
  }
}

// Deterministic stars that fade in as dusk deepens into night.
const STARS = [];
{
  let seed = 987654;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 90; i++) {
    STARS.push({ x: rand() * VIEW.width, y: rand() * 92, r: 0.8 + rand() * 1.5, tw: rand() * Math.PI * 2 });
  }
}

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, t) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}
// 0 at kick-off (sunset) → 1 at full-time (night under the floodlights).
const nightFactor = (state) => clamp(state.matchSeconds / MATCH_SECONDS, 0, 1);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStadium(ctx, state) {
  const night = nightFactor(state);
  const sky = ctx.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, mixColor('#2b1b4d', '#05081f', night));
  sky.addColorStop(0.55, mixColor('#7a2e5e', '#16204e', night));
  sky.addColorStop(1, mixColor('#e8703f', '#4a2c5e', night));
  ctx.fillStyle = '#1c5c38';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 150);
  // Stars and a crescent moon emerge as the final runs into the night.
  if (night > 0.18) {
    for (const star of STARS) {
      const alpha = (night - 0.18) * (0.55 + 0.45 * Math.sin(state.elapsed * 2.4 + star.tw));
      ctx.fillStyle = `rgba(255,250,220,${clamp(alpha, 0, 0.9)})`;
      ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = clamp((night - 0.3) * 1.6, 0, 1);
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.arc(992, 40, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mixColor('#3a2058', '#0a1030', night);
    ctx.beginPath(); ctx.arc(1001, 34, 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Setting sun glow behind the far stand, sinking as night falls.
  const sunY = 128 + night * 42;
  const sun = ctx.createRadialGradient(640, sunY, 10, 640, sunY, 340);
  sun.addColorStop(0, `rgba(255,190,90,${0.85 * (1 - night * 0.88)})`);
  sun.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW.width, 220);
  // Harbor silhouettes: cranes and masts.
  ctx.strokeStyle = 'rgba(24,12,44,0.9)';
  ctx.lineWidth = 5;
  for (const cx of [120, 1120]) {
    ctx.beginPath();
    ctx.moveTo(cx, 128); ctx.lineTo(cx, 34); ctx.lineTo(cx + (cx < 640 ? 120 : -120), 34);
    ctx.moveTo(cx + (cx < 640 ? 96 : -96), 34); ctx.lineTo(cx + (cx < 640 ? 96 : -96), 66);
    ctx.stroke();
  }
  // Far stand + crowd: a Mexican wave rolls along the stand, everyone
  // bounces after a goal, and phone torches twinkle brighter at night.
  ctx.fillStyle = mixColor('#1d1440', '#0d1233', night);
  ctx.fillRect(0, 96, VIEW.width, 52);
  const celebrating = state.mode === 'goal' || state.mode === 'replay';
  for (const fan of CROWD) {
    const wave = Math.pow(Math.max(0, Math.sin(state.elapsed * 2.1 - fan.x * 0.011)), 3)
      * (celebrating ? 6.5 : 3.4);
    const bounce = celebrating
      ? Math.abs(Math.sin(state.elapsed * 9 + fan.bob)) * 4 + wave
      : Math.sin(state.elapsed * 2 + fan.bob) * 0.8 + wave;
    const fy = fan.y + 62 - bounce;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fy, fan.r, 0, Math.PI * 2);
    ctx.fill();
    if (fan.phone) {
      const glow = (0.25 + night * 0.75)
        * (0.65 + 0.35 * Math.sin(state.elapsed * 3.1 + fan.bob * 3));
      ctx.fillStyle = `rgba(255,248,205,${clamp(glow, 0, 1)})`;
      ctx.beginPath(); ctx.arc(fan.x + 3, fy - 6, 1.9, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Supporters' flags in both team colours, rippling over the stand.
  for (let i = 0; i < 12; i++) {
    const fx = 52 + i * 106;
    const top = 84 + (i % 2) * 6;
    ctx.strokeStyle = 'rgba(240,240,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, top + 40); ctx.lineTo(fx, top); ctx.stroke();
    const ripple = Math.sin(state.elapsed * 5.2 + i * 1.35) * 4.5;
    const ripple2 = Math.sin(state.elapsed * 5.2 + i * 1.35 + 1.1) * 6;
    ctx.fillStyle = i % 2 ? TEAMS[1].shirt : TEAMS[0].shirt;
    ctx.beginPath();
    ctx.moveTo(fx, top);
    ctx.quadraticCurveTo(fx + 17, top + 3 + ripple, fx + 34, top + 6 + ripple2);
    ctx.quadraticCurveTo(fx + 17, top + 13 + ripple, fx, top + 17);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(fx + 10, top + 8 + ripple * 0.5, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Advertising hoardings.
  const boards = ['LANTERN LEAGUE', 'HARBOR CUP', `TEALS v ${TEAMS[1].short}`, 'DOCKLIGHT COLA', 'LANTERN LEAGUE'];
  boards.forEach((text, i) => {
    const x = 8 + i * 256;
    ctx.fillStyle = i % 2 ? '#0a4f5c' : '#8c2b4f';
    ctx.fillRect(x, 122, 248, 24);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + 124, 139);
  });
  // Floodlight pylons: glow and light cones strengthen as night falls.
  for (const fx of [46, 1234]) {
    const glow = ctx.createRadialGradient(fx, 52, 4, fx, 52, 150);
    glow.addColorStop(0, `rgba(255,246,200,${0.55 + night * 0.4})`);
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 150, 0, 300, 220);
    ctx.fillStyle = '#140b30';
    ctx.fillRect(fx - 3, 52, 6, 96);
    ctx.fillStyle = '#fff6c8';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      ctx.beginPath(); ctx.arc(fx - 14 + c * 14, 38 + r * 14, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Near apron.
  ctx.fillStyle = '#173d2a';
  ctx.fillRect(0, PITCH.bottom + 14, VIEW.width, VIEW.height - PITCH.bottom);
}

function drawPitch(ctx, state) {
  const night = nightFactor(state);
  const w = PITCH.right - PITCH.left;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    // Floodlit grass: a touch deeper and cooler after dark, never murky.
    ctx.fillStyle = i % 2
      ? mixColor('#2e9e52', '#27884a', night)
      : mixColor('#35b25c', '#2f9e57', night);
    ctx.fillRect(PITCH.left + (w / stripes) * i, PITCH.top, w / stripes + 1, PITCH.bottom - PITCH.top);
  }
  // Mowing sheen + vignette.
  const sheen = ctx.createLinearGradient(0, PITCH.top, 0, PITCH.bottom);
  sheen.addColorStop(0, `rgba(255,220,150,${0.2 - night * 0.1})`);
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,40,20,0.25)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.left, PITCH.top, w, PITCH.bottom - PITCH.top);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, w, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top); ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.centerY - 132, 150, 264);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH.centerY - 66, 62, 132);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, PITCH.centerY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 150, PITCH.centerY, 56,
      side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  const corners = [
    [PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath(); ctx.arc(cx, cy, 16, start, start + Math.PI / 2); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(cx - 2, cy - 20, 4, 20);
  }
}

// Floodlight cones over the grass + a whisper of sea mist hugging the
// touchlines. Both stay faint enough never to hide the ball or players.
function drawAtmosphere(ctx, state) {
  const night = nightFactor(state);
  for (const fx of [46, 1234]) {
    const cone = ctx.createLinearGradient(fx, 52, 640, 500);
    cone.addColorStop(0, `rgba(255,246,200,${0.04 + night * 0.07})`);
    cone.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx, 48);
    ctx.lineTo(fx < 640 ? 590 : 690, PITCH.bottom);
    ctx.lineTo(fx < 640 ? 70 : 1210, PITCH.bottom);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(225,240,255,0.034)';
  for (let i = 0; i < 6; i++) {
    const drift = Math.sin(state.elapsed * 0.16 + i * 1.7) * 46;
    const mx = 150 + i * 205 + drift;
    const my = i % 2 ? PITCH.bottom - 12 : PITCH.top + 16;
    ctx.beginPath();
    ctx.ellipse(mx, my, 195, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Celebration spotlights sweeping from both pylons + the flash at the
// goal mouth in the first instants after the ball crosses the line.
function drawSpotlights(ctx, state) {
  const active = state.mode === 'goal'
    || (state.mode === 'finished' && state.score[0] > state.score[1])
    || (state.mode === 'bracket' && state.cup
      && (state.cup.phase === 'won' || state.cup.phase === 'champions'));
  if (active) {
    for (const fx of [46, 1234]) {
      const sweep = Math.sin(state.elapsed * 1.9 + (fx < 640 ? 0 : 2.4));
      const tx = 640 + sweep * 430;
      const beam = ctx.createLinearGradient(fx, 48, tx, 660);
      beam.addColorStop(0, 'rgba(255,240,180,0.20)');
      beam.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fx, 44);
      ctx.lineTo(tx - 74, 672);
      ctx.lineTo(tx + 74, 672);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,180,0.10)';
      ctx.beginPath(); ctx.ellipse(tx, 672, 84, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.goalFlash > 0.02) {
    const gx = state.lastScorer === 0 ? PITCH.right : PITCH.left;
    const flash = ctx.createRadialGradient(gx, PITCH.centerY, 8, gx, PITCH.centerY, 260);
    flash.addColorStop(0, `rgba(255,244,190,${state.goalFlash * 0.55})`);
    flash.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = flash;
    ctx.fillRect(gx - 260, PITCH.centerY - 260, 520, 520);
  }
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.left : PITCH.right;
  const dir = side === 0 ? -1 : 1;
  const x0 = Math.min(gx, gx + dir * PITCH.goalDepth);
  ctx.fillStyle = 'rgba(240,248,255,0.30)';
  ctx.fillRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + (PITCH.goalDepth / 4) * i, PITCH.goalTop);
    ctx.lineTo(x0 + (PITCH.goalDepth / 4) * i, PITCH.goalBottom);
    ctx.stroke();
  }
  for (let i = 1; i < 7; i++) {
    const y = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) / 7) * i;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + PITCH.goalDepth, y); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, PITCH.goalTop); ctx.lineTo(gx, PITCH.goalBottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const y of [PITCH.goalTop, PITCH.goalBottom]) {
    ctx.beginPath(); ctx.arc(gx, y, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  const isKeeper = p.role === 'GK';
  const shirt = isKeeper ? (p.team === 0 ? '#ffd23f' : '#8b5cf6') : team.shirt;
  const shirtDark = isKeeper ? (p.team === 0 ? '#d9a400' : '#6d3fd4') : team.shirtDark;
  const jump = p.celebrate > 0 || state.mode === 'goal' && p.team === state.lastScorer
    ? Math.abs(Math.sin(state.elapsed * 10 + p.id)) * 9 : 0;
  const y = p.y - jump;
  // Shadow.
  ctx.fillStyle = 'rgba(0,30,15,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 17, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Selected ring + direction arrow.
  if (p.id === state.selectedId && state.mode === 'playing') {
    ctx.strokeStyle = '#ffe93f';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
    const ax = p.x + Math.cos(p.facing) * 34;
    const ay = y + Math.sin(p.facing) * 34;
    ctx.fillStyle = '#ffe93f';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(p.facing) * 8, ay + Math.sin(p.facing) * 8);
    ctx.lineTo(ax + Math.cos(p.facing + 2.5) * 8, ay + Math.sin(p.facing + 2.5) * 8);
    ctx.lineTo(ax + Math.cos(p.facing - 2.5) * 8, ay + Math.sin(p.facing - 2.5) * 8);
    ctx.closePath(); ctx.fill();
  }
  const stride = Math.sin(p.runPhase) * clamp(p.speedNow / 200, 0, 1) * 10;
  const fx = Math.cos(p.facing); const fy = Math.sin(p.facing);
  const px = -fy; const py = fx;
  // Legs + boots.
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const s of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(p.x + px * 6 * s, y + 8 + py * 6 * s);
    ctx.lineTo(p.x + fx * stride * s + px * 8 * s, y + 20 + fy * stride * s + py * 8 * s);
    ctx.stroke();
  }
  // Shorts.
  ctx.fillStyle = team.shorts;
  ctx.beginPath(); ctx.ellipse(p.x, y + 7, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Torso with sash stripe.
  const grad = ctx.createLinearGradient(p.x - 14, y - 16, p.x + 14, y + 10);
  grad.addColorStop(0, shirt); grad.addColorStop(1, shirtDark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(p.x, y - 4, 15, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(p.x, y - 4, 15, 15, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.save();
  ctx.translate(p.x, y - 4); ctx.rotate(-0.6);
  ctx.fillRect(-18, -3, 36, 6);
  ctx.restore();
  ctx.restore();
  // Arms swinging opposite the legs.
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 5.5;
  for (const s of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(p.x + px * 13 * s, y - 8 + py * 13 * s);
    ctx.lineTo(p.x + fx * -stride * 0.7 * s + px * 17 * s, y + 4 + fy * -stride * 0.7 * s + py * 17 * s);
    ctx.stroke();
  }
  // Head + hair.
  ctx.fillStyle = ['#f2c79b', '#c98d5f', '#8a5a3b', '#f7d7b5'][p.id % 4];
  ctx.beginPath(); ctx.arc(p.x, y - 22, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ['#20242e', '#4a2f1d', '#111111', '#6b4423'][p.id % 4];
  ctx.beginPath(); ctx.arc(p.x, y - 25, 9, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3;
  ctx.strokeText(String(p.number), p.x, y + 1);
  ctx.fillText(String(p.number), p.x, y + 1);
  // Goalkeeper at full stretch: body thrown sideways, gloves extended.
  if (p.dive > 0) {
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, y - 6);
    ctx.lineTo(p.x + fx * 10, y + p.diveDir * 34);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + fx * 12, y + p.diveDir * 40, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#33404f'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Referee's card held over the offender; sin-bin tag on the touchline.
  if (p.cardTimer > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
    roundRect(ctx, p.x - 8, y - 58, 16, 22, 3); ctx.fill(); ctx.stroke();
  }
  if (p.sinBin > 0) {
    ctx.fillStyle = 'rgba(10,14,38,0.85)';
    roundRect(ctx, p.x - 34, y - 56, 68, 20, 8); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SIN-BIN ${Math.ceil(p.sinBin)}`, p.x, y - 42);
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // A power shot streaks: the trail turns gold, fattens and glows with
  // ball speed, so a rocket reads instantly even in a still screenshot.
  const speed = ball.owner ? 0 : Math.hypot(ball.vx, ball.vy);
  const heat = clamp((speed - 520) / 480, 0, 1);
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const frac = i / Math.max(1, ball.trail.length);
    ctx.fillStyle = heat > 0.05
      ? `rgba(255,${Math.round(214 - heat * 60)},90,${frac * (0.3 + heat * 0.5)})`
      : `rgba(255,255,255,${frac * 0.35})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, (3.5 + frac * 6) * (1 + heat * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  if (heat > 0.25 && speed > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,225,140,${heat * 0.75})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const ux = ball.vx / speed; const uy = ball.vy / speed;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(ball.x - ux * 16 - uy * off, ball.y - uy * 16 + ux * off);
      ctx.lineTo(ball.x - ux * (52 + heat * 46) - uy * off,
        ball.y - uy * (52 + heat * 46) + ux * off);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,30,15,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.x + 3, ball.y + 9, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, 12);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#c9d4e0');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33404f'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#22303f';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.5, ball.y + Math.sin(a) * 6.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 3.2, 0, Math.PI * 2); ctx.fill();
}

function drawHud(ctx, state) {
  // Scoreboard pill.
  const minute = matchMinute(state.matchSeconds);
  const half = state.goldenGoal ? '★ GOLDEN GOAL ★'
    : state.matchSeconds < 90 ? '1ST HALF' : '2ND HALF';
  ctx.fillStyle = 'rgba(10,14,38,0.88)';
  roundRect(ctx, 372, 6, 536, 64, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].short, 468, 52);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].short, 812, 52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`${minute}' · ${half}`, 640, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, 640, 62);
  // Difficulty + sound tags.
  ctx.fillStyle = 'rgba(10,14,38,0.75)';
  roundRect(ctx, 14, 8, 330, 34, 10); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const contextTag = state.cup
    ? `🏆 CUP · ${CUP_ROUNDS[state.cup.round].label} · ${state.difficultyLabel}`
    : `LANTERN LEAGUE · ${state.difficultyLabel}`;
  ctx.fillText(contextTag, 26, 30);
  ctx.fillStyle = 'rgba(10,14,38,0.75)';
  roundRect(ctx, 1106, 8, 160, 34, 10); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(state.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', 1186, 30);

  // Bottom bar: commentary ticker + controls.
  ctx.fillStyle = 'rgba(8,12,34,0.92)';
  ctx.fillRect(0, 738, VIEW.width, 62);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 738, VIEW.width, 3);
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`🎙 ${state.commentary.text()}`, 22, 768);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#aebdf5';
  ctx.fillText('WASD move · Shift sprint · J/Click pass · I through ball · Hold K/Space curl shot · L switch · P pause · any key skips replay', 22, 791);
  // Stamina + shot power meters (bottom right).
  const meter = (x, y, w, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y, w, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) { roundRect(ctx, x, y, w * clamp(frac, 0, 1), 13, 6); ctx.fill(); }
    ctx.fillStyle = '#dfe7ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(label, x - 8, y + 11);
  };
  meter(1052, 750, 206, state.stamina, '#35d07f', 'STAMINA');
  meter(1052, 772, 206, state.power, state.power > 0.8 ? '#ff4747' : '#ffd23f', 'SHOT POWER');
  if (state.charging) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(8,12,34,0.9)'; ctx.lineWidth = 5;
    ctx.strokeText('RELEASE TO SHOOT!', 1155, 728);
    ctx.fillText('RELEASE TO SHOOT!', 1155, 728);
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    if (c.shape === 1) { // round paper dot
      ctx.beginPath(); ctx.arc(0, 0, c.size / 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (c.shape === 2) { // long streamer ribbon
      ctx.fillRect(-c.size, -1.8, c.size * 2, 3.6);
    } else { // classic fluttering rectangle, foreshortened as it tumbles
      const squash = 0.35 + Math.abs(Math.sin(c.flutter || 0)) * 0.65;
      ctx.fillRect(-c.size / 2, (-c.size / 4) * squash, c.size, (c.size / 2) * squash);
    }
    ctx.restore();
  }
}

function drawOverlayPanel(ctx, title, lines, accent = '#ffd23f') {
  ctx.fillStyle = 'rgba(8,10,32,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelHeight = 128 + lines.reduce((sum, l) => sum + (l.big ? 46 : 33), 0);
  const panelY = Math.max(120, (VIEW.height - panelHeight) / 2 - 30);
  ctx.fillStyle = 'rgba(13,18,52,0.94)';
  roundRect(ctx, 290, panelY, 700, panelHeight, 26); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(title, 640, panelY + 80);
  ctx.fillStyle = '#ffffff';
  let y = panelY + 132;
  for (const line of lines) {
    ctx.font = line.big ? 'bold 30px system-ui, sans-serif' : '20px system-ui, sans-serif';
    ctx.fillStyle = line.color || '#e8edff';
    ctx.fillText(line.text, 640, y);
    y += line.big ? 46 : 33;
  }
}

function panelShell(ctx, x, y, w, h, accent = '#ffd23f') {
  ctx.fillStyle = 'rgba(8,10,32,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(13,18,52,0.95)';
  roundRect(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3.5; ctx.stroke();
}

// Mode-select menu: cup run, single match, how to play, plus difficulty
// pills. Buttons are clickable and arrow-key/Enter navigable.
function drawMenu(ctx, state) {
  panelShell(ctx, 260, 78, 760, 636);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('🏮 LANTERN LEAGUE', 640, 152);
  ctx.fillStyle = '#8ef2e4';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP · 6 v 6 · YOU LEAD THE HARBOR TEALS', 640, 190);
  ctx.fillStyle = '#e8edff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Dribble, thread through balls and curl shots home under the lanterns.', 640, 226);
  ctx.fillText('Every goal earns confetti cannons and a slow-mo replay.', 640, 254);
  MENU_BUTTONS.forEach((button, i) => {
    const selected = i === state.menuIndex;
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.22)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(174,189,245,0.55)';
    ctx.lineWidth = selected ? 3.5 : 2; ctx.stroke();
    ctx.fillStyle = selected ? '#ffe93f' : '#ffffff';
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillText(`${selected ? '▶ ' : ''}${button.title}`, 640, button.y + 36);
    ctx.fillStyle = '#aebdf5';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(button.sub, 640, button.y + 60);
  });
  ctx.fillStyle = '#8ef2e4';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('DIFFICULTY — click or press 1 / 2 / 3', 640, 566);
  for (const pill of DIFFICULTY_BUTTONS) {
    const active = pill.key === state.difficultyKey;
    ctx.fillStyle = active ? '#0fb5a8' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 12); ctx.fill();
    ctx.strokeStyle = active ? '#8ef2e4' : 'rgba(174,189,245,0.55)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = active ? '#062a33' : '#e8edff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(pill.label, pill.x + pill.w / 2, pill.y + 30);
  }
  ctx.fillStyle = '#aebdf5';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('↑ ↓ choose · Enter start · C cup run · S single match · H how to play · M sound', 640, 648);
  ctx.fillText('WASD move · Shift sprint · J pass · I through ball · Hold K curl shot · L switch', 640, 676);
}

function drawHelp(ctx, state) {
  panelShell(ctx, 240, 66, 800, 660, '#8ef2e4');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ef2e4';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('❓ HOW TO PLAY', 640, 132);
  const rows = [
    ['WASD / Arrows', 'Move the highlighted Teal'],
    ['Shift', 'Sprint (drains the stamina bar)'],
    ['J or Click', 'Pass — click aims the pass at a team-mate'],
    ['I / U', 'Through ball into space behind the defence'],
    ['Hold K / Space', 'Charge a shot, release to fire — mid-power curls it'],
    ['Aim with W/S', 'Pick the top or bottom corner while charging'],
    ['L / Tab', 'Switch to the Teal nearest the ball'],
    ['J / K defending', 'Tackle — late lunges risk a foul + yellow card'],
    ['Second yellow', 'Sin-bin: that player sits out 25 seconds'],
    ['P / Esc · M · R', 'Pause · mute · restart the match/tie'],
    ['1 / 2 / 3', `Difficulty: Amateur / Pro / Legend (now ${state.difficultyLabel})`],
  ];
  ctx.font = '20px system-ui, sans-serif';
  rows.forEach(([key, text], i) => {
    const y = 182 + i * 34;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(key, 452, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8edff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(text, 476, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('🏆 Cup run: QF → SF → Final, rivals get stronger each round.', 640, 592);
  ctx.fillText('Drawn cup tie? Golden-goal extra time, then penalties.', 640, 622);
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('▶  ENTER / ESC / CLICK — BACK TO MENU', 640, 678);
}

// Harbor Cup bracket between ties: results so far, the next opponent,
// and what is still locked behind it.
function drawBracket(ctx, state) {
  const cup = state.cup;
  const accent = cup.phase === 'out' ? '#ff6b57' : '#ffd23f';
  panelShell(ctx, 110, 62, 1060, 656, accent);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 50px system-ui, sans-serif';
  const title = cup.phase === 'champions' ? '🏆 HARBOR CUP CHAMPIONS!'
    : cup.phase === 'out' ? '💔 KNOCKED OUT'
      : cup.phase === 'won' ? '✅ THROUGH TO THE NEXT ROUND!'
        : '🏆 HARBOR CUP RUN';
  ctx.fillText(title, 640, 132);
  ctx.fillStyle = '#8ef2e4';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`HARBOR TEALS · ${state.difficultyLabel} · WIN THREE KNOCKOUT TIES TO LIFT THE CUP`, 640, 168);

  CUP_ROUNDS.forEach((round, i) => {
    const x = 150 + i * 340; const y = 206; const w = 300; const h = 300;
    const result = cup.results[i];
    const isNext = !result && (cup.phase === 'preview' || cup.phase === 'won')
      && i === cup.round + (cup.phase === 'won' ? 1 : 0);
    const isCurrent = !result && i === cup.round && cup.phase !== 'won';
    ctx.fillStyle = result
      ? (result.won ? 'rgba(53,208,127,0.16)' : 'rgba(255,107,87,0.16)')
      : isNext || isCurrent ? 'rgba(255,210,63,0.18)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = result
      ? (result.won ? '#35d07f' : '#ff6b57')
      : isNext || isCurrent ? '#ffd23f' : 'rgba(174,189,245,0.45)';
    ctx.lineWidth = isNext || isCurrent ? 3.5 : 2; ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(round.label, x + w / 2, y + 42);
    // Opponent shirt swatch.
    ctx.fillStyle = round.opponent.shirt;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + 96, 34, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = round.opponent.shirtDark; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(round.opponent.name, x + w / 2, y + 164);
    ctx.fillStyle = '#aebdf5';
    ctx.font = '15px system-ui, sans-serif';
    const words = round.tagline.split(' ');
    let line = ''; let lineY = y + 192;
    for (const word of words) {
      if ((line + word).length > 34) { ctx.fillText(line.trim(), x + w / 2, lineY); line = ''; lineY += 20; }
      line += `${word} `;
    }
    ctx.fillText(line.trim(), x + w / 2, lineY);
    ctx.font = 'bold 26px system-ui, sans-serif';
    if (result) {
      ctx.fillStyle = result.won ? '#7dff9a' : '#ffb3a0';
      const pens = result.pens ? ` (${result.pens[0]}–${result.pens[1]} pens)` : '';
      ctx.fillText(`${result.won ? '✓ WON' : '✗ LOST'} ${result.score[0]}–${result.score[1]}${pens}`, x + w / 2, y + 272);
    } else if (isNext || isCurrent) {
      ctx.fillStyle = '#ffe93f';
      ctx.fillText('▶ UP NEXT', x + w / 2, y + 272);
    } else {
      ctx.fillStyle = '#8b97c9';
      ctx.fillText('🔒 LOCKED', x + w / 2, y + 272);
    }
    if (i < CUP_ROUNDS.length - 1) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('➜', x + w + 20, y + 158);
    }
  });

  const last = cup.results[cup.round];
  ctx.fillStyle = '#e8edff';
  ctx.font = '19px system-ui, sans-serif';
  if (last && cup.phase !== 'preview') {
    const pens = last.pens ? ` · penalties ${last.pens[0]}–${last.pens[1]}` : '';
    ctx.fillText(`${last.label}: HARBOR TEALS ${last.score[0]} – ${last.score[1]} ${last.opponent}${pens}`
      + ` · Shots ${state.stats.shots[0]}–${state.stats.shots[1]} · Saves ${state.stats.saves[0]}–${state.stats.saves[1]}`, 640, 548);
  } else {
    ctx.fillText('Win and you advance. Lose and the run is over. Draws go to golden goal, then penalties.', 640, 548);
  }
  ctx.fillStyle = '#aebdf5';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Difficulty can be changed on the menu (1 / 2 / 3) · Esc back to menu', 640, 580);

  const label = cup.phase === 'preview' ? `▶  PLAY THE ${CUP_ROUNDS[cup.round].label}`
    : cup.phase === 'won' ? `▶  PLAY THE ${CUP_ROUNDS[cup.round + 1].label}`
      : cup.phase === 'champions' ? '▶  START A NEW CUP RUN'
        : '▶  RESTART THE CUP RUN';
  ctx.fillStyle = 'rgba(53,208,127,0.22)';
  roundRect(ctx, BRACKET_BUTTON.x, BRACKET_BUTTON.y, BRACKET_BUTTON.w, BRACKET_BUTTON.h, 16); ctx.fill();
  ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(label, 640, BRACKET_BUTTON.y + 38);
}

export function render(ctx, state) {
  ctx.fillStyle = '#0d1233';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // World transform: replay zoom toward the goal + a decaying screen
  // shake on goals/saves. HUD, banner and confetti stay screen-fixed.
  const cam = state.camera || { scale: 1, cx: 640, cy: 420 };
  const shakeX = state.shake
    ? state.shake * (Math.sin(state.elapsed * 91) + Math.sin(state.elapsed * 57)) / 2 : 0;
  const shakeY = state.shake
    ? state.shake * (Math.cos(state.elapsed * 83) + Math.sin(state.elapsed * 67)) / 2 : 0;
  ctx.save();
  ctx.translate(640 + shakeX, 420 + shakeY);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.cx, -cam.cy);
  drawStadium(ctx, state);
  drawPitch(ctx, state);
  drawAtmosphere(ctx, state);
  drawSpotlights(ctx, state);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);
  if (state.charging && state.ball.owner) {
    // Dashed aim guide showing the curl: the line bows toward the far
    // corner, most at placed-shot power, straighter when driven hard.
    const from = state.ball;
    const goalX = from.owner.team === 0 ? PITCH.right : PITCH.left;
    const aimY = PITCH.centerY + (from.owner.y < PITCH.centerY ? 46 : -46);
    const placed = clamp(1 - Math.abs(state.power - 0.55) * 1.7, 0.15, 1);
    const bow = Math.sign(aimY - PITCH.centerY) * 46 * placed;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,233,63,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + goalX) / 2, (from.y + aimY) / 2 - bow, goalX, aimY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffe93f';
    ctx.beginPath(); ctx.arc(goalX, aimY, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore(); // end world transform — banner/HUD/confetti are screen-fixed
  if (state.banner) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,10,40,0.88)'; ctx.lineWidth = 10;
    ctx.strokeText(state.banner.text, 640, 300);
    ctx.fillStyle = state.banner.color;
    ctx.fillText(state.banner.text, 640, 300);
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.strokeText(state.banner.sub, 640, 344);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.banner.sub, 640, 344);
    ctx.restore();
  }
  drawConfetti(ctx, state);
  drawHud(ctx, state);

  if (state.mode === 'menu') {
    drawMenu(ctx, state);
  } else if (state.mode === 'help') {
    drawHelp(ctx, state);
  } else if (state.mode === 'bracket' && state.cup) {
    drawBracket(ctx, state);
  } else if (state.mode === 'goal') {
    // Animated banner: pops in with a slight overshoot, gradient fill,
    // gentle pulse while the confetti cannons and spotlights do their work.
    const age = state.goalAge || 0;
    const t = clamp(age * 2.8, 0, 1);
    const pop = 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); // easeOutBack
    const pulse = 1 + Math.sin(state.elapsed * 6) * 0.018;
    ctx.save();
    ctx.translate(640, 318);
    ctx.scale(Math.max(0.01, pop) * pulse, Math.max(0.01, pop) * pulse);
    ctx.textAlign = 'center';
    ctx.font = 'bold 116px system-ui, sans-serif';
    const label = state.lastScorer === 0 ? 'GOAL!' : 'GOAL';
    const grad = ctx.createLinearGradient(0, -92, 0, 14);
    if (state.lastScorer === 0) { grad.addColorStop(0, '#fff6b0'); grad.addColorStop(1, '#ffb020'); }
    else { grad.addColorStop(0, '#ffd2c4'); grad.addColorStop(1, '#ff5a3c'); }
    ctx.strokeStyle = 'rgba(10,10,40,0.88)'; ctx.lineWidth = 15;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = grad;
    ctx.fillText(label, 0, 0);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,10,40,0.85)'; ctx.lineWidth = 8;
    const sub = `${TEAMS[state.lastScorer].name}  ${state.score[0]} – ${state.score[1]}`;
    ctx.strokeText(sub, 640, 378);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 640, 378);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,10,40,0.8)'; ctx.lineWidth = 5;
    ctx.strokeText('ENTER / CLICK — SKIP TO REPLAY', 640, 716);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('ENTER / CLICK — SKIP TO REPLAY', 640, 716);
  } else if (state.mode === 'replay') {
    // Broadcast-style replay tag + progress bar; scoreboard stays readable.
    ctx.fillStyle = 'rgba(10,14,38,0.88)';
    roundRect(ctx, 14, 52, 398, 40, 12); ctx.fill();
    ctx.strokeStyle = '#ff4747'; ctx.lineWidth = 2; ctx.stroke();
    if (Math.sin(state.elapsed * 5) > -0.35) {
      ctx.fillStyle = '#ff4747';
      ctx.beginPath(); ctx.arc(38, 72, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('REPLAY · SLOW-MO — ANY KEY SKIPS', 56, 78);
    if (state.replay) {
      const frac = clamp(state.replay.pos / Math.max(1, state.replay.frames.length - 1), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 732, VIEW.width, 6);
      ctx.fillStyle = '#ff4747';
      ctx.fillRect(0, 732, VIEW.width * frac, 6);
    }
  } else if (state.mode === 'paused') {
    drawOverlayPanel(ctx, 'PAUSED', [
      { text: `${TEAMS[0].name}  ${state.score[0]} – ${state.score[1]}  ${TEAMS[1].name}`, big: true },
      { text: 'P / Esc resume · R restart match · M sound on/off' },
      { text: 'WASD move · Shift sprint · J pass/tackle · Hold K shoot · L switch' },
    ]);
  } else if (state.mode === 'finished') {
    const won = state.score[0] > state.score[1];
    const drew = state.score[0] === state.score[1];
    drawOverlayPanel(ctx, drew ? 'FULL-TIME — DRAW' : won ? '🏆 CUP CHAMPIONS!' : 'FULL-TIME', [
      { text: `${TEAMS[0].name}  ${state.score[0]} – ${state.score[1]}  ${TEAMS[1].name}`, big: true, color: '#ffd23f' },
      { text: drew ? 'Honours even under the harbor lanterns.' : won ? 'The Teals lift the Harbor Cup — dockside delirium!' : `${TEAMS[1].name} take the cup this year.` },
      { text: `Shots ${state.stats.shots[0]}–${state.stats.shots[1]} · Saves ${state.stats.saves[0]}–${state.stats.saves[1]} · Fouls ${state.stats.fouls[0]}–${state.stats.fouls[1]} · Cards ${state.stats.cards[0]}–${state.stats.cards[1]}` },
      { text: '▶  ENTER / CLICK REMATCH · C CUP RUN · ESC MENU', big: true, color: '#7dff9a' },
    ], won ? '#7dff9a' : '#ffd23f');
  }
}
