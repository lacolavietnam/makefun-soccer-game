// Lantern League — Harbor Cup Final. Match state machine, human controls,
// passing/shooting/tackling actions, clock, celebrations and debug hooks.
import { DIFFICULTIES, MATCH_SECONDS, PITCH, TEAMS, clamp } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createCommentary } from './commentary.js';
import { createSquads, nearestPlayer, resetForKickoff, separatePlayers } from './players.js';
import { createBall, giveBallTo, resolveBallContacts, stepBall } from './physics.js';
import { integratePlayer, updateAI } from './ai.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const commentary = createCommentary();

const state = {
  mode: 'menu', // menu | playing | goal | paused | finished
  players: createSquads(),
  ball: createBall(),
  score: [0, 0],
  matchSeconds: 0,
  elapsed: 0,
  selectedId: 5,
  stamina: 1,
  power: 0,
  charging: false,
  difficultyKey: 'pro',
  difficultyLabel: DIFFICULTIES.pro.label,
  muted: false,
  lastScorer: 0,
  goalTimer: 0,
  halfAnnounced: false,
  confetti: [],
  stats: { shots: [0, 0], saves: [0, 0], tackles: 0 },
  commentary,
};
resetForKickoff(state, 0);

const difficulty = () => DIFFICULTIES[state.difficultyKey];
const selected = () => state.players[state.selectedId];

function spawnConfetti(count = 160) {
  const colors = ['#ffd23f', '#0fb5a8', '#ff6b57', '#ffffff', '#8ef2e4', '#ffb3d9'];
  for (let i = 0; i < count; i++) {
    state.confetti.push({
      x: 120 + Math.random() * 1040, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 90 + Math.random() * 170,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      size: 7 + Math.random() * 8, color: colors[i % colors.length],
    });
  }
}

function startMatch() {
  state.score = [0, 0];
  state.matchSeconds = 0;
  state.halfAnnounced = false;
  state.stamina = 1; state.power = 0; state.charging = false;
  state.confetti = [];
  state.stats = { shots: [0, 0], saves: [0, 0], tackles: 0 };
  resetForKickoff(state, 0);
  state.mode = 'playing';
  commentary.say('kickoff');
  audio.unlock(); audio.whistle();
}

function passBall(from, targetPoint = null, longBall = false) {
  const mates = state.players.filter((p) => p.team === from.team && p !== from && p.role !== 'GK');
  let receiver;
  if (targetPoint) {
    receiver = mates.reduce((best, p) => {
      const score = Math.hypot(p.x - targetPoint.x, p.y - targetPoint.y);
      return !best || score < best.score ? { p, score } : best;
    }, null).p;
  } else {
    const dir = TEAMS[from.team].attackDir;
    receiver = mates.reduce((best, p) => {
      const forward = (p.x - from.x) * dir;
      const open = Math.min(...state.players.filter((q) => q.team !== from.team)
        .map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
      const score = forward * 1.4 + open * 0.8 - Math.hypot(p.x - from.x, p.y - from.y) * 0.25;
      return !best || score > best.score ? { p, score } : best;
    }, null).p;
  }
  const lead = 0.32;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dx = tx - state.ball.x; const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 1.55, 340, longBall ? 720 : 600);
  state.ball.owner = null;
  state.ball.intended = receiver;
  state.ball.lastTouch = from.team;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.captureCooldown = 0.18;
  from.facing = Math.atan2(dy, dx);
  if (receiver.team === 0) state.selectedId = receiver.id;
  audio.pass();
  if (Math.random() < 0.4) commentary.say('pass');
}

function shootBall(from, power, aimY = null) {
  const goalX = from.team === 0 ? PITCH.right + 16 : PITCH.left - 16;
  const spread = (Math.random() - 0.5) * (26 + power * 95);
  const targetY = aimY !== null
    ? clamp(aimY, PITCH.goalTop - 46, PITCH.goalBottom + 46)
    : PITCH.centerY + (from.y < PITCH.centerY ? 42 : -42) + spread;
  const dx = goalX - state.ball.x; const dy = targetY - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 540 + power * 560;
  state.ball.owner = null;
  state.ball.intended = null;
  state.ball.lastTouch = from.team;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.captureCooldown = 0.22;
  from.facing = Math.atan2(dy, dx);
  state.stats.shots[from.team] += 1;
  audio.kick(power);
  commentary.say('shot');
}

function attemptTackle(player) {
  const owner = state.ball.owner;
  if (!owner || owner.team === player.team) return;
  const d = Math.hypot(owner.x - player.x, owner.y - player.y);
  player.vx += Math.cos(Math.atan2(owner.y - player.y, owner.x - player.x)) * 190;
  player.vy += Math.sin(Math.atan2(owner.y - player.y, owner.x - player.x)) * 190;
  audio.tackle();
  if (d < 52) {
    if (d < 34 || Math.random() < 0.72) {
      giveBallTo(state, player);
      state.stats.tackles += 1;
      commentary.say('tackle');
    } else {
      state.ball.owner = null;
      state.ball.vx = (Math.random() - 0.5) * 320;
      state.ball.vy = (Math.random() - 0.5) * 320;
      state.ball.captureCooldown = 0.3;
      commentary.say('tackle');
    }
  }
}

