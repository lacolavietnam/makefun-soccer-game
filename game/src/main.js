// Lantern League — Harbor Cup. Match + cup-run state machines, human
// controls, passing/shooting/tackling actions, clock, goal celebrations
// with confetti cannons, a skippable slow-motion replay of every goal,
// golden-goal extra time and penalties for drawn cup ties, screen shake
// and debug hooks.
import {
  BRACKET_BUTTON, CUP_ROUNDS, DIFFICULTIES, DIFFICULTY_BUTTONS,
  GOLDEN_GOAL_SECONDS, MATCH_SECONDS, MENU_BUTTONS, PITCH, TEAMS, clamp,
} from './config.js';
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

const SINGLE_OPPONENT = { ...TEAMS[1] }; // Coral Rovers, for single matches
const state = {
  mode: 'menu', // menu | help | bracket | playing | goal | replay | paused | finished
  menuIndex: 0, // highlighted menu button (arrow keys / Enter)
  cup: null, // null = single match; else { round, results, phase, lastPens }
  goldenGoal: false, // cup extra time: next goal wins, then penalties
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
  goalAge: 0, // seconds since the goal, drives the banner pop + corner run
  shake: 0, // decaying screen-shake amplitude (goals, saves, posts)
  goalFlash: 0, // floodlight flash at the goal mouth, decays to 0
  replay: null, // { frames, pos, team } while the slow-mo replay runs
  replayBuffer: [], // rolling 30fps snapshots of live play for the replay
  recordAcc: 0,
  camera: { scale: 1, cx: 640, cy: 420 }, // replay zoom toward the goal
  halfAnnounced: false,
  confetti: [],
  freezeTimer: 0, // free-kick pause after a foul (clock held)
  banner: null, // { text, sub, color, timer } centre-screen announcement
  stats: { shots: [0, 0], saves: [0, 0], tackles: 0, fouls: [0, 0], cards: [0, 0] },
  commentary,
};
resetForKickoff(state, 0);

// Chosen difficulty, scaled by the current cup opponent's strength.
const difficulty = () => {
  const base = DIFFICULTIES[state.difficultyKey];
  if (!state.cup) return base;
  const boost = CUP_ROUNDS[state.cup.round].boost;
  return {
    label: base.label,
    aiSpeed: base.aiSpeed + boost.aiSpeed,
    aiReact: clamp(base.aiReact + boost.aiReact, 0.1, 1),
    tackle: clamp(base.tackle + boost.tackle, 0.02, 0.9),
    keeper: base.keeper + boost.keeper,
  };
};
const applyOpponent = (opponent) => Object.assign(TEAMS[1], opponent);
const selected = () => state.players[state.selectedId];

// Two-layer confetti: paper rain drifting down over the pitch plus twin
// cannons in the bottom corners firing streamers up in arcs. Capped so a
// goal + full-time double burst can never hurt the frame rate.
function spawnConfetti(count = 160) {
  const colors = ['#ffd23f', '#0fb5a8', '#ff6b57', '#ffffff', '#8ef2e4', '#ffb3d9'];
  const rain = Math.round(count * 0.55);
  for (let i = 0; i < rain; i++) {
    state.confetti.push({
      x: 60 + Math.random() * 1160, y: -30 - Math.random() * 300,
      vx: (Math.random() - 0.5) * 90, vy: 70 + Math.random() * 150,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      size: 7 + Math.random() * 8, color: colors[i % colors.length],
      shape: i % 3, flutter: Math.random() * Math.PI * 2,
    });
  }
  const perCannon = Math.round((count - rain) / 2);
  for (const side of [0, 1]) {
    for (let i = 0; i < perCannon; i++) {
      const angle = (side === 0 ? -1.15 : Math.PI + 1.15) + (Math.random() - 0.5) * 0.55;
      const speed = 380 + Math.random() * 240;
      state.confetti.push({
        x: side === 0 ? 66 : 1214, y: 726,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 13,
        size: 8 + Math.random() * 9, color: colors[(i + side * 3) % colors.length],
        shape: i % 3, flutter: Math.random() * Math.PI * 2,
      });
    }
  }
  if (state.confetti.length > 460) {
    state.confetti.splice(0, state.confetti.length - 460);
  }
}

