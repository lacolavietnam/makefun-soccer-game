// Ball physics: dribbling, loose-ball friction, posts, goals and restarts.
import { PITCH, clamp } from './config.js';
import { nearestPlayer } from './players.js';

export function createBall() {
  return {
    x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, radius: 11,
    owner: null, lastTouch: 0, intended: null, captureCooldown: 0,
    spin: 0, trail: [], curl: 0, // Magnus bend on placed shots (px/s² sideways)
  };
}

export function dribblePosition(owner) {
  return {
    x: owner.x + Math.cos(owner.facing) * 24,
    y: owner.y + Math.sin(owner.facing) * 24,
  };
}

// Advances the ball one step. Returns an event string or null.
export function stepBall(state, dt, events) {
  const ball = state.ball;
  ball.captureCooldown = Math.max(0, ball.captureCooldown - dt);
  if (ball.owner) {
    const spot = dribblePosition(ball.owner);
    ball.x += (spot.x - ball.x) * Math.min(1, dt * 18);
    ball.y += (spot.y - ball.y) * Math.min(1, dt * 18);
    ball.vx = ball.owner.vx; ball.vy = ball.owner.vy;
    ball.trail.length = 0;
    // Carrying the ball over a line counts exactly like kicking it over.
    const ownerInMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
    if (ownerInMouth && ball.x < PITCH.left) return 'goal-away';
    if (ownerInMouth && ball.x > PITCH.right) return 'goal-home';
    if (ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4) {
      awardRestart(state, 1 - ball.owner.team,
        clamp(ball.x, PITCH.left + 40, PITCH.right - 40),
        ball.y < PITCH.top ? PITCH.top + 26 : PITCH.bottom - 26);
      events.throwin();
      return 'throwin';
    }
    if (ball.x < PITCH.left - 4 || ball.x > PITCH.right + 4) {
      const defendingTeam = ball.x < PITCH.left ? 0 : 1;
      if (ball.owner.team === defendingTeam) {
        awardRestart(state, 1 - defendingTeam,
          defendingTeam === 0 ? PITCH.left + 34 : PITCH.right - 34,
          ball.y < PITCH.centerY ? PITCH.top + 34 : PITCH.bottom - 34);
        events.corner();
        return 'corner';
      }
      const keeper = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
      giveBallTo(state, keeper);
      events.goalkick();
      return 'goalkick';
    }
    return null;
  }
  // Magnus effect: a curled shot bends sideways, strongest just after
  // the strike and fading as the spin bleeds off.
  const spd = Math.hypot(ball.vx, ball.vy);
  if (ball.curl && spd > 60) {
    ball.vx += (-ball.vy / spd) * ball.curl * dt;
    ball.vy += (ball.vx / spd) * ball.curl * dt;
    ball.curl *= Math.pow(0.35, dt);
    if (Math.abs(ball.curl) < 6) ball.curl = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const friction = Math.pow(0.42, dt); // rolling resistance
  ball.vx *= friction; ball.vy *= friction;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
  ball.trail.push({ x: ball.x, y: ball.y });
  // Power shots leave a longer streak for the renderer to glow.
  const trailCap = Math.hypot(ball.vx, ball.vy) > 620 ? 24 : 14;
  while (ball.trail.length > trailCap) ball.trail.shift();

  // Goal posts and crossbar ends.
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop }, { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop }, { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x; const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < ball.radius + 6 && Math.hypot(ball.vx, ball.vy) > 120) {
      const nx = dx / d; const ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
      ball.x = post.x + nx * (ball.radius + 7);
      ball.y = post.y + ny * (ball.radius + 7);
      events.post();
      return 'post';
    }
  }

  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (inMouth && ball.x < PITCH.left - 14) return 'goal-away';
  if (inMouth && ball.x > PITCH.right + 14) return 'goal-home';

  // Sidelines: throw-in to the team that did not touch it last.
  if (ball.y < PITCH.top - 6 || ball.y > PITCH.bottom + 6) {
    awardRestart(state, 1 - ball.lastTouch, clamp(ball.x, PITCH.left + 40, PITCH.right - 40),
      ball.y < PITCH.top ? PITCH.top + 26 : PITCH.bottom - 26);
    events.throwin();
    return 'throwin';
  }
  // Goal lines outside the mouth: corner or goal kick.
  if (ball.x < PITCH.left - 8 || ball.x > PITCH.right + 8) {
    const defendingTeam = ball.x < PITCH.left ? 0 : 1;
    if (ball.lastTouch === defendingTeam) {
      const cornerX = defendingTeam === 0 ? PITCH.left + 34 : PITCH.right - 34;
      const cornerY = ball.y < PITCH.centerY ? PITCH.top + 34 : PITCH.bottom - 34;
      awardRestart(state, 1 - defendingTeam, cornerX, cornerY);
      events.corner();
      return 'corner';
    }
    const keeper = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
    giveBallTo(state, keeper);
    events.goalkick();
    return 'goalkick';
  }
  return null;
}