function switchPlayer() {
  const candidates = state.players
    .filter((p) => p.team === 0 && p.role !== 'GK' && p.id !== state.selectedId)
    .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y)
      - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
  if (candidates[0]) state.selectedId = candidates[0].id;
}

function scoreGoal(team) {
  state.score[team] += 1;
  state.lastScorer = team;
  state.mode = 'goal';
  state.goalTimer = 3.4;
  state.charging = false; state.power = 0;
  for (const p of state.players) if (p.team === team) p.celebrate = 3;
  spawnConfetti(team === 0 ? 220 : 90);
  commentary.say(team === 0 ? 'goalHome' : 'goalAway');
  audio.goal(); audio.whistle();
}

const ballEvents = {
  post() { audio.post(); commentary.say('post'); },
  throwin() { commentary.say('throwin'); },
  corner() { commentary.say('corner'); },
  goalkick() { commentary.say('goalkick'); },
  save(keeperTeam) {
    state.stats.saves[keeperTeam] += 1;
    audio.save(); commentary.say('save');
  },
  intercept(team) {
    if (team === 0) commentary.set('Intercepted! The Teals spring forward.');
    else commentary.set('Cut out by the Rovers — danger on the break.');
  },
};

const aiActions = {
  aiPass: (p, longBall) => passBall(p, null, longBall),
  aiShoot: (p) => shootBall(p, 0.45 + Math.random() * 0.45),
  aiTackle: (p) => {
    const owner = state.ball.owner;
    if (!owner) return;
    state.ball.owner = null;
    state.ball.vx = -140 - Math.random() * 160;
    state.ball.vy = (Math.random() - 0.5) * 300;
    state.ball.lastTouch = 1;
    state.ball.captureCooldown = 0.35;
    audio.tackle();
    commentary.set('Robbed in midfield! The Rovers pounce.');
  },
};

function handleAction(action, point) {
  audio.unlock();
  if (action === 'mute') { state.muted = audio.toggleMute(); return; }
  if (action.startsWith('difficulty')) {
    const key = ['amateur', 'pro', 'legend'][Number(action.slice(-1)) - 1];
    state.difficultyKey = key;
    state.difficultyLabel = DIFFICULTIES[key].label;
    audio.ui();
    return;
  }
  if (state.mode === 'menu' || state.mode === 'finished') {
    if (action === 'confirm' || action === 'click' || action === 'restart') startMatch();
    return;
  }
  if (action === 'pause') {
    state.mode = state.mode === 'paused' ? 'playing' : 'paused';
    audio.ui();
    return;
  }
  if (action === 'restart') { startMatch(); return; }
  if (state.mode === 'goal' && (action === 'confirm' || action === 'click')) {
    state.goalTimer = Math.min(state.goalTimer, 0.05); // skip celebration
    return;
  }
  if (state.mode !== 'playing') return;

  const me = selected();
  const iOwnBall = state.ball.owner && state.ball.owner.team === 0;
  if (action === 'pass') {
    if (iOwnBall) passBall(state.ball.owner);
    else attemptTackle(me);
  } else if (action === 'click') {
    if (iOwnBall) passBall(state.ball.owner, point);
    else {
      me.vx += (point.x - me.x) * 1.6;
      me.vy += (point.y - me.y) * 1.6;
    }
  } else if (action === 'shootStart') {
    if (iOwnBall) { state.charging = true; state.power = 0.08; }
    else attemptTackle(me);
  } else if (action === 'shootRelease') {
    if (state.charging && iOwnBall) {
      const axis = input.axis();
      // Aim with the movement keys; with no input, pick the far corner.
      const aimY = axis.active && axis.y !== 0
        ? PITCH.centerY + axis.y * 58
        : PITCH.centerY + (state.ball.owner.y < PITCH.centerY ? 46 : -46);
      shootBall(state.ball.owner, state.power, aimY);
    }
    state.charging = false; state.power = 0;
  } else if (action === 'switch') {
    switchPlayer();
  }
}

const input = createInput(canvas, handleAction);

function updateHuman(dt) {
  const me = selected();
  const axis = input.axis();
  const wantSprint = input.sprinting() && axis.active && state.stamina > 0.02;
  if (wantSprint) state.stamina = clamp(state.stamina - dt * 0.32, 0, 1);
  else state.stamina = clamp(state.stamina + dt * 0.16, 0, 1);
  const hasBall = state.ball.owner === me;
  const speed = (wantSprint ? 308 : 218) * (hasBall ? 0.94 : 1);
  if (axis.active) {
    me.vx += (axis.x * speed - me.vx) * Math.min(1, dt * 10);
    me.vy += (axis.y * speed - me.vy) * Math.min(1, dt * 10);
    me.facing = Math.atan2(axis.y, axis.x);
  } else {
    me.vx *= Math.pow(0.0015, dt);
    me.vy *= Math.pow(0.0015, dt);
  }
  me.speedNow = Math.hypot(me.vx, me.vy);
  if (state.charging) state.power = clamp(state.power + dt * 1.15, 0, 1);
  // Auto-select a Teal only at the moment he wins the ball, so the manual
  // switch key (L/Tab) still works while the team is in possession.
  const ownerId = state.ball.owner ? state.ball.owner.id : null;
  if (ownerId !== state.lastOwnerId && state.ball.owner
    && state.ball.owner.team === 0 && state.ball.owner.role !== 'GK') {
    state.selectedId = state.ball.owner.id;
  }
  state.lastOwnerId = ownerId;
}