function resetMatch() {
  state.score = [0, 0];
  state.matchSeconds = 0;
  state.goldenGoal = false;
  state.halfAnnounced = false;
  state.stamina = 1; state.power = 0; state.charging = false;
  state.confetti = [];
  state.shake = 0; state.goalFlash = 0; state.goalAge = 0;
  state.replay = null; state.replayBuffer = []; state.recordAcc = 0;
  state.camera = { scale: 1, cx: 640, cy: 420 };
  state.freezeTimer = 0; state.banner = null;
  for (const p of state.players) { p.yellows = 0; p.sinBin = 0; p.cardTimer = 0; p.dive = 0; }
  state.stats = { shots: [0, 0], saves: [0, 0], tackles: 0, fouls: [0, 0], cards: [0, 0] };
  resetForKickoff(state, 0);
  state.mode = 'playing';
  audio.unlock(); audio.whistle();
}

// One-off match against the Coral Rovers (the original Harbor Cup Final).
function startMatch() {
  state.cup = null;
  applyOpponent(SINGLE_OPPONENT);
  resetMatch();
  commentary.say('kickoff');
}

// Harbor Cup run: bracket preview first, then QF → SF → Final. Winning
// advances, losing ends the run; the bracket screen sits between ties.
function startCup() {
  state.cup = { round: 0, results: [], phase: 'preview', lastPens: null };
  applyOpponent(CUP_ROUNDS[0].opponent);
  resetMatch();
  state.mode = 'bracket';
  commentary.set('The Harbor Cup run begins — three wins from glory.');
  audio.unlock(); audio.ui();
}

function startCupMatch() {
  const round = CUP_ROUNDS[state.cup.round];
  state.cup.phase = 'playing';
  state.cup.lastPens = null;
  applyOpponent(round.opponent);
  resetMatch();
  commentary.set(`${round.label}: Harbor Teals v ${round.opponent.name}. ${round.tagline}`);
}

// Bracket button / Enter: kick off the previewed tie, advance after a
// win, or start a fresh run after elimination / lifting the cup.
function advanceCup() {
  if (!state.cup) { startCup(); return; }
  const { phase } = state.cup;
  if (phase === 'preview') startCupMatch();
  else if (phase === 'won') { state.cup.round += 1; startCupMatch(); }
  else startCup(); // 'out' or 'champions': a brand-new run
}

function toMenu() {
  state.cup = null;
  state.goldenGoal = false;
  applyOpponent(SINGLE_OPPONENT);
  resetMatch();
  state.mode = 'menu';
  commentary.set('Welcome to Lantern League — pick a cup run or a single match.');
}

function passBall(from, targetPoint = null, longBall = false) {
  const mates = state.players.filter((p) => p.team === from.team && p !== from
    && p.role !== 'GK' && p.sinBin <= 0);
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
  state.ball.curl = 0;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.captureCooldown = 0.18;
  from.facing = Math.atan2(dy, dx);
  if (receiver.team === 0) state.selectedId = receiver.id;
  audio.pass();
  if (Math.random() < 0.4) commentary.say('pass');
}

