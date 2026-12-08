// Lantern League — shared pitch geometry, teams and tuning constants.
export const VIEW = { width: 1280, height: 800 };
export const PITCH = {
  left: 92, right: 1188, top: 148, bottom: 692,
  centerX: 640, centerY: 420, goalTop: 356, goalBottom: 484, goalDepth: 34,
};
export const MATCH_SECONDS = 180; // three real minutes presented as 0'–90'
export const TEAMS = [
  { name: 'HARBOR TEALS', short: 'TEAL', shirt: '#0fb5a8', shirtDark: '#067a74', trim: '#eafffb', shorts: '#083b4c', attackDir: 1 },
  { name: 'CORAL ROVERS', short: 'CORAL', shirt: '#ff6b57', shirtDark: '#d63d2c', trim: '#fff3e4', shorts: '#fff7ea', attackDir: -1 },
];
export const DIFFICULTIES = {
  amateur: { label: 'AMATEUR', aiSpeed: 178, aiReact: 0.55, tackle: 0.16, keeper: 30 },
  pro: { label: 'PRO', aiSpeed: 198, aiReact: 0.78, tackle: 0.22, keeper: 34 },
  legend: { label: 'LEGEND', aiSpeed: 218, aiReact: 1.0, tackle: 0.42, keeper: 46 },
};
// 6v6 formation in normalised pitch coordinates for the left-hand team.
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.50, number: 1 },
  { role: 'DEF', x: 0.20, y: 0.24, number: 4 },
  { role: 'DEF', x: 0.20, y: 0.76, number: 5 },
  { role: 'MID', x: 0.38, y: 0.34, number: 8 },
  { role: 'MID', x: 0.38, y: 0.66, number: 10 },
  { role: 'FWD', x: 0.47, y: 0.50, number: 9 },
];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => a + (b - a) * t;
export function pitchPoint(nx, ny) {
  return {
    x: PITCH.left + nx * (PITCH.right - PITCH.left),
    y: PITCH.top + ny * (PITCH.bottom - PITCH.top),
  };
}
export function matchMinute(matchSeconds) {
  return Math.min(90, Math.floor((matchSeconds / MATCH_SECONDS) * 90));
}
export function goalMouthCenter() {
  return (PITCH.goalTop + PITCH.goalBottom) / 2;
}
