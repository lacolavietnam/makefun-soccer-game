// Squad creation, home positions and kick-off resets for both teams.
import { FORMATION, PITCH, pitchPoint } from './config.js';

export function createSquads() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((slot, i) => {
      const nx = team === 0 ? slot.x : 1 - slot.x;
      const home = pitchPoint(nx, slot.y);
      players.push({
        id: team * 6 + i, team, role: slot.role, number: slot.number,
        x: home.x, y: home.y, homeX: home.x, homeY: home.y,
        vx: 0, vy: 0, facing: team === 0 ? 0 : Math.PI,
        runPhase: Math.random() * Math.PI * 2, speedNow: 0,
        tackleCooldown: 0, decisionTimer: 0, celebrate: 0,
        dive: 0, diveDir: 0, // goalkeeper dive animation / extended reach
        yellows: 0, cardTimer: 0, sinBin: 0, // fouls: card flash + sin-bin
      });
    });
  }
  return players;
}

export function resetForKickoff(state, kickoffTeam) {
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.speedNow = 0;
    p.facing = p.team === 0 ? 0 : Math.PI;
    p.celebrate = 0; p.dive = 0; p.cardTimer = 0;
    // Yellows and sin-bin time carry over a kick-off, like a real match.
  }
  // The defending team must retreat from the centre circle at kick-off.
  for (const p of state.players) {
    if (p.team !== kickoffTeam) {
      p.x = p.team === 0
        ? Math.min(p.x, PITCH.centerX - 110)
        : Math.max(p.x, PITCH.centerX + 110);
    }
    p.tackleCooldown = 1.2;
  }
  const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
  taker.x = PITCH.centerX - (kickoffTeam === 0 ? 26 : -26);
  taker.y = PITCH.centerY;
  state.ball.x = PITCH.centerX; state.ball.y = PITCH.centerY;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.owner = taker; state.ball.lastTouch = kickoffTeam;
  state.ball.captureCooldown = 0; state.ball.intended = null; state.ball.curl = 0;
  if (kickoffTeam === 0) state.selectedId = taker.id;
  else state.selectedId = state.players.find((p) => p.team === 0 && p.role === 'MID').id;
}

export function nearestPlayer(players, point, filter = () => true) {
  let best = null; let bestD = Infinity;
  for (const p of players) {
    if (!filter(p)) continue;
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function separatePlayers(players, ballOwner = null) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i]; const b = players[j];
      if (a.sinBin > 0 || b.sinBin > 0) continue; // sin-binned: off the pitch
      const dx = b.x - a.x; const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = ((min - d) / d) * 0.5;
        // The ball carrier holds his ground; challengers bounce off him.
        if (a !== ballOwner) { a.x -= dx * push; a.y -= dy * push; }
        if (b !== ballOwner) { b.x += dx * push; b.y += dy * push; }
      }
    }
  }
}