// Through ball: played into the space in front of the best-placed runner
// so he meets it in stride behind the defensive line.
function throughBall(from) {
  const dir = TEAMS[from.team].attackDir;
  const mates = state.players.filter((p) => p.team === from.team && p !== from
    && p.role !== 'GK' && p.sinBin <= 0);
  if (!mates.length) return;
  const receiver = mates.reduce((best, p) => {
    const forward = (p.x - from.x) * dir;
    const open = Math.min(...state.players
      .filter((q) => q.team !== from.team && q.sinBin <= 0)
      .map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
    const score = forward * 1.5 + open * 0.9 + (p.role === 'FWD' ? 90 : 0)
      - Math.abs(p.y - PITCH.centerY) * 0.25
      - Math.hypot(p.x - (from.x + dir * 170), p.y - from.y) * 0.35;
    return !best || score > best.score ? { p, score } : best;
  }, null).p;
  // Lead the runner into the channel, biased toward goal — always into
  // space ahead of the passer, even if the runner starts behind him.
  const leadX = receiver.x + dir * 185 + receiver.vx * 0.35;
  const aheadX = from.x + dir * 170;
  const tx = clamp(dir > 0 ? Math.max(leadX, aheadX) : Math.min(leadX, aheadX),
    PITCH.left + 46, PITCH.right - 46);
  const ty = clamp(receiver.y + (PITCH.centerY - receiver.y) * 0.22 + receiver.vy * 0.3,
    PITCH.top + 44, PITCH.bottom - 44);
  const dx = tx - state.ball.x; const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 1.9, 460, 700);
  state.ball.owner = null;
  state.ball.intended = receiver;
  state.ball.lastTouch = from.team;
  state.ball.curl = 0;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.captureCooldown = 0.2;
  from.facing = Math.atan2(dy, dx);
  if (receiver.team === 0) state.selectedId = receiver.id;
  audio.pass();
  commentary.say('through');
}

function shootBall(from, power, aimY = null) {
  const goalX = from.team === 0 ? PITCH.right + 16 : PITCH.left - 16;
  const dir = TEAMS[from.team].attackDir;
  const spread = (Math.random() - 0.5) * (26 + power * 95);
  const targetY = aimY !== null
    ? clamp(aimY, PITCH.goalTop - 46, PITCH.goalBottom + 46)
    : PITCH.centerY + (from.y < PITCH.centerY ? 42 : -42) + spread;
  // Placed finish: a mid-power strike is curled around the keeper toward
  // the far corner; a full-power drive stays straighter but wilder.
  // The initial line starts inside the target and the bend does the rest.
  const offset = targetY - PITCH.centerY;
  const placed = clamp(1 - Math.abs(power - 0.55) * 1.7, 0.15, 1);
  const curl = Math.abs(offset) > 18
    ? dir * Math.sign(offset) * 400 * placed : 0;
  const launchY = PITCH.centerY + offset * (curl ? 0.7 : 1);
  const dx = goalX - state.ball.x; const dy = launchY - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 540 + power * 560;
  state.ball.owner = null;
  state.ball.intended = null;
  state.ball.lastTouch = from.team;
  state.ball.curl = curl;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.captureCooldown = 0.22;
  from.facing = Math.atan2(dy, dx);
  state.stats.shots[from.team] += 1;
  if (power > 0.8) state.shake = Math.max(state.shake, 1.5);
  audio.kick(power);
  commentary.say(curl && placed > 0.55 ? 'curl' : 'shot');
}

// Foul: whistle, free kick at the spot, yellow card; a second yellow
// sends the offender to the sin-bin for 25 match-seconds (never a
// permanent removal, so the match can always finish 6v6).
function awardFoul(offender, spot) {
  const victimTeam = 1 - offender.team;
  state.stats.fouls[offender.team] += 1;
  offender.yellows += 1;
  offender.cardTimer = 2.2;
  state.stats.cards[offender.team] += 1;
  const second = offender.yellows >= 2;
  if (second) { offender.sinBin = 25; offender.yellows = 0; }
  const taker = nearestPlayer(state.players, spot,
    (p) => p.team === victimTeam && p.role !== 'GK' && p.sinBin <= 0);
  const fx = clamp(spot.x, PITCH.left + 52, PITCH.right - 52);
  const fy = clamp(spot.y, PITCH.top + 52, PITCH.bottom - 52);
  taker.x = fx; taker.y = fy; taker.vx = 0; taker.vy = 0;
  taker.facing = victimTeam === 0 ? 0 : Math.PI;
  state.ball.x = fx + Math.cos(taker.facing) * 24; state.ball.y = fy;
  giveBallTo(state, taker);
  state.ball.captureCooldown = 0.4;
  // Opponents must retreat from the free kick.
  for (const p of state.players) {
    if (p.team === offender.team && p.sinBin <= 0) {
      const dx = p.x - fx; const dy = p.y - fy;
      const d = Math.hypot(dx, dy);
      if (d < 96 && d > 0.01) { p.x = fx + (dx / d) * 96; p.y = fy + (dy / d) * 96; }
      p.tackleCooldown = Math.max(p.tackleCooldown, 1.6);
    }
  }
  if (state.selectedId === offender.id) switchPlayer();
  state.freezeTimer = 1.5;
  state.charging = false; state.power = 0;
  state.banner = {
    text: second ? 'SECOND YELLOW — SIN-BIN!' : 'FOUL — YELLOW CARD',
    sub: `${TEAMS[victimTeam].name} free kick`,
    color: '#ffd23f', timer: 1.5,
  };
  audio.whistle(); audio.crowdOhh();
  commentary.say(second ? 'sinbin' : 'foul');
}

