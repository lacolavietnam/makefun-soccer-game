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
// Harbor Cup run: three knockout rounds against stronger rivals each time.
// `boost` is added on top of the chosen difficulty, so a Legend cup final
// is the hardest match in the game and an Amateur quarter-final the gentlest.
// A drawn cup tie goes to golden-goal extra time, then a penalty shootout.
export const CUP_ROUNDS = [
  {
    label: 'QUARTER-FINAL', shortLabel: 'QF',
    opponent: {
      name: 'SUNSET GULLS', short: 'GULLS', shirt: '#f5b921', shirtDark: '#c77f0a',
      trim: '#fff8e6', shorts: '#26324a', attackDir: -1,
    },
    tagline: 'Dockside scrappers — quick, but they leave gaps.',
    boost: { aiSpeed: -8, aiReact: -0.1, tackle: -0.05, keeper: -3 },
  },
  {
    label: 'SEMI-FINAL', shortLabel: 'SF',
    opponent: {
      name: 'MIDNIGHT MARINERS', short: 'MARIN', shirt: '#4f6df5', shirtDark: '#2c3fa0',
      trim: '#dbe6ff', shorts: '#101a3a', attackDir: -1,
    },
    tagline: 'A drilled, pressing side that hunts in packs.',
    boost: { aiSpeed: 7, aiReact: 0.08, tackle: 0.06, keeper: 4 },
  },
  {
    label: 'FINAL', shortLabel: 'FINAL',
    opponent: {
      name: 'CORAL ROVERS', short: 'CORAL', shirt: '#ff6b57', shirtDark: '#d63d2c',
      trim: '#fff3e4', shorts: '#fff7ea', attackDir: -1,
    },
    tagline: 'The holders. Beat them and the Harbor Cup is yours.',
    boost: { aiSpeed: 15, aiReact: 0.16, tackle: 0.12, keeper: 8 },
  },
];
export const GOLDEN_GOAL_SECONDS = 45; // extra time before penalties decide
// Shared menu geometry: render.js draws these, main.js hit-tests clicks.
export const MENU_BUTTONS = [
  { id: 'cup', x: 340, y: 300, w: 600, h: 76, title: '🏆  HARBOR CUP RUN  (C)', sub: 'Quarter-final → Semi-final → Final · stronger rivals each round' },
  { id: 'single', x: 340, y: 390, w: 600, h: 76, title: '⚽  SINGLE MATCH  (S)', sub: 'Harbor Teals v Coral Rovers · one-off cup final' },
  { id: 'help', x: 340, y: 480, w: 600, h: 64, title: '❓  HOW TO PLAY  (H)', sub: 'Every key: through balls, curl shots, tackles and cards' },
];
export const DIFFICULTY_BUTTONS = [
  { key: 'amateur', x: 340, y: 576, w: 190, h: 46, label: '[1] AMATEUR' },
  { key: 'pro', x: 545, y: 576, w: 190, h: 46, label: '[2] PRO' },
  { key: 'legend', x: 750, y: 576, w: 190, h: 46, label: '[3] LEGEND' },
];
export const BRACKET_BUTTON = { x: 440, y: 626, w: 400, h: 58 };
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
