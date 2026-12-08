// Fully synthesised WebAudio: whistle, kicks, tackles and crowd swells.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }
  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, gain = 0.2, freq = 800, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(t);
  }
  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: () => muted,
    whistle(long = false) { tone(2350, long ? 0.7 : 0.28, 'square', 0.06); tone(2420, long ? 0.7 : 0.28, 'square', 0.04); },
    kick(power = 0.5) { tone(120 + power * 60, 0.12, 'sine', 0.35, 45); noise(0.06, 0.12, 500); },
    pass() { tone(150, 0.09, 'sine', 0.22, 60); },
    tackle() { noise(0.14, 0.22, 300); },
    post() { tone(880, 0.35, 'triangle', 0.18, 860); },
    save() { noise(0.2, 0.25, 900); tone(300, 0.18, 'triangle', 0.12, 180); },
    goal() {
      noise(1.6, 0.32, 1100); noise(1.2, 0.2, 700, 0.15);
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.11));
    },
    crowdOhh() { noise(0.7, 0.16, 600); },
    bounce() { tone(180, 0.08, 'sine', 0.14, 90); },
    ui() { tone(660, 0.08, 'triangle', 0.12); },
  };
}