function attemptTackle(player) {
  const owner = state.ball.owner;
  if (!owner || owner.team === player.team || player.sinBin > 0) return;
  const d = Math.hypot(owner.x - player.x, owner.y - player.y);
  const angle = Math.atan2(owner.y - player.y, owner.x - player.x);
  player.vx += Math.cos(angle) * 190;
  player.vy += Math.sin(angle) * 190;
  audio.tackle();
  if (d < 64) {
    // Lunging from distance or through the back risks a foul; a clean
    // close-range poke almost never does.
    const fromBehind = Math.cos(owner.facing - angle) > 0.55;
    const foulChance = d < 36 ? 0.04 : d < 50 ? 0.16 : 0.34;
    if (Math.random() < foulChance + (fromBehind ? 0.14 : 0)) {
      awardFoul(player, { x: owner.x, y: owner.y });
    } else if (d < 36 || Math.random() < 0.72) {
      giveBallTo(state, player);
      state.stats.tackles += 1;
      commentary.say('tackle');
    } else {
      state.ball.owner = null;
      state.ball.curl = 0;
      state.ball.vx = (Math.random() - 0.5) * 320;
      state.ball.vy = (Math.random() - 0.5) * 320;
      state.ball.captureCooldown = 0.3;
      commentary.say('tackle');
    }
  }
}

function switchPlayer() {
  const candidates = state.players
    .filter((p) => p.team === 0 && p.role !== 'GK' && p.sinBin <= 0 && p.id !== state.selectedId)
    .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y)
      - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
  if (candidates[0]) state.selectedId = candidates[0].id;
}

function scoreGoal(team) {
  state.score[team] += 1;
  state.lastScorer = team;
  state.mode = 'goal';
  state.goalTimer = 3.6;
  state.goalAge = 0;
  state.shake = Math.max(state.shake, team === 0 ? 7 : 5);
  state.goalFlash = 1;
  state.charging = false; state.power = 0;
  for (const p of state.players) if (p.team === team) p.celebrate = 3.6;
  spawnConfetti(team === 0 ? 300 : 150);
  commentary.say(team === 0 ? 'goalHome' : 'goalAway');
  audio.goal(); audio.whistle();
}

// --- Slow-motion goal replay -------------------------------------------
// Live play is snapshotted at 30fps into a short rolling buffer. After
// the celebration the last ~2.8s plays back at 0.62x with a gentle zoom
// toward the goal that was scored in. Any key or click skips it; the
// match then always restarts with a kick-off (or full-time), so the
// replay can never soft-lock the game.
function recordFrame(dt) {
  state.recordAcc += dt;
  if (state.recordAcc < 1 / 30) return;
  state.recordAcc = 0;
  state.replayBuffer.push({
    p: state.players.map((p) => [p.x, p.y, p.facing, p.speedNow, p.runPhase, p.dive, p.diveDir]),
    b: [state.ball.x, state.ball.y, state.ball.spin],
    trail: state.ball.trail.map((t) => ({ x: t.x, y: t.y })),
  });
  if (state.replayBuffer.length > 110) state.replayBuffer.shift();
}