export function giveBallTo(state, player) {
  state.ball.owner = player;
  state.ball.lastTouch = player.team;
  state.ball.intended = null;
  state.ball.curl = 0;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.captureCooldown = 0.25;
  if (player.team === 0 && player.role !== 'GK') state.selectedId = player.id;
}

function awardRestart(state, team, x, y) {
  const taker = nearestPlayer(state.players, { x, y },
    (p) => p.team === team && p.role !== 'GK');
  taker.x = x; taker.y = y; taker.vx = 0; taker.vy = 0;
  taker.facing = team === 0 ? 0 : Math.PI;
  state.ball.x = x + Math.cos(taker.facing) * 24;
  state.ball.y = y;
  giveBallTo(state, taker);
}

// Loose-ball pickups, interceptions and goalkeeper saves.
export function resolveBallContacts(state, difficulty, events) {
  const ball = state.ball;
  if (ball.owner || ball.captureCooldown > 0) return;
  const speed = Math.hypot(ball.vx, ball.vy);

  for (const keeper of state.players.filter((p) => p.role === 'GK')) {
    const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
    const movingAtGoal = keeper.team === 0 ? ball.vx < -160 : ball.vx > 160;
    if (movingAtGoal && d < difficulty.keeper + 30) {
      // A full-stretch dive (set by the keeper AI reading the shot)
      // extends the reach; a rocket still beats all but perfect reads.
      const diving = keeper.dive > 0;
      const reach = difficulty.keeper + (diving ? 10 : 5) - (speed > 820 ? 14 : 0);
      if (d < reach) {
        keeper.celebrate = 0.6;
        events.save(keeper.team);
        // Placed shots the keeper gets two hands behind are caught;
        // anything at full stretch is parried around the post.
        if (!diving && speed < 680 && d < reach * 0.62) {
          giveBallTo(state, keeper);
          return;
        }
        const side = ball.y < keeper.y ? -1 : 1;
        ball.vx = (keeper.team === 0 ? 1 : -1) * (170 + Math.random() * 130);
        ball.vy = side * (300 + Math.random() * 170);
        ball.curl = 0;
        ball.lastTouch = keeper.team;
        ball.captureCooldown = 0.35;
        return;
      }
    }
    if (speed < 260 && d < 30) { giveBallTo(state, keeper); return; }
  }

  if (speed > 620) return; // too hot to control cleanly
  const catcher = nearestPlayer(state.players, ball,
    (p) => p.role !== 'GK' && p.sinBin <= 0);
  if (!catcher) return;
  const d = Math.hypot(ball.x - catcher.x, ball.y - catcher.y);
  // A runner meeting a through ball in stride controls it from further out.
  const radius = ball.intended === catcher ? 38 : 23;
  if (d < radius) {
    const intercepted = ball.intended && ball.intended.team !== catcher.team;
    giveBallTo(state, catcher);
    if (intercepted) events.intercept(catcher.team);
  }
}
