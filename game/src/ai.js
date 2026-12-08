// Team AI: support runs, pressing, opponent dribbling/passing/shooting,
// goalkeeper positioning and loose-ball chasing.
import { PITCH, TEAMS, clamp } from './config.js';
import { nearestPlayer } from './players.js';

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x; const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; p.speedNow = Math.hypot(p.vx, p.vy); return; }
  const desired = Math.min(speed, d * 4);
  p.vx += ((dx / d) * desired - p.vx) * Math.min(1, dt * 7);
  p.vy += ((dy / d) * desired - p.vy) * Math.min(1, dt * 7);
  p.facing = Math.atan2(p.vy, p.vx);
  p.speedNow = Math.hypot(p.vx, p.vy);
}

export function integratePlayer(p, dt) {
  p.x = clamp(p.x + p.vx * dt, PITCH.left - 8, PITCH.right + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.top - 6, PITCH.bottom + 6);
  p.runPhase += p.speedNow * dt * 0.055;
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  p.celebrate = Math.max(0, p.celebrate - dt);
}

function supportTarget(state, p) {
  const ball = state.ball;
  const dir = TEAMS[p.team].attackDir;
  const ballShift = ((ball.x - PITCH.centerX) / (PITCH.right - PITCH.left)) * 330;
  const attacking = ball.owner && ball.owner.team === p.team;
  let tx = p.homeX + ballShift * (attacking ? 0.85 : 0.55);
  let ty = p.homeY + (ball.y - PITCH.centerY) * 0.28;
  if (attacking && p.role !== 'GK') tx += dir * 70; // push up in support
  if (!attacking && p.role === 'FWD') tx -= dir * 40; // drop to help
  return { x: clamp(tx, PITCH.left + 30, PITCH.right - 30), y: clamp(ty, PITCH.top + 30, PITCH.bottom - 30) };
}

function keeperTarget(state, p) {
  const goalX = p.team === 0 ? PITCH.left + 34 : PITCH.right - 34;
  const ballThreat = p.team === 0 ? state.ball.x < PITCH.centerX : state.ball.x > PITCH.centerX;
  const advance = ballThreat ? 26 : 8;
  return {
    x: goalX + TEAMS[p.team].attackDir * advance,
    y: clamp(PITCH.centerY + (state.ball.y - PITCH.centerY) * 0.5,
      PITCH.goalTop + 18, PITCH.goalBottom - 18),
  };
}

export function updateAI(state, dt, difficulty, actions) {
  const ball = state.ball;
  const selected = state.players[state.selectedId];
  // Closest presser from each defending team.
  const pressers = [0, 1].map((team) => nearestPlayer(state.players, ball,
    (p) => p.team === team && p.role !== 'GK'));

  for (const p of state.players) {
    if (p === selected && p.team === 0) continue; // human controlled
    const isOwner = ball.owner === p;
    const speed = (p.team === 1 ? difficulty.aiSpeed : 196) * (isOwner ? 0.92 : 1);

    if (p.role === 'GK' && !isOwner) {
      const t = keeperTarget(state, p);
      moveToward(p, t.x, t.y, 208, dt);
      continue;
    }
    if (p.role === 'GK' && isOwner) {
      p.decisionTimer -= dt;
      moveToward(p, p.x + TEAMS[p.team].attackDir * 10, PITCH.centerY, 60, dt);
      if (p.decisionTimer <= 0) { actions.aiPass(p, true); p.decisionTimer = 2.4; }
      continue;
    }

    if (isOwner && p.team === 1) {
      // Coral ball carrier: drive at goal, evade, pass under pressure, shoot in range.
      const goalX = PITCH.left;
      const pressure = nearestPlayer(state.players, p, (q) => q.team === 0);
      const pressureDist = Math.hypot(pressure.x - p.x, pressure.y - p.y);
      const weave = Math.sin(state.elapsed * 2.1 + p.id) * 90;
      moveToward(p, goalX + 60, clamp(PITCH.centerY + weave * 0.6, PITCH.top + 60, PITCH.bottom - 60), speed, dt);
      p.decisionTimer -= dt;
      const inRange = p.x < PITCH.left + 330;
      if (inRange && Math.abs(p.y - PITCH.centerY) < 190 && p.decisionTimer <= 0) {
        actions.aiShoot(p);
        p.decisionTimer = 1.4;
      } else if (pressureDist < 92 && p.decisionTimer <= 0 && Math.random() < difficulty.aiReact) {
        actions.aiPass(p, false);
        p.decisionTimer = 0.9;
      }
      continue;
    }
    if (isOwner && p.team === 0) {
      // Teammate who just received: carry forward briefly until selected.
      moveToward(p, PITCH.right - 80, PITCH.centerY, speed * 0.8, dt);
      continue;
    }

    const defending = ball.owner && ball.owner.team !== p.team;
    const loose = !ball.owner;
    if ((defending || loose) && pressers[p.team] === p) {
      const target = ball.owner || ball;
      moveToward(p, target.x, target.y, speed * 1.04, dt);
      if (p.team === 1 && ball.owner && ball.owner.team === 0) {
        const d = Math.hypot(ball.owner.x - p.x, ball.owner.y - p.y);
        if (d < 40 && p.tackleCooldown <= 0) {
          p.tackleCooldown = 2.2;
          if (Math.random() < difficulty.tackle) actions.aiTackle(p);
        }
      }
      continue;
    }
    if (loose && ball.intended === p) {
      moveToward(p, ball.x, ball.y, speed * 1.08, dt);
      continue;
    }
    const t = supportTarget(state, p);
    moveToward(p, t.x, t.y, speed * 0.88, dt);
  }
}