function applyReplayFrame(frameA, frameB, frac) {
  const angleLerp = (a, b, t) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };
  state.players.forEach((p, i) => {
    const a = frameA.p[i]; const b = frameB.p[i];
    p.x = a[0] + (b[0] - a[0]) * frac;
    p.y = a[1] + (b[1] - a[1]) * frac;
    p.facing = angleLerp(a[2], b[2], frac);
    p.speedNow = a[3] + (b[3] - a[3]) * frac;
    p.runPhase = a[4] + (b[4] - a[4]) * frac;
    p.dive = a[5] + (b[5] - a[5]) * frac;
    p.diveDir = b[6];
    p.celebrate = 0;
  });
  state.ball.x = frameA.b[0] + (frameB.b[0] - frameA.b[0]) * frac;
  state.ball.y = frameA.b[1] + (frameB.b[1] - frameA.b[1]) * frac;
  state.ball.spin = frameA.b[2] + (frameB.b[2] - frameA.b[2]) * frac;
  state.ball.trail = frameB.trail;
  state.ball.owner = null;
}

function beginReplay() {
  const frames = state.replayBuffer.slice(-84);
  if (frames.length < 24) return false; // staged/instant goal: no footage
  state.replay = { frames, pos: 0, team: state.lastScorer };
  state.mode = 'replay';
  // Thin the confetti right out so the replay footage stays readable.
  state.confetti = state.confetti.filter((_, i) => i % 6 === 0);
  state.charging = false; state.power = 0;
  commentary.set('Replay — watch it again in slow motion. Any key to skip.');
  return true;
}

// Shared exit from goal celebration / replay: kick-off to the team that
// conceded, or full-time if the clock had already run out.
function resumeAfterGoal() {
  state.replay = null;
  state.replayBuffer = [];
  state.recordAcc = 0;
  state.camera = { scale: 1, cx: 640, cy: 420 };
  state.ball.trail = [];
  // A golden goal, or a goal after the clock ran out, ends the tie.
  if (state.goldenGoal || state.matchSeconds >= MATCH_SECONDS) { finishMatch(); return; }
  resetForKickoff(state, 1 - state.lastScorer);
  state.mode = 'playing';
  commentary.set('Back to the centre circle — the tie rolls on.');
  audio.whistle();
}

const ballEvents = {
  post() { state.shake = Math.max(state.shake, 2.6); audio.post(); commentary.say('post'); },
  throwin() { commentary.say('throwin'); },
  corner() { commentary.say('corner'); },
  goalkick() { commentary.say('goalkick'); },
  save(keeperTeam) {
    state.stats.saves[keeperTeam] += 1;
    state.shake = Math.max(state.shake, 3.2);
    audio.save(); commentary.say('save');
  },
  intercept(team) {
    if (team === 0) commentary.set('Intercepted! The Teals spring forward.');
    else commentary.set(`Cut out by ${TEAMS[1].name} — danger on the break.`);
  },
};

