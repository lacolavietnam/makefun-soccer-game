// Canvas rendering: sunset harbor stadium, striped pitch, animated players,
// goals with nets, HUD scoreboard/clock, power + stamina bars and overlays.
import { PITCH, TEAMS, VIEW, clamp, matchMinute } from './config.js';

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
        bob: rand() * Math.PI * 2,
      });
    }
  }
}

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
  const sky = ctx.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, '#2b1b4d');
  sky.addColorStop(0.55, '#7a2e5e');
  sky.addColorStop(1, '#e8703f');
  ctx.fillStyle = '#1c5c38';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 150);
  // Setting sun glow behind the far stand.
  const sun = ctx.createRadialGradient(640, 128, 10, 640, 128, 340);
  sun.addColorStop(0, 'rgba(255,190,90,0.85)');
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
  // Far stand + crowd.
  ctx.fillStyle = '#1d1440';
  ctx.fillRect(0, 96, VIEW.width, 52);
  for (const fan of CROWD) {
    const bounce = state.mode === 'goal' ? Math.abs(Math.sin(state.elapsed * 9 + fan.bob)) * 4 : Math.sin(state.elapsed * 2 + fan.bob) * 0.8;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y + 62 - bounce, fan.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising hoardings.
  const boards = ['LANTERN LEAGUE', 'HARBOR CUP FINAL', 'TEALS v ROVERS', 'DOCKLIGHT COLA', 'LANTERN LEAGUE'];
  boards.forEach((text, i) => {
    const x = 8 + i * 256;
    ctx.fillStyle = i % 2 ? '#0a4f5c' : '#8c2b4f';
    ctx.fillRect(x, 122, 248, 24);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + 124, 139);
  });
  // Floodlight pylons with glow.
  for (const fx of [46, 1234]) {
    const glow = ctx.createRadialGradient(fx, 52, 4, fx, 52, 150);
    glow.addColorStop(0, 'rgba(255,246,200,0.75)');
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

function drawPitch(ctx) {
  const w = PITCH.right - PITCH.left;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e9e52' : '#35b25c';
    ctx.fillRect(PITCH.left + (w / stripes) * i, PITCH.top, w / stripes + 1, PITCH.bottom - PITCH.top);
  }
  // Mowing sheen + vignette.
  const sheen = ctx.createLinearGradient(0, PITCH.top, 0, PITCH.bottom);
  sheen.addColorStop(0, 'rgba(255,220,150,0.20)');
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
}

function drawBall(ctx, state) {
  const ball = state.ball;
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${(i / ball.trail.length) * 0.35})`;
    ctx.beginPath(); ctx.arc(t.x, t.y, 4 + i * 0.4, 0, Math.PI * 2); ctx.fill();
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
  const half = state.matchSeconds < 90 ? '1ST HALF' : '2ND HALF';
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
  roundRect(ctx, 14, 8, 196, 34, 10); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LANTERN LEAGUE · ${state.difficultyLabel}`, 26, 30);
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
  ctx.fillText('WASD/Arrows move · Shift sprint · J / Click pass · Hold K/Space shoot · L switch · P pause', 22, 791);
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
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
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

export function render(ctx, state) {
  drawStadium(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);
  if (state.charging && state.ball.owner) {
    // Dashed aim guide toward the far corner while the shot charges.
    const from = state.ball;
    const goalX = from.owner.team === 0 ? PITCH.right : PITCH.left;
    const aimY = PITCH.centerY + (from.owner.y < PITCH.centerY ? 46 : -46);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,233,63,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(goalX, aimY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffe93f';
    ctx.beginPath(); ctx.arc(goalX, aimY, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  drawConfetti(ctx, state);
  drawHud(ctx, state);

  if (state.mode === 'menu') {
    drawOverlayPanel(ctx, '🏮 LANTERN LEAGUE', [
      { text: 'HARBOR CUP FINAL · 6 v 6 · 90 MINUTES', big: true, color: '#ffd23f' },
      { text: 'You lead the Harbor Teals (teal) against the Coral Rovers.' },
      { text: 'WASD / Arrows move · Shift sprint · J or Click pass' },
      { text: 'Hold K / Space to charge a shot, release to fire' },
      { text: 'L / Tab switch player · J / K tackle when defending' },
      { text: 'P pause · M sound · R restart' },
      { text: `Difficulty:  [1] AMATEUR   [2] PRO   [3] LEGEND   —  now: ${state.difficultyLabel}`, color: '#8ef2e4' },
      { text: '▶  PRESS ENTER OR CLICK TO KICK OFF', big: true, color: '#7dff9a' },
    ]);
  } else if (state.mode === 'goal') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,10,40,0.85)'; ctx.lineWidth = 14;
    const label = state.lastScorer === 0 ? 'GOAL!' : 'GOAL';
    ctx.strokeText(label, 640, 330);
    ctx.fillStyle = state.lastScorer === 0 ? '#ffe93f' : '#ff8a75';
    ctx.fillText(label, 640, 330);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(10,10,40,0.85)'; ctx.lineWidth = 8;
    const sub = `${TEAMS[state.lastScorer].name}  ${state.score[0]} – ${state.score[1]}`;
    ctx.strokeText(sub, 640, 382);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 640, 382);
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
      { text: drew ? 'Honours even under the harbor lanterns.' : won ? 'The Teals lift the Harbor Cup — dockside delirium!' : 'The Coral Rovers take the cup this year.' },
      { text: `Shots ${state.stats.shots[0]}–${state.stats.shots[1]} · Saves ${state.stats.saves[0]}–${state.stats.saves[1]} · Tackles won ${state.stats.tackles}` },
      { text: '▶  PRESS ENTER / R OR CLICK FOR A REMATCH', big: true, color: '#7dff9a' },
    ], won ? '#7dff9a' : '#ffd23f');
  }
}