function update(dt) {
  state.elapsed += dt;
  commentary.update(dt);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    c.vy += 26 * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < 820);

  if (state.mode === 'goal') {
    state.goalTimer -= dt;
    for (const p of state.players) { p.speedNow *= 0.9; integratePlayer(p, dt); }
    if (state.goalTimer <= 0) {
      if (state.matchSeconds >= MATCH_SECONDS) finishMatch();
      else {
        resetForKickoff(state, 1 - state.lastScorer);
        state.mode = 'playing';
        commentary.set('Back to the centre circle — the final rolls on.');
        audio.whistle();
      }
    }
    return;
  }
  if (state.mode !== 'playing') return;

  state.matchSeconds += dt;
  if (!state.halfAnnounced && state.matchSeconds >= MATCH_SECONDS / 2) {
    state.halfAnnounced = true;
    commentary.say('half');
    audio.whistle();
  }
  if (state.matchSeconds >= MATCH_SECONDS) { finishMatch(); return; }

  updateHuman(dt);
  updateAI(state, dt, difficulty(), aiActions);
  for (const p of state.players) integratePlayer(p, dt);
  separatePlayers(state.players, state.ball.owner);

  const event = stepBall(state, dt, ballEvents);
  if (event === 'goal-home') scoreGoal(0);
  else if (event === 'goal-away') scoreGoal(1);
  else resolveBallContacts(state, difficulty(), ballEvents);

  // Late-match drama call when a team breaks into the final third.
  if (state.ball.owner && Math.random() < dt * 0.12) {
    const dir = TEAMS[state.ball.owner.team].attackDir;
    const progress = dir > 0 ? state.ball.x : PITCH.right - (state.ball.x - PITCH.left);
    if (progress > 900) commentary.say('danger');
  }
}

function finishMatch() {
  state.mode = 'finished';
  state.charging = false; state.power = 0;
  commentary.say('fulltime');
  audio.whistle(true);
  if (state.score[0] > state.score[1]) spawnConfetti(260);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Internal staging hooks used by automated play-tests and screenshots.
// Normal play never needs them; every state they create is reachable in play.
function place(id, x, y, facing = 0) {
  const p = state.players[id];
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.facing = facing; p.speedNow = 0;
  return p;
}
window.__game = {
  state,
  start: startMatch,
  setClock(seconds) { state.matchSeconds = seconds; },
  stageAttack() {
    startMatch();
    state.score = [2, 1]; state.matchSeconds = 134; state.halfAnnounced = true;
    place(0, 150, 420); place(1, 430, 300); place(2, 430, 545);
    place(3, 650, 320); place(4, 700, 520); place(5, 925, 438, -0.12);
    place(6, 1132, 428, Math.PI); place(7, 1015, 330, Math.PI);
    place(8, 1035, 545, Math.PI); place(9, 820, 300, Math.PI);
    place(10, 845, 560, Math.PI); place(11, 560, 420, Math.PI);
    state.ball.owner = state.players[5];
    state.ball.x = 949; state.ball.y = 435; state.ball.lastTouch = 0;
    state.selectedId = 5; state.charging = true; state.power = 0.72;
    commentary.set('The Teals pour forward — the Harbor Cup is within reach!');
  },
  stageGoal() {
    this.stageAttack();
    state.charging = false; state.power = 0;
    state.ball.owner = null; state.ball.x = 1168; state.ball.y = 452;
    state.ball.vx = 0; state.ball.vy = 0;
    scoreGoal(0);
  },
  stageSave() {
    startMatch();
    state.score = [1, 1]; state.matchSeconds = 88; state.halfAnnounced = true;
    place(0, 150, 420); place(1, 470, 290); place(2, 470, 555);
    place(3, 760, 330); place(4, 800, 520); place(5, 1010, 470, -0.3);
    place(6, 1128, 448, Math.PI); place(7, 985, 345, Math.PI);
    place(8, 1000, 560, Math.PI); place(9, 660, 420, Math.PI);
    place(10, 590, 300, Math.PI); place(11, 520, 500, Math.PI);
    state.ball.owner = null; state.ball.x = 1092; state.ball.y = 452;
    state.ball.vx = -260; state.ball.vy = -190; state.ball.lastTouch = 1;
    state.ball.captureCooldown = 0.4;
    state.players[6].celebrate = 1.2;
    state.selectedId = 5;
    commentary.say('save');
  },
  stageFinish() {
    startMatch();
    state.score = [3, 2]; state.matchSeconds = MATCH_SECONDS;
    state.stats = { shots: [9, 7], saves: [3, 4], tackles: 6 };
    finishMatch();
  },
};
