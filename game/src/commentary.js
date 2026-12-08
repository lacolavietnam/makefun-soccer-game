// Rotating match commentary ticker driven by real match events.
const LINES = {
  kickoff: ['We are under way under the harbor lanterns!', 'The Harbor Cup Final kicks off — the dockside is rocking!'],
  pass: ['Neat one-touch football.', 'They keep it moving, probing for a gap.', 'Crisp passing through midfield.'],
  shot: ['He lets fly!', 'Struck with real venom!', 'The shot is on its way…'],
  goalHome: ['GOAL! The Teals erupt — the lanterns are swinging!', 'GOAL for Harbor! What a finish in the final!'],
  goalAway: ['Goal for the Coral Rovers. Silence on the dockside.', 'The Rovers strike — Harbor must respond.'],
  save: ['What a save! The keeper read it all the way!', 'Denied! Fingertips turn it away!'],
  post: ['Off the woodwork! Inches from glory!', 'It rattles the post and stays out!'],
  tackle: ['A crunching tackle wins it back!', 'Timed to perfection — possession changes hands.'],
  throwin: ['Out for a throw-in.', 'It rolls over the line; throw-in to come.'],
  corner: ['Corner kick — the big defenders come forward.', 'Deflected behind. Corner ball.'],
  goalkick: ['Goal kick. A moment to breathe.', 'Wide of the target — goal kick.'],
  half: ['Half-time in the Harbor Cup Final.', 'The teams turn around under the floodlights.'],
  fulltime: ['Full-time! The Harbor Cup Final is decided!', 'The whistle goes — what a final that was!'],
  danger: ['Danger here — the crowd rises as one!', 'They are pouring forward now!', 'The lanterns sway — something is brewing!'],
};
export function createCommentary() {
  let current = 'Welcome to the Harbor Cup Final — Teals in teal, Rovers in coral.';
  let timer = 0;
  const counters = {};
  return {
    say(kind) {
      const pool = LINES[kind];
      if (!pool) return;
      counters[kind] = (counters[kind] || 0) + 1;
      current = pool[counters[kind] % pool.length];
      timer = 0;
    },
    set(text) { current = text; timer = 0; },
    update(dt) { timer += dt; },
    text: () => current,
  };
}
