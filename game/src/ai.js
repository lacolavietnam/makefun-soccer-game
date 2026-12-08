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
  p.dive = Math.max(0, p.dive - dt);
  p.cardTimer = Math.max(0, p.cardTimer - dt);
  if (p.sinBin > 0) {
    p.sinBin = Math.max(0, p.sinBin - dt);
    if (p.sinBin === 0) { p.x = p.homeX; p.y = PITCH.top + 40; } // jogs back on
  }
}

function supportTarget(state, p) {
  const ball = state.ball;
  const dir = TEAMS[p.team].attackDir;
  const ballShift = ((ball.x - PITCH.centerX) / (PITCH.right - PITCH.left)) * 330;
  const attacking = ball.owner && ball.owner.team === p.team;
  const defending = ball.owner && ball.owner.team !== p.team;
  let tx = p.homeX + ballShift * (attacking ? 0.85 : 0.55);
  let ty = p.homeY + (ball.y - PITCH.centerY) * (defending ? 0.42 : 0.28);
  if (attacking && p.role !== 'GK') {
    tx += dir * 70; // push up in support
    // Off-ball runs: the striker darts across the face of goal toward the
    // far channel, midfielders stretch wide to open the middle, and the
    // far-side midfielder offers the switch. Runs are timed off the ball
    // carrier's progress so they arrive as the pass becomes available.
    const carrier = ball.owner;
    const progress = dir > 0 ? carrier.x : PITCH.right - (carrier.x - PITCH.left);
    if (p.role === 'FWD' && carrier !== p) {
      const farSide = carrier.y < PITCH.centerY ? 1 : -1;
      tx = carrier.x + dir * 190;
      ty = PITCH.centerY + farSide * 92;
    } else if (p.role === 'MID') {
      const wide = p.homeY < PITCH.centerY ? -1 : 1;
      ty = PITCH.centerY + wide * (progress > 760 ? 196 : 158);
      tx += dir * (progress > 760 ? 60 : 10);
    } else if (p.role === 'DEF') {
      ty = PITCH.centerY + (p.homeY < PITCH.centerY ? -1 : 1) * 150;
    }
    // Keep a passing lane: step away from the nearest marker.
    const marker = nearestPlayer(state.players, p, (q) => q.team !== p.team && q.role !== 'GK');
    if (marker) {
      const md = Math.hypot(marker.x - p.x, marker.y - p.y);
      if (md < 95) { tx += dir * 46; ty += (p.y < marker.y ? -52 : 52); }
    }
  }
  if (defending) {
    // Compact block: squeeze toward the ball side and drop goal-side,
    // narrowing the pitch so the carrier runs into bodies, not space.
    tx -= dir * (p.role === 'FWD' ? 30 : 66);
    ty = PITCH.centerY + (ty - PITCH.centerY) * 0.72;
  }
  return { x: clamp(tx, PITCH.left + 30, PITCH.right - 30), y: clamp(ty, PITCH.top + 30, PITCH.bottom - 30) };
}

function keeperTarget(state, p) {
  const ball = state.ball;
  const goalX = p.team === 0 ? PITCH.left + 30 : PITCH.right - 30;
  const dir = TEAMS[p.team].attackDir;
  const distToGoal = Math.abs(ball.x - (p.team === 0 ? PITCH.left : PITCH.right));
  // Come off the line as the threat closes in to narrow the angle,
  // but stay home against a distant carrier who might chip.
  const advance = clamp(58 - distToGoal * 0.055, 8, 38);
  // Stand on the angle bisector between ball and the two posts.
  const a1 = Math.atan2(PITCH.goalTop - ball.y, (p.team === 0 ? PITCH.left : PITCH.right) - ball.x);
  const a2 = Math.atan2(PITCH.goalBottom - ball.y, (p.team === 0 ? PITCH.left : PITCH.right) - ball.x);
  const bisectorY = ball.y + Math.tan((a1 + a2) / 2)
    * ((goalX + dir * advance) - ball.x);
  return {
    x: goalX + dir * advance,
    y: clamp(bisectorY, PITCH.goalTop + 14, PITCH.goalBottom - 14),
  };
}