const aiActions = {
  aiPass: (p, longBall) => passBall(p, null, longBall),
  aiThrough: (p) => throughBall(p),
  aiShoot: (p) => shootBall(p, 0.45 + Math.random() * 0.45),
  aiTackle: (p) => {
    const owner = state.ball.owner;
    if (!owner) return;
    if (Math.random() < 0.13) { awardFoul(p, { x: owner.x, y: owner.y }); return; }
    state.ball.owner = null;
    state.ball.curl = 0;
    state.ball.vx = -140 - Math.random() * 160;
    state.ball.vy = (Math.random() - 0.5) * 300;
    state.ball.lastTouch = 1;
    state.ball.captureCooldown = 0.35;
    audio.tackle();
    commentary.set(`Robbed in midfield! ${TEAMS[1].name} pounce.`);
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
  const inBox = (box) => point && point.x >= box.x && point.x <= box.x + box.w
    && point.y >= box.y && point.y <= box.y + box.h;
  if (state.mode === 'menu') {
    if (action === 'navUp' || action === 'navDown') {
      const step = action === 'navDown' ? 1 : MENU_BUTTONS.length - 1;
      state.menuIndex = (state.menuIndex + step) % MENU_BUTTONS.length;
      audio.ui();
    } else if (action === 'cup') startCup();
    else if (action === 'single' || action === 'restart') startMatch();
    else if (action === 'help') { state.mode = 'help'; audio.ui(); }
    else if (action === 'confirm') {
      const id = MENU_BUTTONS[state.menuIndex].id;
      if (id === 'cup') startCup();
      else if (id === 'single') startMatch();
      else { state.mode = 'help'; audio.ui(); }
    } else if (action === 'click') {
      const diff = DIFFICULTY_BUTTONS.find(inBox);
      if (diff) {
        state.difficultyKey = diff.key;
        state.difficultyLabel = DIFFICULTIES[diff.key].label;
        audio.ui();
        return;
      }
      const button = MENU_BUTTONS.find(inBox);
      if (button) {
        state.menuIndex = MENU_BUTTONS.indexOf(button);
        if (button.id === 'cup') startCup();
        else if (button.id === 'single') startMatch();
        else { state.mode = 'help'; audio.ui(); }
      }
    }
    return;
  }
  if (state.mode === 'help') {
    if (['confirm', 'pause', 'help', 'click'].includes(action)) {
      state.mode = 'menu'; audio.ui();
    }
    return;
  }
  if (state.mode === 'bracket') {
    if (action === 'confirm' || (action === 'click' && inBox(BRACKET_BUTTON))) advanceCup();
    else if (action === 'pause') toMenu();
    else if (action === 'single') startMatch();
    else if (action === 'cup' && state.cup && state.cup.phase !== 'playing') advanceCup();
    return;
  }
  if (state.mode === 'finished') {
    if (action === 'confirm' || action === 'click' || action === 'restart') startMatch();
    else if (action === 'cup') startCup();
    else if (action === 'pause') toMenu();
    return;
  }
  if (action === 'restart') {
    if (state.cup) startCupMatch(); // replay this cup tie from kick-off
    else startMatch();
    return;
  }
  if (['cup', 'single', 'help', 'navUp', 'navDown'].includes(action)
    && state.mode !== 'replay') return; // menu keys are inert mid-match
  if (state.mode === 'replay') {
    resumeAfterGoal(); // any key / click skips the replay
    return;
  }
  if (action === 'pause') {
    if (state.mode === 'playing' || state.mode === 'paused') {
      state.mode = state.mode === 'paused' ? 'playing' : 'paused';
      audio.ui();
    }
    return;
  }
  if (state.mode === 'goal'
    && ['confirm', 'click', 'pass', 'through', 'shootStart'].includes(action)) {
    state.goalTimer = Math.min(state.goalTimer, 0.05); // skip to the replay
    return;
  }
  if (state.mode !== 'playing' || state.freezeTimer > 0) return;

  const me = selected();
  const iOwnBall = state.ball.owner && state.ball.owner.team === 0;
  if (action === 'pass') {
    if (iOwnBall) passBall(state.ball.owner);
    else attemptTackle(me);
  } else if (action === 'through') {
    if (iOwnBall) throughBall(state.ball.owner);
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
        ? PITCH.centerY + axis.y * 50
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
  state.shake = Math.max(0, state.shake - dt * 16);
  state.goalFlash = Math.max(0, state.goalFlash - dt * 1.6);
  for (const c of state.confetti) {
    c.flutter += dt * 6;
    c.vy = Math.min(c.vy + (c.shape === 2 ? 300 : 210) * dt, 250);
    c.vx *= Math.pow(0.4, dt);
    c.x += (c.vx + Math.sin(c.flutter) * 34) * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < 830);

  if (state.mode === 'goal') {
    state.goalTimer -= dt;
    state.goalAge += dt;
    // The scoring outfielders sprint to the corner by the far stand to
    // celebrate with the fans; everyone else winds down where they stand.
    const cornerX = state.lastScorer === 0 ? 1086 : 194;
    for (const p of state.players) {
      if (p.team === state.lastScorer && p.role !== 'GK' && p.sinBin <= 0) {
        const tx = cornerX + ((p.id % 3) - 1) * 52;
        const ty = 212 + (p.id % 2) * 44;
        const dx = tx - p.x; const dy = ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 30) {
          p.vx += ((dx / d) * 238 - p.vx) * Math.min(1, dt * 3.4);
          p.vy += ((dy / d) * 238 - p.vy) * Math.min(1, dt * 3.4);
          p.facing = Math.atan2(p.vy, p.vx);
        } else { p.vx *= 0.86; p.vy *= 0.86; p.facing = -Math.PI / 2; }
        p.speedNow = Math.hypot(p.vx, p.vy);
      } else {
        p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
        p.speedNow = Math.hypot(p.vx, p.vy);
      }
      integratePlayer(p, dt);
    }
    // The ball settles in the net.
    state.ball.x = clamp(state.ball.x + state.ball.vx * dt, PITCH.left - 28, PITCH.right + 28);
    state.ball.y += state.ball.vy * dt;
    state.ball.vx *= Math.pow(0.04, dt); state.ball.vy *= Math.pow(0.04, dt);
    if (state.goalTimer <= 0 && !beginReplay()) resumeAfterGoal();
    return;
  }
  if (state.mode === 'replay' && state.replay) {
    const replay = state.replay;
    replay.pos += dt * 30 * 0.62; // slow motion
    const lastIndex = replay.frames.length - 1;
    if (replay.pos >= lastIndex) { resumeAfterGoal(); return; }
    const index = Math.floor(replay.pos);
    applyReplayFrame(replay.frames[index], replay.frames[index + 1], replay.pos - index);
    // Ease the camera in toward the goal that was scored in, then hold.
    const zoom = clamp(replay.pos / (lastIndex * 0.3), 0, 1);
    const eased = zoom * zoom * (3 - 2 * zoom);
    state.camera = {
      scale: 1 + 0.27 * eased,
      cx: 640 + (replay.team === 0 ? 118 : -118) * eased,
      cy: 420,
    };
    return;
  }
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.mode !== 'playing') return;

  if (state.freezeTimer > 0) {
    // Free-kick pause: everyone resets, the match clock is held.
    state.freezeTimer -= dt;
    for (const p of state.players) {
      p.vx *= Math.pow(0.001, dt); p.vy *= Math.pow(0.001, dt);
      p.speedNow = Math.hypot(p.vx, p.vy);
      integratePlayer(p, dt);
    }
    if (state.freezeTimer <= 0) audio.whistle();
    return;
  }

  state.matchSeconds += dt;
  if (!state.halfAnnounced && state.matchSeconds >= MATCH_SECONDS / 2) {
    state.halfAnnounced = true;
    commentary.say('half');
    audio.whistle();
  }
  const clockLimit = MATCH_SECONDS + (state.goldenGoal ? GOLDEN_GOAL_SECONDS : 0);
  if (state.matchSeconds >= clockLimit) { finishMatch(); return; }

  updateHuman(dt);
  updateAI(state, dt, difficulty(), aiActions);
  for (const p of state.players) integratePlayer(p, dt);
  separatePlayers(state.players, state.ball.owner);

  const event = stepBall(state, dt, ballEvents);
  if (event === 'goal-home') scoreGoal(0);
  else if (event === 'goal-away') scoreGoal(1);
  else resolveBallContacts(state, difficulty(), ballEvents);
  recordFrame(dt); // includes the goal frame itself for the replay

  // Late-match drama call when a team breaks into the final third.
  if (state.ball.owner && Math.random() < dt * 0.12) {
    const dir = TEAMS[state.ball.owner.team].attackDir;
    const progress = dir > 0 ? state.ball.x : PITCH.right - (state.ball.x - PITCH.left);
    if (progress > 900) commentary.say('danger');
  }
}

