// Sound for the ride, made in the browser with Web Audio: no recordings, so nothing to license.
// Two layers, each optional: the train (a low rumble and the 두쿵 두쿵 of the rail joints, both following
// the train's real speed) and music: slow, quiet piano pieces made here that never repeat exactly, or
// recorded piano pieces in the public domain (audio/, from Wikimedia Commons).
// Off by default: riders often have their own music on.
window.MadangSound = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, trainBus, musicBus, rumbleGain, rumbleLp, verb;
  const want = { train: false, music: 'none' };   // music: none | synth | tracks

  function build() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    trainBus = ctx.createGain(); trainBus.gain.value = 0; trainBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);

    // a small room for the piano: a convolver fed with noise that dies away
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    verb.connect(wet); wet.connect(musicBus);

    // the rumble: brown noise, low-passed, as loud as the train is fast
    const nlen = ctx.sampleRate * 4, nb = ctx.createBuffer(1, nlen, ctx.sampleRate), nd = nb.getChannelData(0);
    let v = 0;
    for (let i = 0; i < nlen; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = v * 3.5; }
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    rumbleLp = ctx.createBiquadFilter(); rumbleLp.type = 'lowpass'; rumbleLp.frequency.value = 160;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    src.connect(rumbleLp); rumbleLp.connect(rumbleGain); rumbleGain.connect(trainBus);
    src.start();
    noise = nb;
    return true;
  }
  let noise;

  // ---- the train ----
  // world px along the track: a joint every JOINT, the two axles of a bogie AXLE apart, and the next car's
  // bogie BOGIE behind: 두쿵 ... 두쿵, then the joint again
  // spaced wide on purpose: about one 두쿵 두쿵 every 5 s at speed, so it stays a rhythm and never a rattle
  const JOINT = 300, AXLE = 14, BOGIE = 66;
  let travelled = 0, nextJoint = JOINT;
  function thump(t, amp, bridge) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(bridge ? 95 : 78, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (bridge ? 0.32 : 0.22));
    o.connect(g); g.connect(trainBus);
    o.start(t); o.stop(t + 0.4);
    // the steel in it: a short tick of noise
    const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
    n.buffer = noise;
    bp.type = 'bandpass'; bp.frequency.value = bridge ? 480 : 620; bp.Q.value = bridge ? 4 : 1.4;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(amp * 0.22, t + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + (bridge ? 0.16 : 0.06));
    n.connect(bp); bp.connect(ng); ng.connect(trainBus);
    n.start(t, Math.random() * 3); n.stop(t + 0.2);
  }
  // called every frame with the train's speed in world px a second, its share of top speed, and whether
  // it is on a bridge (where the rails ring hollower)
  function update(dt, vel, share, bridge) {
    if (!ctx || !want.train) return;
    const now = ctx.currentTime;
    rumbleGain.gain.setTargetAtTime(0.015 + 0.2 * share, now, 0.3);
    rumbleLp.frequency.setTargetAtTime((bridge ? 240 : 150) + 120 * share, now, 0.4);
    travelled += vel * dt;
    if (travelled < nextJoint) return;
    nextJoint = travelled + JOINT;
    if (share < 0.12) return;
    const amp = 0.08 + 0.2 * share, v = Math.max(vel, 1);
    const axle = Math.min(0.3, Math.max(0.08, AXLE / v)), bogie = BOGIE / v;
    const t = now + 0.02;
    thump(t, amp * 0.7, bridge);
    thump(t + axle, amp, bridge);
    thump(t + bogie, amp * 0.7, bridge);
    thump(t + bogie + axle, amp, bridge);
  }

  // ---- the piano ----
  // four short pieces made here, all slow and quiet, each played twice through its chords with notes
  // that change every time, then a breath of silence and another piece (never the same one twice in a row)
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function note(m, t, vel, len) {
    const f = hz(m), out = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900 + 2600 * vel, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + len * 0.6);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.1 * vel, t + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0001, t + len);
    lp.connect(out); out.connect(musicBus); out.connect(verb);
    // a warm body (sine and a quieter triangle a hair apart) and a bell-like tine that fades first
    const parts = [['sine', 1, 1, 1], ['triangle', 1.002, 0.35, 1], ['sine', 2, 0.18, 0.35], ['sine', 3, 0.05, 0.2]];
    for (const [type, mul, lvl, dur] of parts) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f * mul;
      g.gain.setValueAtTime(lvl, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * dur);
      o.connect(g); g.connect(lp);
      o.start(t); o.stop(t + len * dur + 0.05);
    }
  }
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  // tune notes a half step from a chord note would rub: leave those out
  const fits = (tune, chord) => tune.filter((m) => !chord.some((c) => { const d = (((m - c) % 12) + 12) % 12; return d === 1 || d === 11; }));
  // a tune that walks rather than leaps: the next note within a third of the last when it can be
  let last = null;
  function step(ok) {
    const near = last == null ? [] : ok.filter((m) => m !== last && Math.abs(m - last) <= 4);
    return (last = rnd(near.length ? near : ok));
  }

  const PIECES = [
    { // F major, 60 bpm, one chord a bar, rolled; a few pentatonic notes above it
      bar: 4,
      chords: [
        [53, 57, 60, 64],      // Fmaj7
        [52, 55, 59, 62],      // Em7
        [50, 53, 57, 60, 64],  // Dm9
        [46, 53, 57, 60],      // Bbmaj7 (add 9 on top)
        [45, 52, 55, 60],      // Am7
        [50, 53, 57, 60],      // Dm7
        [43, 50, 53, 58],      // Gm7
        [48, 53, 55, 58, 62],  // C9sus
      ],
      tune: [65, 67, 69, 72, 74, 77, 79, 81],
      play(t, chord, ok) {
        note(chord[0] - 12, t, 0.5, 5);
        chord.forEach((m, i) => note(m, t + 0.05 + i * 0.07 + Math.random() * 0.02, 0.32 + Math.random() * 0.08, 4.5));
        const count = rnd([0, 1, 2, 2, 3]);
        const beats = [1, 1.5, 2, 2.5, 3].sort(() => Math.random() - 0.5).slice(0, count).sort();
        beats.forEach((b) => note(rnd(ok), t + b, 0.4 + Math.random() * 0.15, 3.2));
      },
    },
    { // D major, a slow waltz: the bass on one, the chord softly on two and three, a tune that walks
      bar: 4.5,
      chords: [
        [50, 57, 61, 66],      // Dmaj7
        [47, 54, 57, 61],      // Bm9
        [43, 54, 59, 62],      // Gmaj7
        [52, 55, 59, 62],      // Em7
        [54, 57, 61, 64],      // F#m7
        [47, 54, 57, 62],      // Bm7
        [43, 54, 57, 59, 62],  // Gmaj9
        [45, 52, 55, 62],      // A7sus4
      ],
      tune: [66, 69, 71, 73, 74, 76, 78, 81],
      play(t, chord, ok) {
        note(chord[0] - 12, t, 0.48, 5.5);
        const up = chord.slice(1);
        up.forEach((m, i) => note(m, t + 1.5 + i * 0.03, 0.24 + Math.random() * 0.05, 2.6));
        up.forEach((m, i) => note(m, t + 3 + i * 0.03, 0.2 + Math.random() * 0.05, 2.6));
        const count = rnd([1, 1, 2, 2, 0]);
        const beats = count === 2 ? rnd([[0, 3], [0, 2.25], [1.5, 3]]) : count ? [rnd([0, 1.5])] : [];
        beats.forEach((b) => note(step(ok), t + b + 0.02, 0.4 + Math.random() * 0.12, 4));
      },
    },
    { // E-flat major, broken chords rising and falling in slow eighths, now and then a high note over them
      bar: 4,
      chords: [
        [51, 55, 58, 62],      // Ebmaj7
        [48, 55, 58, 62],      // Cm9
        [44, 51, 55, 60],      // Abmaj7
        [46, 53, 56, 60],      // Bb9sus
        [43, 53, 58, 62],      // Gm7
        [48, 55, 58, 63],      // Cm7
        [44, 51, 55, 58, 60],  // Abmaj9
        [46, 53, 55, 62],      // Bb6
      ],
      tune: [65, 67, 70, 72, 75, 77, 79],
      play(t, chord, ok) {
        note(chord[0] - 12, t, 0.42, 4.8);
        const up = [...chord.slice(1), chord[1] + 12];
        const run = [chord[0], ...up, ...up.slice(0, -1).reverse()].slice(0, 8);
        run.forEach((m, i) => note(m, t + i * 0.5 + Math.random() * 0.03, (i % 4 ? 0.2 : 0.27) + Math.random() * 0.05, 2.4));
        if (Math.random() < 0.45) note(step(ok), t + rnd([0, 2]) + 0.01, 0.36 + Math.random() * 0.1, 3.6);
      },
    },
    { // G major, slower still: plain held chords with the tune on top, every fourth bar only a breath
      bar: 5,
      chords: [
        [43, 50, 57, 59],      // Gadd9
        [48, 52, 55, 59],      // Cmaj7
        [52, 55, 59, 62],      // Em7
        [48, 55, 62, 64],      // Cadd9
        [45, 52, 55, 60],      // Am7
        [50, 55, 57, 62],      // Dsus4
        [47, 54, 57, 62],      // Bm7
        [50, 54, 57, 62],      // D
      ],
      tune: [67, 69, 71, 74, 76, 79, 81],
      play(t, chord, ok, n) {
        note(chord[0] - 12, t, 0.45, 6);
        if (n % 4 === 3) { note(step(ok), t + 0.4, 0.34, 4.5); return; }
        chord.forEach((m, i) => note(m, t + i * 0.012, 0.26 + Math.random() * 0.05, 5.2));
        note(step(ok), t + 0.02, 0.38 + Math.random() * 0.08, 4.4);
        if (Math.random() < 0.6) note(step(ok), t + 2.5, 0.32 + Math.random() * 0.08, 3.6);
      },
    },
  ];
  const PASSES = 2, REST = 2.5;
  let piece = Math.floor(Math.random() * PIECES.length), bar = 0, nextBar = 0, ticker = null;
  function playBar(t) {
    const p = PIECES[piece], chord = p.chords[bar % p.chords.length];
    p.play(t, chord, fits(p.tune, chord), bar);
    bar++;
    if (bar < p.chords.length * PASSES) return p.bar;
    // done: a breath, then another piece
    bar = 0; last = null;
    piece = (piece + 1 + Math.floor(Math.random() * (PIECES.length - 1))) % PIECES.length;
    return p.bar + REST;
  }
  function schedule() {
    if (want.music !== 'synth') return;
    while (nextBar < ctx.currentTime + 1.5) nextBar += playBar(nextBar);
  }

  // ---- recorded pieces, played in turn through the same mixer so they fade like the rest ----
  const TRACKS = [
    { src: 'audio/gymnopedie-1.m4a', title: '짐노페디 1번', by: '에릭 사티', player: 'Robin Alciatore' },
    { src: 'audio/traumerei.m4a', title: '트로이메라이', by: '로베르트 슈만', player: 'Musopen' },
    { src: 'audio/clair-de-lune.m4a', title: '달빛', by: '클로드 드뷔시', player: 'Laurens Goedhart' },
  ];
  let el = null, elGain, trackIx = Math.floor(Math.random() * TRACKS.length);
  const listeners = new Set();
  function tell() { listeners.forEach((f) => f(nowPlaying())); }
  function nowPlaying() { return want.music === 'tracks' ? TRACKS[trackIx] : null; }
  function playTracks() {
    if (!el) {
      el = new Audio(); el.preload = 'auto';
      const node = ctx.createMediaElementSource(el);
      elGain = ctx.createGain(); elGain.gain.value = 0;
      node.connect(elGain); elGain.connect(master);
      el.addEventListener('ended', () => { trackIx = (trackIx + 1) % TRACKS.length; el.src = TRACKS[trackIx].src; el.play().catch(() => {}); tell(); });
    }
    if (!el.src) el.src = TRACKS[trackIx].src;
    el.play().catch(() => {});
    elGain.gain.setTargetAtTime(0.75, ctx.currentTime, 0.6);
  }
  function stopTracks() {
    if (!el) return;
    elGain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => { if (want.music !== 'tracks') el.pause(); }, 1500);
  }

  // ---- switching: set({ train, music }) with either part ----
  function set(next) {
    Object.assign(want, next);
    const on = want.train || want.music !== 'none';
    if (!on && !ctx) return tell();
    if (!build()) return tell();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(0.8, now, 0.1);
    trainBus.gain.setTargetAtTime(want.train ? 1 : 0, now, 0.4);
    musicBus.gain.setTargetAtTime(want.music === 'synth' ? 0.9 : 0, now, 0.6);
    if (want.music === 'synth' && !ticker) {
      nextBar = Math.max(nextBar, now + 0.15);
      schedule();
      ticker = setInterval(schedule, 250);
    }
    if (want.music !== 'synth' && ticker) { clearInterval(ticker); ticker = null; }
    if (want.music === 'tracks') playTracks(); else stopTracks();
    tell();
  }
  // getting off: everything fades with the send-off
  function fadeOut(sec) {
    if (!ctx) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, sec / 4);
  }
  // a hidden tab stays quiet; coming back picks up where it was
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (el) el.pause(); }
    else if (want.train || want.music !== 'none') { ctx.resume(); if (want.music === 'tracks') el?.play().catch(() => {}); }
  });

  return {
    set, update, fadeOut, supported: !!AC,
    get state() { return { ...want }; },
    onTrack(f) { listeners.add(f); f(nowPlaying()); },
  };
})();