// Reads a shot in flight: predicts where it crosses the keeper's line
// and launches a dive when it is heading for the goal mouth.
function keeperDive(state, p, dt) {
  const ball = state.ball;
  if (ball.owner) { p.readError = 0; return null; }
  if (p.dive > 0) return null;
  const towardGoal = p.team === 0 ? ball.vx < -240 : ball.vx > 240;
  if (!towardGoal) { p.readError = 0; return null; }
  const t = (p.x - ball.x) / ball.vx;
  if (t < 0.1 || t > 0.85) return null; // reaction time: point-blank beats him
  // Include the curl bend so the keeper reads placed shots too — but the
  // read is human, not perfect: a well-placed shot still finds corners.
  if (!p.readError) p.readError = (Math.random() - 0.5) * 92;
  const crossY = ball.y + ball.vy * t + 0.5 * (ball.curl || 0) * t * t
    * (ball.vx > 0 ? 1 : -1) + p.readError;
  if (crossY < PITCH.goalTop - 26 || crossY > PITCH.goalBottom + 26) return null;
  const gap = crossY - p.y;
  if (Math.abs(gap) > 26) { p.dive = 0.55; p.diveDir = Math.sign(gap); }
  return { x: p.x, y: clamp(crossY, PITCH.goalTop + 8, PITCH.goalBottom - 8), speed: 302 };
}

export function updateAI(state, dt, difficulty, actions) {
  const ball = state.ball;
  const selected = state.players[state.selectedId];
  // Two-layer pressing: the closest defender hunts the ball, the next
  // screens the goal-side passing lane instead of ball-watching.
  const pressLayers = [0, 1].map((team) => state.players
    .filter((p) => p.team === team && p.role !== 'GK' && p.sinBin <= 0)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y)
      - Math.hypot(b.x - ball.x, b.y - ball.y)));

  for (const p of state.players) {
    if (p.sinBin > 0) { // serving time on the touchline
      moveToward(p, PITCH.centerX, PITCH.top - 2, 190, dt);
      continue;
    }
    if (p === selected && p.team === 0) continue; // human controlled
    const isOwner = ball.owner === p;
    const speed = (p.team === 1 ? difficulty.aiSpeed : 196) * (isOwner ? 0.92 : 1);

    if (p.role === 'GK' && !isOwner) {
      const dive = keeperDive(state, p, dt);
      if (dive) { moveToward(p, dive.x, dive.y, dive.speed, dt); continue; }
      // Rush a loose ball that has run through to the edge of the box.
      const looseNear = !ball.owner && Math.hypot(ball.x - p.x, ball.y - p.y) < 108
        && Math.hypot(ball.vx, ball.vy) < 240;
      const t = looseNear ? ball : keeperTarget(state, p);
      moveToward(p, t.x, t.y, looseNear ? 262 : 216, dt);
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
        // Under pressure with a runner ahead, slide it in behind instead.
        const runnerAhead = state.players.some((q) => q.team === 1 && q !== p
          && q.role !== 'GK' && q.sinBin <= 0 && q.x < p.x - 70);
        if (runnerAhead && Math.random() < 0.45 && actions.aiThrough) actions.aiThrough(p);
        else actions.aiPass(p, false);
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
    // A through ball's runner owns the race: a defender only hunts a
    // loose pass he is genuinely favourite to reach first.
    const beatenToPass = loose && ball.intended && ball.intended.team !== p.team
      && Math.hypot(p.x - ball.x, p.y - ball.y)
        > Math.hypot(ball.intended.x - ball.x, ball.intended.y - ball.y) + 26;
    if ((defending || loose) && !beatenToPass && pressLayers[p.team][0] === p) {
      const target = ball.owner || ball;
      // Press on an arc that shows the carrier away from goal.
      const goalX = p.team === 0 ? PITCH.left : PITCH.right;
      const showSide = target.y < PITCH.centerY ? -1 : 1;
      moveToward(p, target.x + (goalX < target.x ? -14 : 14),
        target.y + (defending ? showSide * 16 : 0), speed * 1.05, dt);
      if (p.team === 1 && ball.owner && ball.owner.team === 0) {
        const d = Math.hypot(ball.owner.x - p.x, ball.owner.y - p.y);
        if (d < 40 && p.tackleCooldown <= 0) {
          p.tackleCooldown = 2.2;
          if (Math.random() < difficulty.tackle) actions.aiTackle(p);
        }
      }
      continue;
    }
    if (defending && pressLayers[p.team][1] === p) {
      // Cover shadow: goal-side of the carrier, screening the cutback lane.
      const carrier = ball.owner;
      const goalX = p.team === 0 ? PITCH.left : PITCH.right;
      moveToward(p, carrier.x + (goalX - carrier.x) * 0.22,
        carrier.y + (PITCH.centerY - carrier.y) * 0.35, speed * 0.98, dt);
      continue;
    }
    if (loose && ball.intended === p) {
      // Sprint onto the through ball's path, not just its current spot.
      const lead = 0.22;
      moveToward(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, speed * 1.14, dt);
      continue;
    }
    const t = supportTarget(state, p);
    moveToward(p, t.x, t.y, speed * 0.88, dt);
  }
}
