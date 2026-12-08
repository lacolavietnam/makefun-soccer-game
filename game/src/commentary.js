// Rotating match commentary ticker driven by real match events.
const LINES = {
  kickoff: ['We are under way under the harbor lanterns!', 'The Harbor Cup Final kicks off — the dockside is rocking!'],
  pass: ['Neat one-touch football.', 'They keep it moving, probing for a gap.', 'Crisp passing through midfield.'],
  shot: ['He lets fly!', 'Struck with real venom!', 'The shot is on its way…'],
  goalHome: ['GOAL! The Teals erupt — the lanterns are swinging!', 'GOAL for Harbor! What a finish in the final!'],
  goalAway: ['Goal for the visitors. Silence on the dockside.', 'They strike first blood — Harbor must respond.'],
  save: ['What a save! The keeper read it all the way!', 'Denied! Fingertips turn it away!'],
  post: ['Off the woodwork! Inches from glory!', 'It rattles the post and stays out!'],
  tackle: ['A crunching tackle wins it back!', 'Timed to perfection — possession changes hands.'],
  throwin: ['Out for a throw-in.', 'It rolls over the line; throw-in to come.'],
  corner: ['Corner kick — the big defenders come forward.', 'Deflected behind. Corner ball.'],
  goalkick: ['Goal kick. A moment to breathe.', 'Wide of the target — goal kick.'],
  half: ['Half-time under the harbor lanterns.', 'The teams turn around under the floodlights.'],
  fulltime: ['Full-time! The tie is decided under the lanterns!', 'The whistle goes — what a match that was!'],
  danger: ['Danger here — the crowd rises as one!', 'They are pouring forward now!', 'The lanterns sway — something is brewing!'],
  through: ['Threaded through the gap — what a pass!', 'A slide-rule ball in behind the defence!', 'He splits them open with the through ball!'],
  curl: ['He bends it toward the far corner!', 'Placed, curled, inch-perfect technique!'],
  foul: ['The whistle goes — that tackle was late. Free kick.', 'A foul stops the break. The referee reaches for a card…'],
  card: ['Yellow card shown under the lanterns.', 'Into the book he goes.'],
  sinbin: ['Second yellow! Off he goes to the sin-bin.', 'Two bookings — his team must survive a player down.'],
};
export function createCommentary() {
  let current = 'Welcome to Lantern League — pick a cup run or a single match.';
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