// Drawn cup tie: golden-goal extra time first — next goal wins outright.
function startGoldenGoal() {
  state.goldenGoal = true;
  state.charging = false; state.power = 0;
  state.banner = {
    text: 'GOLDEN GOAL EXTRA TIME!',
    sub: 'Next goal wins the tie — or penalties decide it',
    color: '#ffd23f', timer: 2.6,
  };
  resetForKickoff(state, 0);
  state.mode = 'playing';
  commentary.set('Deadlocked! Golden-goal extra time — one goal settles it.');
  audio.whistle();
}

// Still level after extra time: a five-kick shootout (sudden death if
// needed) always produces a winner, so a cup tie can never soft-lock.
function penaltyShootout() {
  const pens = [0, 0];
  for (let kick = 0; kick < 5; kick++) {
    if (Math.random() < 0.74) pens[0] += 1;
    if (Math.random() < 0.7) pens[1] += 1;
  }
  for (let round = 0; pens[0] === pens[1] && round < 12; round++) {
    if (Math.random() < 0.74) pens[0] += 1;
    if (Math.random() < 0.7) pens[1] += 1;
  }
  if (pens[0] === pens[1]) pens[Math.random() < 0.5 ? 0 : 1] += 1;
  return pens;
}

function finishMatch() {
  state.charging = false; state.power = 0;
  const drew = state.score[0] === state.score[1];
  if (state.cup && drew && !state.goldenGoal) { startGoldenGoal(); return; }
  audio.whistle(true);
  if (state.cup) {
    let pens = null;
    if (drew) { pens = penaltyShootout(); state.cup.lastPens = pens; }
    const won = drew ? pens[0] > pens[1] : state.score[0] > state.score[1];
    const round = CUP_ROUNDS[state.cup.round];
    state.cup.results[state.cup.round] = {
      label: round.label, opponent: round.opponent.name,
      score: [...state.score], pens, won,
    };
    state.cup.phase = !won ? 'out'
      : state.cup.round === CUP_ROUNDS.length - 1 ? 'champions' : 'won';
    state.mode = 'bracket';
    if (won) { spawnConfetti(330); state.shake = Math.max(state.shake, 3); }
    commentary.set(state.cup.phase === 'champions'
      ? 'CHAMPIONS! The Harbor Teals lift the Harbor Cup!'
      : won ? `Through to the ${CUP_ROUNDS[state.cup.round + 1].label.toLowerCase()}!`
        : `Knocked out in the ${round.label.toLowerCase()} — the run ends here.`);
    return;
  }
  state.mode = 'finished';
  commentary.say('fulltime');
  if (state.score[0] > state.score[1]) {
    spawnConfetti(330);
    state.shake = Math.max(state.shake, 3);
  }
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
  startCup,
  startCupMatch,
  advanceCup,
  finishMatch,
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
  stageBracket() {
    startCup();
    state.cup.results[0] = {
      label: CUP_ROUNDS[0].label, opponent: CUP_ROUNDS[0].opponent.name,
      score: [2, 1], pens: null, won: true,
    };
    state.cup.phase = 'won';
    state.score = [2, 1]; state.matchSeconds = MATCH_SECONDS;
    state.stats = { shots: [8, 6], saves: [3, 4], tackles: 5, fouls: [3, 4], cards: [1, 1] };
    spawnConfetti(220);
    commentary.set('Through to the semi-final! Midnight Mariners await.');
  },
  stageFinish() {
    startMatch();
    state.score = [3, 2]; state.matchSeconds = MATCH_SECONDS;
    state.stats = { shots: [9, 7], saves: [3, 4], tackles: 6, fouls: [4, 5], cards: [1, 2] };
    finishMatch();
  },
};
