/* 오늘의 지하철 · the train
   Two cars and a one-tile gangway on a 59 x 18 tile world, the cars running edge to edge. The train runs a loop: pull away, cruise through the
   tunnel, brake into a station, open the doors, close them, go. Layers, back to front:
     1. scenery   (tunnel or platform, moves with the train, painted every frame)
     2. car       (floor, benches, walls, windows: painted once, offscreen)
     3. doors     (slide open at a station)
     4. people    (you and the other passengers, sorted by their feet)
     5. overhead  (strap bars and rings, painted once, drawn over heads)
     6. name tag and speech bubble */
(() => {
  const T = 32;
  const COLS = 59;
  const ROWS = 18;
  const W = COLS * T;
  const H = ROWS * T;
  const SPEED = 130;
  const PX = 2; // sprite pixel size
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const $ = (s) => document.querySelector(s);
  const stage = $('#stage');
  const canvas = $('#map');
  const ctx = canvas.getContext('2d');
  if (!ctx) { $('#loading').hidden = true; $('#error').hidden = false; return; }

  // ---- colours from the CSS tokens ----
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim();
  // C.subSeatHi reads --sub-seat-hi, C.npcHair1 reads --npc-hair-1; each lookup is cached
  const cache = new Map();
  const C = new Proxy({}, { get: (_, k) => {
    if (!cache.has(k)) cache.set(k, v('--' + String(k).replace(/([a-z])([A-Z])/g, '$1-$2').replace(/([a-zA-Z])(\d)/g, '$1-$2').toLowerCase()));
    return cache.get(k);
  } });
  const FONT = v('--font-body');
  const MONO = v('--font-outlier');

  // ---- the floor plan (tiles) ----
  const CAR_TOP = 4;            // wall row
  const CAR_BOT = 13;           // wall row
  const CARS = [0, 30];         // x of each car's front end wall; a car is 29 tiles, end wall to end wall
  const GANG = 29;              // the one tile of gangway between the two cars
  const DOOR_OFFSETS = [3, 10, 17, 24];
  const doorsX = CARS.flatMap((cx) => DOOR_OFFSETS.map((o) => cx + o)); // each door is 2 tiles wide
  const segments = (cx) => [
    { x: cx + 1, w: 2, priority: true },
    { x: cx + 5, w: 5 }, { x: cx + 12, w: 5 }, { x: cx + 19, w: 5 },
    { x: cx + 26, w: 2, priority: true },
  ];
  const benches = CARS.flatMap((cx) => segments(cx).flatMap((s) => [{ ...s, y: CAR_TOP + 1, side: 'top' }, { ...s, y: CAR_BOT - 1, side: 'bottom' }]));

  const rect = (x, y, w, h) => ({ x: x * T, y: y * T, w: w * T, h: h * T });
  const solids = [];
  CARS.forEach((cx, i) => {
    solids.push(rect(cx, CAR_TOP, 29, 1), rect(cx, CAR_BOT, 29, 1));          // side walls, doors included
    if (i === 0) solids.push(rect(cx, CAR_TOP, 1, 10));                      // the train's front
    else solids.push(rect(cx, CAR_TOP, 1, 4), rect(cx, 10, 1, 4));           // gangway opening at rows 8 and 9
    if (i === 1) solids.push(rect(cx + 28, CAR_TOP, 1, 10));                 // the train's back
    else solids.push(rect(cx + 28, CAR_TOP, 1, 4), rect(cx + 28, 10, 1, 4));
  });
  solids.push(rect(GANG, 7, 1, 1), rect(GANG, 10, 1, 1));                    // gangway bellows
  benches.forEach((b) => solids.push(rect(b.x, b.y, b.w, 1)));

  const zones = [
    ...CARS.flatMap((cx) => [[cx + 1, 5], [cx + 1, 11], [cx + 26, 5], [cx + 26, 11]].map(([x, y]) => ({ name: '노약자석', note: '', r: [x, y, 2, 2] }))),
    { name: '연결 통로', note: '', r: [GANG, 7, 1, 4] },
    { name: '1호차', note: '1호차', r: [CARS[0] + 1, 5, 27, 8] },
    { name: '2호차', note: '2호차', r: [CARS[1] + 1, 5, 27, 8] },
  ];
  const SPAWN = { x: (CARS[0] + 13) * T, y: 9 * T };

  // seats: one per bench tile; the top bench faces down, the bottom bench faces up
  const seats = benches.flatMap((b) => Array.from({ length: b.w }, (_, i) => ({
    x: (b.x + i + 0.5) * T,
    y: b.side === 'top' ? b.y * T + 30 : b.y * T + 22,
    face: b.side === 'top' ? 'down' : 'up',
    stand: b.side === 'top' ? (b.y + 1) * T + 14 : b.y * T - 4,
  })));

  // ---- sprites: 16 x 24 pixel people, mirrored halves for front and back ----
  const mirror = (s) => [...s].reverse().join('');
  const sym = (left) => left + mirror(left);
  const FRONT = ['......oo', '....oohh', '...ohhHh', '..ohhhHh', '..ohhhhh', '..ohhhhh', '..ohhsss', '..ohssss', '..ossess', '..osssss', '..oSssss', '...oSsss', '.....oSs', '...occcc', '..occccc', '..oCcccc', '..oCcccc', '..osCccc', '...opppp', '...oppPp'];
  const BACK = ['......oo', '....oohh', '...ohhHh', '..ohhhHh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..oshhhh', '...ohhhh', '.....oSs', '...occcc', '..ocbbbb', '..ocbbbb', '..ocbbbb', '..oscbbb', '...opppp', '...oppPp'];
  const LEG = { stand: ['...oppo.', '...oppo.', '...okko.', '...oooo.'], lift: ['...oppo.', '...okko.', '...oooo.', '........'] };
  const SIDE = ['......oooo......', '.....ohhhhoo....', '....ohhHHhhho...', '...ohhhhhhhhho..', '...ohhhhhhhhho..', '...osssshhhhho..', '...ossssshhhho..', '...osesssshhho..', '...ossssssshho..', '....osssssssho..', '.....oSsssooo...', '......oSso......', '.....occcco.....', '....occcccco....', '....occCcbbo....', '....oscCcbbo....', '....oscccbbo....', '.....oppppo.....', '.....oppppo.....', '.....opPppo.....'];
  const SIDE_LEGS = [
    ['.....oppppo.....', '.....oppppo.....', '....okkkko......', '....ooooo.......'],
    ['....opp.oppo....', '...opp...opo....', '..okko...oko....', '..ooo....ooo....'],
    ['.....oppppo.....', '.....opppo......', '.....okkko......', '.....oooo.......'],
    ['....oppo.opp....', '....opo...opp...', '....oko...okko..', '....ooo....ooo..'],
  ];
  const SIT_FRONT = ['..oppppp', '..opppPp', '...okko.', '...oooo.'];
  const SIT_BACK = ['..oppppp', '..oooooo'];

  function rowsFor(dir, frame, sitting) {
    if (sitting) {
      const top = dir === 'up' ? BACK : FRONT;
      return [...top.slice(0, 18), ...(dir === 'up' ? SIT_BACK : SIT_FRONT)].map(sym);
    }
    if (dir === 'left' || dir === 'right') {
      const rows = [...SIDE, ...SIDE_LEGS[frame]];
      return dir === 'right' ? rows.map(mirror) : rows;
    }
    const top = (dir === 'up' ? BACK : FRONT).map(sym);
    const l = frame === 1 ? LEG.lift : LEG.stand;
    const r = frame === 3 ? LEG.lift : LEG.stand;
    return [...top, ...l.map((row, i) => row + mirror(r[i]))];
  }

  function paletteOf(p) {
    return { o: C.avatarLine, e: C.avatarEye, s: C.avatarSkin, S: C.avatarSkinShade, h: p.hair, H: p.hairHi || p.hair, c: p.shirt, C: p.shirtShade || p.shirt, b: p.bag || p.shirtShade || p.shirt, p: p.pants, P: p.pantsShade || p.pants, k: C.avatarShoe };
  }
  function paint(rows, pal, phone) {
    const f = document.createElement('canvas');
    f.width = 16 * PX; f.height = rows.length * PX;
    const g = f.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x * PX, y * PX, PX, PX); }
    }));
    if (phone) { g.fillStyle = C.npcPhone; g.fillRect(6 * PX, 15 * PX, 4 * PX, 3 * PX); g.fillStyle = C.subGlassHi; g.fillRect(7 * PX, 15 * PX, 2 * PX, PX); }
    return f;
  }
  function spriteSet(p) {
    const pal = paletteOf(p);
    const set = { walk: {}, sit: {} };
    ['down', 'up', 'left', 'right'].forEach((d) => { set.walk[d] = [0, 1, 2, 3].map((f) => paint(rowsFor(d, f, false), pal)); });
    ['down', 'up'].forEach((d) => { set.sit[d] = paint(rowsFor(d, 0, true), pal, p.phone && d === 'down'); });
    return set;
  }

  // ---- people ----
  const me = {
    x: SPAWN.x, y: SPAWN.y, dir: 'down', moving: false, walkT: 0, seat: null, target: null, bubble: null,
    name: (localStorage.getItem('subway:name') || '나').slice(0, 10),
    sprites: spriteSet({ hair: C.avatarHair, hairHi: C.avatarHairHi, shirt: C.avatarShirt, shirtShade: C.avatarShirtShade, pants: C.avatarPants, pantsShade: C.avatarPantsShade, bag: C.avatarBag }),
  };
  const looks = () => [
    { hair: C.npcHair1, shirt: C.npcShirt3, pants: C.npcPants2, phone: true },
    { hair: C.npcHair2, shirt: C.npcShirt2, pants: C.npcPants1 },
    { hair: C.npcHair3, shirt: C.npcShirt1, pants: C.npcPants2, phone: true },
    { hair: C.npcHair1, shirt: C.npcShirt4, pants: C.npcPants1 },
    { hair: C.subPole, shirt: C.npcShirt1, pants: C.npcPants2 },
  ];
  const lookSets = looks().map(spriteSet);
  // A phone can run this before the token sheet lands: re-read the colours and repaint every person in place.
  function repaintPeople() {
    cache.clear();
    Object.assign(me.sprites, spriteSet({ hair: C.avatarHair, hairHi: C.avatarHairHi, shirt: C.avatarShirt, shirtShade: C.avatarShirtShade, pants: C.avatarPants, pantsShade: C.avatarPantsShade, bag: C.avatarBag }));
    looks().forEach((l, i) => Object.assign(lookSets[i], spriteSet(l)));
  }
  const npcs = [];
  // [tile from the car's front wall, side, look] for car 1, then car 2
  [[5, 'top', 0, 0], [7, 'top', 1, 0], [13, 'top', 3, 0], [20, 'bottom', 3, 0], [26, 'bottom', 4, 0], [10, 'top', 0, 1], [18, 'top', 1, 1], [6, 'bottom', 1, 1], [15, 'bottom', 3, 1], [24, 'bottom', 1, 1]]
    .map(([o, side, look, c]) => [CARS[c] + o, side, look])
    .forEach(([tx, side, look]) => {
      const s = seats.find((q) => Math.abs(q.x - (tx + 0.5) * T) < 1 && q.face === (side === 'top' ? 'down' : 'up'));
      if (s) { s.taken = true; npcs.push({ x: s.x, y: s.y, sit: true, dir: s.face, set: lookSets[look] }); }
    });
  // nobody stands in the aisle: people never block each other (riders will pass through one another, as in ZEP)

  // ---- the train: a loop of pull away, cruise, brake, dwell ----
  // px per second at the railing, kept gentle so the window never makes anyone dizzy; the city moves far slower.
  // 60 is one world pixel per frame at 60 Hz (half a pixel at 120 Hz): every frame steps the same, so no judder.
  const VMAX = 60;
  const TA = 4, TB = 5, TD = 20; // pull away, brake, dwell (seconds)
  // Seoul Line 2's loop from lines.js; ?dir=outer rides the outer circle (외선순환), the same list backwards
  const params = new URLSearchParams(location.search);
  const LINE = window.MADANG_LINES.line2;
  const DIR = params.get('dir') === 'outer' ? 'outer' : 'inner';
  const STATIONS = DIR === 'inner' ? LINE.stations : [...LINE.stations].reverse();
  const RIVER = new Set(LINE.river[DIR]);
  const RUN = LINE.run;
  const N = STATIONS.length;
  const mod = (k) => ((k % N) + N) % N;
  // segment i runs from station i to i+1: its running time, its length on the track, where it starts
  // run[x] is the inner-circle time into x; the outer circle meets the same gap from the other side
  const SEG = STATIONS.map((st, i) => (DIR === 'inner' ? RUN[STATIONS[mod(i + 1)]] : RUN[st]));
  const SEG_D = SEG.map((t) => VMAX * (t - TA / 2 - TB / 2));
  const POS = [], TSTART = [];
  SEG.forEach((t, i) => { POS.push(i ? POS[i - 1] + SEG_D[i - 1] : 0); TSTART.push(i ? TSTART[i - 1] + SEG[i - 1] + TD : 0); });
  const LOOP_D = POS[N - 1] + SEG_D[N - 1], LOOP_T = TSTART[N - 1] + SEG[N - 1] + TD;
  const stationTrack = (k) => Math.floor(k / N) * LOOP_D + POS[mod(k)];
  // which segment a track position falls in (absolute index, laps included) and how far along it
  function segAt(q) {
    const lap = Math.floor(q / LOOP_D), r = q - lap * LOOP_D;
    let i = N - 1;
    while (i > 0 && POS[i] > r) i--;
    return { k: lap * N + i, u: (r - POS[i]) / SEG_D[i] };
  }
  // ?from=강변 starts the ride standing at that station; 당산 by default, the bridge is next
  const fromIdx = STATIONS.indexOf(params.get('from'));
  const arriveSeg = mod((fromIdx < 0 ? 1 : fromIdx) - 1);
  const train = { clock: TSTART[arriveSeg] + SEG[arriveSeg] + 1.2 };

  function trainState() {
    const lap = Math.floor(train.clock / LOOP_T), r = train.clock - lap * LOOP_T;
    let i = N - 1;
    while (i > 0 && TSTART[i] > r) i--;
    const n = lap * N + i, t = r - TSTART[i], TC = SEG[i] - TA - TB, D = SEG_D[i];
    let x, vel, phase;
    if (t < TA) { vel = VMAX * t / TA; x = 0.5 * VMAX * t * t / TA; phase = 'depart'; }
    else if (t < TA + TC) { vel = VMAX; x = 0.5 * VMAX * TA + VMAX * (t - TA); phase = 'run'; }
    else if (t < TA + TC + TB) { const u = t - TA - TC; vel = VMAX * (1 - u / TB); x = 0.5 * VMAX * TA + VMAX * TC + VMAX * u - 0.5 * VMAX * u * u / TB; phase = 'brake'; }
    else { vel = 0; x = D; phase = 'dwell'; }
    const dwellT = t - (TA + TC + TB);
    let doors = 0;
    if (phase === 'dwell') doors = Math.max(0, Math.min(1, dwellT - 1, TD - 1.2 - dwellT));
    return { n, t, track: stationTrack(n) + x, vel, phase, doors, dwellT, at: mod(n + 1), left: Math.max(0, SEG[i] - t) };
  }

  // ---- paint the car once ----
  const car = document.createElement('canvas');
  car.width = W; car.height = H;
  const overhead = document.createElement('canvas');
  overhead.width = W; overhead.height = H;

  function paintCar() {
    const g = car.getContext('2d');
    CARS.forEach((cx) => {
      const x0 = (cx + 1) * T, x1 = (cx + 28) * T;
      const y0 = (CAR_TOP + 1) * T, y1 = CAR_BOT * T;
      // floor with an anti-slip dot grid and a lit aisle
      g.fillStyle = C.subFloor; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = C.subFloorDot;
      for (let y = y0 + 4; y < y1; y += 8) for (let x = x0 + 4 + ((y / 8) % 2) * 4; x < x1; x += 8) g.fillRect(x, y, 2, 2);
      g.fillStyle = C.subFloorLight; g.fillRect(x0, 8.35 * T, x1 - x0, 1.3 * T);
      // the yellow zone in front of every door
      DOOR_OFFSETS.forEach((o) => {
        const dx = (cx + o) * T;
        g.fillStyle = C.subDoorZone;
        g.fillRect(dx - 6, y0, 2 * T + 12, 14);
        g.fillRect(dx - 6, y1 - 14, 2 * T + 12, 14);
      });
    });
    // gangway: a ribbed, darker floor
    g.fillStyle = C.subGangway; g.fillRect(GANG * T - 4, 8 * T, T + 8, 2 * T);
    g.fillStyle = C.subWallDark;
    for (let x = GANG * T; x < (GANG + 1) * T; x += 6) g.fillRect(x, 8 * T, 2, 2 * T);
    g.fillStyle = C.subWallDark; g.fillRect(GANG * T, CAR_TOP * T, T, 4 * T); g.fillRect(GANG * T, 10 * T, T, 4 * T);

    // benches: cushions per seat, a highlight on the side you sit on, a shadow on the aisle
    benches.forEach((b) => {
      const bx = b.x * T, by = b.y * T, bw = b.w * T;
      const base = b.priority ? C.subPriorityDark : C.subSeatDark;
      const top = b.priority ? C.subPriority : C.subSeat;
      const hi = b.priority ? C.subPriorityHi : C.subSeatHi;
      g.fillStyle = base; g.fillRect(bx, by, bw, T);
      for (let i = 0; i < b.w; i++) {
        const sx = bx + i * T + 2;
        g.fillStyle = top; g.fillRect(sx, by + 3, T - 4, T - 6);
        g.fillStyle = hi;
        if (b.side === 'top') g.fillRect(sx + 2, by + 5, T - 8, 5); else g.fillRect(sx + 2, by + T - 10, T - 8, 5);
      }
      g.fillStyle = C.subShade;
      if (b.side === 'top') g.fillRect(bx, by + T, bw, 6); else g.fillRect(bx, by - 6, bw, 6);
      // armrests between segments
      g.fillStyle = C.subPoleDark;
      g.fillRect(bx - 2, by + 2, 3, T - 4); g.fillRect(bx + bw - 1, by + 2, 3, T - 4);
    });

    // walls with windows over the benches and frames around the doors
    CARS.forEach((cx, i) => {
      [CAR_TOP, CAR_BOT].forEach((row) => {
        const y = row * T;
        g.fillStyle = C.subWall; g.fillRect(cx * T, y + 6, 29 * T, T - 12);
        g.fillStyle = C.subWallEdge;
        g.fillRect(cx * T, row === CAR_TOP ? y + T - 8 : y + 6, 29 * T, 2);
        g.fillRect(cx * T, row === CAR_TOP ? y + 6 : y + T - 8, 29 * T, 2);
        segments(cx).forEach((s) => {
          const wx = s.x * T + 6, ww = s.w * T - 12;
          g.fillStyle = C.subGlass; g.fillRect(wx, y + 11, ww, T - 22);
          g.fillStyle = C.subGlassHi;
          for (let k = wx + 10; k < wx + ww - 12; k += 46) { g.fillRect(k, y + 11, 8, T - 22); }
        });
        // door openings stay clear so the doors and the platform show through
        DOOR_OFFSETS.forEach((o) => { g.clearRect((cx + o) * T, y, 2 * T, T); g.fillStyle = C.subDoorEdge; g.fillRect((cx + o) * T - 3, y + 2, 3, T - 4); g.fillRect((cx + o + 2) * T, y + 2, 3, T - 4); });
      });
      // end walls
      g.fillStyle = C.subWallEdge;
      const ends = [cx, cx + 28];
      ends.forEach((ex) => {
        const front = (i === 0 && ex === cx) || (i === 1 && ex === cx + 28);
        g.fillRect(ex * T + 8, CAR_TOP * T + 6, T - 16, 10 * T - 12);
        if (!front) g.clearRect(ex * T, 8 * T, T, 2 * T);
      });
      // car number on the floor near its middle door
      g.fillStyle = C.subWallEdge; g.font = `700 14px ${FONT}`; g.textBaseline = 'middle';
      g.fillText(`${i + 1}호차`, (cx + 13.6) * T, 8.95 * T);
    });


    // overhead: strap bars over the benches and a ring per seat
    const o = overhead.getContext('2d');
    CARS.forEach((cx) => [CAR_TOP + 1.85, CAR_BOT - 0.85].forEach((row) => {
      const y = row * T;
      o.fillStyle = C.subPoleDark; o.fillRect((cx + 1) * T, y - 1, 27 * T, 3);
      for (let tx = cx + 1; tx < cx + 28; tx++) {
        if (DOOR_OFFSETS.some((d) => tx === cx + d || tx === cx + d + 1)) continue;
        o.strokeStyle = C.subPoleDark; o.lineWidth = 3;
        o.beginPath(); o.ellipse((tx + 0.5) * T, y + 7, 6, 5, 0, 0, Math.PI * 2); o.stroke();
        o.strokeStyle = C.subStrap; o.lineWidth = 2;
        o.beginPath(); o.ellipse((tx + 0.5) * T, y + 7, 6, 5, 0, 0, Math.PI * 2); o.stroke();
      }
    }));
  }

  // ---- scenery, in world coordinates, every frame ----
  // ---- the view from the bridge ----
  // Side-on layers beyond the car's walls, each moving at its own share of the train's speed:
  // sky (fixed) · Namsan and N Seoul Tower (0.02) · the city and 63 Building (0.05) · a far bridge (0.1)
  // · ripples (0.3) · the railing beside the track (1).
  const PHASES = { morning: '아침', day: '낮', evening: '노을', night: '밤' };
  const sky = { phase: 'day', manual: null };
  const weather = { snow: false };
  const P = (k) => C[`sky${sky.phase[0].toUpperCase()}${sky.phase.slice(1)}${k}`];

  function seoulTime() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const h = Number(parts.find((x) => x.type === 'hour').value), m = parts.find((x) => x.type === 'minute').value;
    return { h, label: `${String(h).padStart(2, '0')}:${m}` };
  }
  const phaseOf = (h) => (h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'evening' : 'night');

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const CITY_W = 1500, FAR_W = 1800, RIPPLE_W = 900, STAR_W = 1400;
  const city = (() => {
    const r = rng(63), out = [];
    for (let x = 0; x < CITY_W;) {
      const w = 18 + Math.floor(r() * 30), h = 18 + Math.floor(r() * 46), alt = r() < 0.5;
      const lit = Array.from({ length: Math.floor(w / 6) * Math.floor(h / 7) }, () => r());
      if (x > 450 && x < 520) { x = 522; continue; } // room for 63 Building
      out.push({ x, w, h, alt, lit });
      x += w + Math.floor(r() * 4);
    }
    return out;
  })();
  const farBlocks = (() => { const r = rng(9), out = []; for (let x = 0; x < FAR_W; x += 14 + Math.floor(r() * 20)) out.push({ x, w: 12 + Math.floor(r() * 18), h: 6 + Math.floor(r() * 16) }); return out; })();
  const ripples = (() => { const r = rng(21), out = []; for (let i = 0; i < 46; i++) out.push({ x: Math.floor(r() * RIPPLE_W), y: r(), w: 6 + Math.floor(r() * 16) }); return out; })();
  // snow: flakes in a tile that repeats across the window; each has a depth that sets its size, how fast it
  // falls and how fast it streams past (far ones drift, near ones rush by with the train)
  const SNOW_W = 640, SNOW_H = 480;
  const flakes = (() => { const r = rng(77), out = []; for (let i = 0; i < 230; i++) out.push({ x: r() * SNOW_W, y: r() * SNOW_H, d: r(), ph: r() * 6.283 }); return out; })();
  const stars = (() => { const r = rng(5), out = []; for (let i = 0; i < 70; i++) out.push({ x: Math.floor(r() * STAR_W), y: r(), big: r() < 0.15 }); return out; })();

  // every layer wraps; this draws one copy of it for each repeat that reaches [left, right]
  // Moving layers land on whole *device* pixels, not world pixels: on a 2x screen that halves each step,
  // so a slow layer creeps instead of hopping, and the pixel art stays crisp.
  const snap = (x) => { const k = view.dpr * view.z; return Math.round(x * k) / k; };
  function wrap(left, right, width, offset, fn) {
    const start = Math.floor((left - offset) / width) - 1;
    for (let k = start; k * width + offset < right + width; k++) fn(snap(k * width + offset));
  }

  // ---- what the window shows on each stretch of Line 2: the city, or the Han on its two crossings ----
  // Station k's car-centre sits at q = stationTrack(k) + W/2; world x maps to track q = x + s.track.
  // A picked view (?view=) paints every stretch the same.
  const SCENES = { river: '한강 다리', ground: '지상 고가' };
  const scene = { manual: null };
  function kindAt(q) {
    if (scene.manual) return scene.manual;
    // the real line runs mostly underground; the window shows the city there instead of a blank tunnel
    const { k } = segAt(q - W / 2);
    return RIVER.has(STATIONS[mod(k)]) ? 'river' : 'ground';
  }
  // the visible window split into runs of one kind, edges exact so portals glide with the track
  function spans(s, left, right) {
    const qL = left + s.track, qR = right + s.track;
    const cuts = [qL, qR];
    for (let k = segAt(qL - W / 2).k - 1; k <= segAt(qR - W / 2).k + 1; k++) {
      { const q = stationTrack(k) + W / 2; if (q > qL && q < qR) cuts.push(q); }
    }
    cuts.sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      if (cuts[i + 1] - cuts[i] < 0.5) continue;
      const kind = kindAt((cuts[i] + cuts[i + 1]) / 2);
      const x0 = snap(cuts[i] - s.track), x1 = snap(cuts[i + 1] - s.track);
      if (out.length && out[out.length - 1][2] === kind) out[out.length - 1][1] = x1; else out.push([x0, x1, kind]);
    }
    return out;
  }
  const NEAR_W = 1200;
  const near = (() => { const r = rng(2), out = []; for (let x = 0; x < NEAR_W;) { const w = 30 + Math.floor(r() * 50); out.push({ x, w, h: 14 + Math.floor(r() * 30), alt: r() < 0.5, lit: Array.from({ length: 40 }, () => r()) }); x += w + 6 + Math.floor(r() * 18); } return out; })();

  function drawScenery(g, s, left, right, top, bottom) {
    const runs = spans(s, left, right);
    runs.forEach(([x0, x1, kind]) => {
      g.save(); g.beginPath(); g.rect(x0, top, x1 - x0, bottom - top); g.clip();
      drawOpen(g, s, x0, x1, top, bottom, kind === 'river', right - left);
      if (weather.snow) drawSnow(g, s, x0, x1, top, bottom);
      g.restore();
    });
    drawPlatform(g, s, left, right);
  }

  function drawOpen(g, s, left, right, top, bottom, river, vw) {
    const carTop = CAR_TOP * T, carBot = (CAR_BOT + 1) * T;
    const deck = carTop - 12;              // the railing's foot, beside the car
    const horizon = carTop - 70;           // where the city stands on the river
    const at = (f) => cam.x * (1 - f) - s.track * f; // a layer's offset in world x for parallax factor f

    // sky
    const sg = g.createLinearGradient(0, top, 0, horizon);
    sg.addColorStop(0, P('Top')); sg.addColorStop(1, P('Bottom'));
    g.fillStyle = sg; g.fillRect(left, top, vw, horizon - top + 1);
    // snow: an overcast sky, no sun, moon or stars
    const night = sky.phase === 'night';
    if (weather.snow) { g.fillStyle = night ? C.snowHazeNight : C.snowHazeDay; g.fillRect(left, top, vw, horizon - top + 1); }

    // stars, sun or moon: fixed to the window
    if (night && !weather.snow) {
      g.fillStyle = C.skyStar;
      wrap(left, right, STAR_W, cam.x, (ox) => stars.forEach((st) => {
        const y = Math.round(top + st.y * (horizon - top - 40));
        g.fillRect(ox + st.x, y, st.big ? 2 : 1, st.big ? 2 : 1);
      }));
    }
    const sunX = Math.round(cam.x + vw * (sky.phase === 'morning' ? 0.14 : sky.phase === 'evening' ? 0.5 : sky.phase === 'night' ? 0.28 : 0.56));
    const sunY = Math.round(sky.phase === 'day' ? top + (horizon - top) * 0.25 : sky.phase === 'night' ? top + (horizon - top) * 0.3 : horizon - 26);
    const sunR = sky.phase === 'evening' ? 22 : sky.phase === 'night' ? 11 : 15;
    if (!weather.snow) {
      g.fillStyle = C.skyGlow; g.beginPath(); g.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = P('Sun'); g.beginPath(); g.arc(sunX, sunY, sunR, 0, Math.PI * 2); g.fill();
    }

    // a few clouds by day and at dusk
    if (sky.phase !== 'night' && !weather.snow) {
      g.fillStyle = P('Cloud');
      wrap(left, right, 1100, at(0.01), (ox) => [[120, 0.22, 46], [520, 0.12, 64], [860, 0.32, 38]].forEach(([cx, cy, cw]) => {
        const y = Math.round(top + cy * (horizon - top));
        g.fillRect(ox + cx, y, cw, 6); g.fillRect(ox + cx + 8, y - 5, cw - 20, 5); g.fillRect(ox + cx - 6, y + 4, cw + 10, 4);
      }));
    }

    // Namsan with N Seoul Tower, and the low city in front of it
    wrap(left, right, FAR_W, at(0.02), (ox) => {
      const mx = ox + 320;
      g.fillStyle = P('Far');
      g.beginPath(); g.moveTo(mx - 260, horizon); g.quadraticCurveTo(mx - 120, horizon - 58, mx, horizon - 62); g.quadraticCurveTo(mx + 140, horizon - 56, mx + 280, horizon); g.fill();
      // the tower: shaft, observation pod, antenna
      g.fillStyle = C.skyTower;
      g.fillRect(mx - 2, horizon - 118, 5, 58);
      g.fillRect(mx - 9, horizon - 116, 19, 10);
      g.fillRect(mx - 6, horizon - 106, 13, 3);
      g.fillRect(mx, horizon - 140, 1, 24);
      if (sky.phase === 'night' || sky.phase === 'evening') { g.fillStyle = P('Window'); g.fillRect(mx - 8, horizon - 112, 17, 2); g.fillRect(mx - 1, horizon - 141, 3, 2); }
      g.fillStyle = P('Far');
      farBlocks.forEach((fb) => g.fillRect(ox + fb.x, horizon - fb.h, fb.w, fb.h));
    });

    // the city and 63 Building
    const litShare = sky.phase === 'night' ? 0.55 : sky.phase === 'evening' ? 0.3 : 0;
    wrap(left, right, CITY_W, at(0.05), (ox) => {
      city.forEach((b) => {
        const x = ox + b.x, y = horizon - b.h;
        if (x > right || x + b.w < left) return;
        g.fillStyle = b.alt ? P('Mid2') : P('Mid'); g.fillRect(x, y, b.w, b.h);
        if (weather.snow) { g.fillStyle = snowInk(); g.fillRect(x, y, b.w, 2); }
        let i = 0;
        for (let wy = y + 4; wy < horizon - 4; wy += 7) for (let wx = x + 3; wx < x + b.w - 3; wx += 6) {
          const on = b.lit[i++] < litShare;
          if (on || !litShare) { g.fillStyle = on ? P('Window') : P('Window'); g.globalAlpha = on ? 1 : 0.35; g.fillRect(wx, wy, 2, 3); g.globalAlpha = 1; }
        }
      });
      // 63 Building: a tall gold glass tower that slopes back at the top
      const x = ox + 480, base = horizon, h = 112, w = 34;
      g.fillStyle = P('Gold');
      g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - h + 14); g.lineTo(x + w * 0.55, base - h); g.lineTo(x + w, base - h + 8); g.lineTo(x + w, base); g.fill();
      g.fillStyle = P('Mid'); g.globalAlpha = 0.25;
      for (let k = 6; k < w; k += 7) g.fillRect(x + k, base - h + 16, 1, h - 16);
      g.globalAlpha = 1;
      g.fillStyle = C.skyGlow; g.fillRect(x + 4, base - h + 18, 6, h - 22);
    });

    if (!river) { drawStreets(g, s, left, right, bottom, horizon, deck, carBot, vw, at); return; }
    // the river
    g.fillStyle = P('Water'); g.fillRect(left, horizon, vw, deck - horizon + 1);
    // a far bridge on the river
    wrap(left, right, 1300, at(0.1), (ox) => {
      g.fillStyle = P('Bridge');
      g.fillRect(ox, horizon + 10, 620, 3);
      for (let k = 0; k < 6; k++) {
        const ax = ox + 30 + k * 100;
        g.strokeStyle = P('Bridge'); g.lineWidth = 2;
        g.beginPath(); g.moveTo(ax, horizon + 11); g.quadraticCurveTo(ax + 50, horizon - 6, ax + 100, horizon + 11); g.stroke();
        g.fillRect(ax + 48, horizon + 12, 3, 8);
      }
    });
    // the sun's or the city's light on the water, then the ripples
    g.fillStyle = P('WaterHi');
    for (let y = horizon + 18; y < deck - 2; y += 5) {
      const half = 6 + ((y * 7) % 9);
      g.globalAlpha = sky.phase === 'day' ? 0.35 : 0.7;
      g.fillRect(sunX - half, y, half * 2, 1);
    }
    g.globalAlpha = 0.55;
    wrap(left, right, RIPPLE_W, at(0.3), (ox) => ripples.forEach((rp) => g.fillRect(ox + rp.x, Math.round(horizon + 16 + rp.y * (deck - horizon - 20)), rp.w, 1)));
    g.globalAlpha = 1;

    // the railing beside the track, above and below the car
    const railing = (y0) => {
      g.fillStyle = P('Bridge');
      g.fillRect(left, y0, vw, 3); g.fillRect(left, y0 + 8, vw, 2);
      wrap(left, right, 48, -s.track, (ox) => g.fillRect(ox, y0, 3, 14));
      wrap(left, right, 288, -s.track + 20, (ox) => {
        g.fillRect(ox, y0 - 26, 3, 40); g.fillRect(ox - 4, y0 - 28, 11, 4);
        if (sky.phase !== 'day' && sky.phase !== 'morning') { g.fillStyle = C.skyGlow; g.beginPath(); g.arc(ox + 1, y0 - 24, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = P('Bridge'); }
      });
    };
    railing(deck - 2);
    // below the car: the deck's edge, then the river on the near side
    g.fillStyle = P('Water'); g.fillRect(left, carBot, vw, bottom - carBot + 1);
    g.globalAlpha = 0.55; g.fillStyle = P('WaterHi');
    wrap(left, right, RIPPLE_W, at(0.6) + 300, (ox) => ripples.forEach((rp) => g.fillRect(ox + rp.x, Math.round(carBot + 22 + rp.y * Math.max(10, bottom - carBot - 26)), rp.w + 6, 1)));
    g.globalAlpha = 1;
    g.fillStyle = P('Bridge'); g.fillRect(left, carBot, vw, 8);
    railing(carBot + 10);
  }

  const snowInk = () => (sky.phase === 'night' ? C.snowNight : C.snowDay);
  const fmod = (a, b) => ((a % b) + b) % b;
  function drawSnow(g, s, left, right, top, bottom) {
    const t = performance.now() / 1000;
    g.fillStyle = snowInk();
    flakes.forEach((f) => {
      const pf = 0.15 + 0.85 * f.d;                       // its share of the train's speed, as the layers have
      const size = f.d > 0.86 ? 3 : f.d > 0.45 ? 2 : 1;
      const sway = Math.sin(t * (0.6 + f.d) + f.ph) * (2 + 4 * f.d);
      const x0 = fmod(f.x + sway + cam.x * (1 - pf) - s.track * pf - left, SNOW_W) + left;
      const y0 = fmod(f.y + t * (10 + 26 * f.d) - top, SNOW_H) + top;
      g.globalAlpha = 0.55 + 0.45 * f.d;
      for (let y = y0 - SNOW_H; y < bottom; y += SNOW_H) for (let x = x0 - SNOW_W; x < right; x += SNOW_W) g.fillRect(Math.round(x), Math.round(y), size, size);
    });
    g.globalAlpha = 1;
  }

  function railingAt(g, s, left, right, y0, vw) {
    g.fillStyle = P('Bridge');
    g.fillRect(left, y0, vw, 3); g.fillRect(left, y0 + 8, vw, 2);
    wrap(left, right, 48, -s.track, (ox) => g.fillRect(ox, y0, 3, 14));
    wrap(left, right, 288, -s.track + 20, (ox) => {
      g.fillRect(ox, y0 - 26, 3, 40); g.fillRect(ox - 4, y0 - 28, 11, 4);
      if (sky.phase !== 'day' && sky.phase !== 'morning') { g.fillStyle = C.skyGlow; g.beginPath(); g.arc(ox + 1, y0 - 24, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = P('Bridge'); }
    });
  }

  // on a viaduct over the city: rooftops close by instead of the river, the parapet beside the track
  function drawStreets(g, s, left, right, bottom, horizon, deck, carBot, vw, at) {
    const litShare = sky.phase === 'night' ? 0.6 : sky.phase === 'evening' ? 0.35 : 0;
    g.fillStyle = P('Mid2'); g.fillRect(left, horizon, vw, deck - horizon + 1);
    const roofs = (base, off) => wrap(left, right, NEAR_W, off, (ox) => near.forEach((b) => {
      const x = ox + b.x, y = base - b.h;
      if (x > right || x + b.w < left) return;
      g.fillStyle = b.alt ? P('Mid') : P('Bridge'); g.fillRect(x, y, b.w, b.h);
      if (weather.snow) { g.fillStyle = snowInk(); g.fillRect(x - 1, y - 1, b.w + 2, 3); }
      let i = 0;
      for (let wy = y + 4; wy < base - 3; wy += 8) for (let wx = x + 4; wx < x + b.w - 4; wx += 9) {
        const on = b.lit[i++ % 40] < litShare;
        g.fillStyle = P('Window'); g.globalAlpha = on ? 1 : 0.3; g.fillRect(wx, wy, 4, 3); g.globalAlpha = 1;
      }
    }));
    roofs(deck - 4, at(0.35));
    railingAt(g, s, left, right, deck - 2, vw);
    g.fillStyle = P('Mid2'); g.fillRect(left, carBot, vw, bottom - carBot + 1);
    roofs(bottom + 6, at(0.6) + 400);
    g.fillStyle = P('Bridge'); g.fillRect(left, carBot, vw, 8);
    railingAt(g, s, left, right, carBot + 10, vw);
  }

  // the station on the left side while a stop is near: a platform with screen doors
  function drawPlatform(g, s, left, right) {
    const carTop = CAR_TOP * T;
    [s.n, s.n + 1].forEach((k) => {
    const name = STATIONS[mod(k)];
    const px = snap(stationTrack(k) - s.track);
    if (px > -W - 400 && px < W + 400) {
      const pl = px - 300, pr = px + W + 300;
      const a = Math.max(left, pl), b = Math.min(right, pr);
      if (b > a) {
        const ptop = carTop - 56;
        g.fillStyle = C.subPlatform; g.fillRect(a, ptop, b - a, carTop - ptop - 8);
        g.fillStyle = C.subPlatformTile;
        for (let x = pl; x < pr; x += 48) if (x > left - 48 && x < right) g.fillRect(x, ptop, 2, carTop - ptop - 8);
        g.fillStyle = C.subSafety; g.fillRect(a, carTop - 34, b - a, 8);
        const psdY = carTop - 20;
        g.fillStyle = C.subPsdFrame; g.fillRect(a, psdY, b - a, 10);
        g.fillStyle = C.subPsd; g.fillRect(a, psdY + 2, b - a, 6);
        doorsX.forEach((dx) => {
          const x = px + dx * T;
          if (x + 2 * T < left || x > right) return;
          const open = s.phase === 'dwell' && k === s.n + 1 ? s.doors : 0;
          g.fillStyle = C.subPlatform; g.fillRect(x + 4, psdY, 2 * T - 8, 10);
          g.fillStyle = C.subPsd;
          g.fillRect(snap(x + 4 - open * (T - 6)), psdY + 2, T - 4, 6);
          g.fillRect(snap(x + T + open * (T - 6)), psdY + 2, T - 4, 6);
          g.fillStyle = C.subPsdFrame; g.fillRect(x, psdY - 2, 4, 14); g.fillRect(x + 2 * T - 4, psdY - 2, 4, 14);
        });
        g.textBaseline = 'middle'; g.textAlign = 'center';
        g.font = `700 13px ${FONT}`;
        const pw = Math.max(84, Math.ceil(g.measureText(name).width) + 24);
        for (let j = 0; j < 6; j++) {
          const x = px + (6 + j * 10.5) * T;
          if (x < left - 120 || x > right + 120) continue;
          const y = ptop - 2;
          g.fillStyle = C.subPillar; g.fillRect(x - 3, y - 40, 6, 42);
          g.fillStyle = C.colorPlate; g.fillRect(x + 8, y - 38, pw, 24);
          g.strokeStyle = C.colorInk; g.lineWidth = 2; g.strokeRect(x + 9, y - 37, pw - 2, 22);
          g.fillStyle = C.colorInk; g.fillText(name, x + 8 + pw / 2, y - 25);
        }
        g.textAlign = 'start';
      }
    }
    });
  }

  function drawDoors(g, s) {
    const open = s.doors;
    doorsX.forEach((dx) => [CAR_TOP, CAR_BOT].forEach((row) => {
      const x = dx * T, y = row * T;
      const isPlatformSide = row === CAR_TOP;
      const o = isPlatformSide ? open : 0;
      g.save();
      g.beginPath(); g.rect(x, y, 2 * T, T); g.clip();
      [[-1, x], [1, x + T]].forEach(([dir, px]) => {
        const sx = px + dir * o * (T - 2);
        g.fillStyle = C.subDoor; g.fillRect(sx, y + 6, T, T - 12);
        g.fillStyle = C.subGlass; g.fillRect(sx + 6, y + 11, T - 12, T - 22);
        g.fillStyle = C.subDoorEdge; g.fillRect(dir < 0 ? sx + T - 2 : sx, y + 6, 2, T - 12);
      });
      g.restore();
    }));
  }

  // ---- state ----
  const keys = new Set();
  const cam = { x: 0, y: 0 };
  let view = { w: 0, h: 0, dpr: 1, z: 1 };
  let zoneName = '';
  // window gazing: sit a moment and the view drifts up to the city, and stays there until you stand
  const GAZE = { delay: 0.8, up: 0.42 }; // seconds seated before it starts, share of the view
  let seatedT = 0, gaze = 0;
  const HB = { w: 18, h: 10 };
  const hits = (x, y) => {
    const box = { x: x - HB.w / 2, y: y - HB.h, w: HB.w, h: HB.h };
    return solids.some((s) => box.x < s.x + s.w && box.x + box.w > s.x && box.y < s.y + s.h && box.y + box.h > s.y);
  };

  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // 1.5x only where it lands on whole device pixels (a 2x screen); otherwise 1x, so pixel art never shimmers
    // a phone with the panel open steps back to 0.75 (sprite pixels still land on 3 device pixels) so the city
    // still shows above the car; with the panel away the map is tall enough at full size
    const z = r.height >= 700 && r.width >= 700 && dpr >= 2 ? 1.5 : r.width < 640 && r.height < 560 && dpr >= 2 ? 0.75 : 1;
    view = { w: r.width, h: r.height, dpr, z };
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
  }

  function nearestSeat() {
    let best = null, bd = 46;
    seats.forEach((s) => { const d = Math.hypot(s.x - me.x, s.stand - me.y); if (d < bd) { bd = d; best = s; } });
    return best;
  }
  function sitOrStand() {
    if (me.seat) { me.y = me.seat.stand; me.seat.taken = false; me.seat = null; me.dir = 'down'; syncSit(); return; }
    const s = nearestSeat();
    if (!s) { toast('가까운 자리가 없어요. 의자 앞으로 가서 눌러 주세요'); return; }
    if (s.taken) { toast('이미 다른 승객이 앉은 자리예요'); return; }
    s.taken = true; me.seat = s; me.x = s.x; me.y = s.y; me.dir = s.face; me.target = null; syncSit();
  }
  function syncSit() {
    const b = $('[data-sit]');
    b.setAttribute('aria-pressed', String(!!me.seat));
    b.querySelector('span').textContent = me.seat ? '일어서기' : '앉기';
  }

  function step(dt, s) {
    let dx = 0, dy = 0;
    if (keys.has('left')) dx -= 1;
    if (keys.has('right')) dx += 1;
    if (keys.has('up')) dy -= 1;
    if (keys.has('down')) dy += 1;
    if (me.seat && (dx || dy || me.target)) sitOrStand();

    if (dx || dy) me.target = null;
    else if (me.target) {
      const tx = me.target.x - me.x, ty = me.target.y - me.y, d = Math.hypot(tx, ty);
      if (d < 4) me.target = null; else { dx = tx / d; dy = ty / d; }
    }
    me.moving = !me.seat && !!(dx || dy);
    if (me.moving) {
      const len = Math.hypot(dx, dy);
      const nx = me.x + (dx / len) * SPEED * dt, ny = me.y + (dy / len) * SPEED * dt;
      const bx = hits(nx, me.y), by = hits(me.x, ny);
      if (!bx) me.x = nx;
      if (!by) me.y = ny;
      if (me.target && bx && by) me.target = null;
      me.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      me.walkT += dt;
    } else me.walkT = 0;

    const vw = view.w / view.z, vh = view.h / view.z;
    // whole world pixels only: the camera and the sprite round from the same number, so walking never jitters
    const mx = Math.round(me.x), my = Math.round(me.y);
    cam.x = Math.round(W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, mx - vw / 2)));
    // frame the car low, leaving the rest of the view to the river and the city
    const framed = (CAR_BOT + 1) * T + 44 - vh;
    const baseY = framed <= (CAR_TOP - 1) * T ? framed : Math.max(0, Math.min(H - vh, my - vh / 2));
    seatedT = me.seat && !reduceMotion.matches ? seatedT + dt : 0;
    const want = seatedT > GAZE.delay ? 1 : 0;
    gaze += (want - gaze) * Math.min(1, dt * (want ? 1.1 : 2.2)); // drifts up slowly, comes back a little quicker
    const ease = gaze * gaze * (3 - 2 * gaze);
    // how far up: a share of the view, but never past the sky above the tower (a tall phone already shows it)
    // and the same for either bench: measured from the top bench, so the near and far seats both look out alike
    const skyTop = CAR_TOP * T - 70 - 260;
    const topSeat = (CAR_TOP + 1) * T + 30;
    const room = Math.max(0, Math.min(vh * GAZE.up, baseY - skyTop, baseY + vh - 110 - topSeat));
    cam.y = Math.round(baseY - ease * room);

    const z = zones.find(({ r: [x, y, zw, zh] }) => me.x >= x * T && me.x < (x + zw) * T && me.y - 4 >= y * T && me.y - 4 < (y + zh) * T);
    const name = z ? z.name : '';
    if (name !== zoneName) {
      zoneName = name;
      $('#me-zone').textContent = name || '객차';
      if (z && z.note) showZone(z.note);
    }
    if (me.bubble && performance.now() > me.bubble.until) me.bubble = null;
    updateLed(s);
  }

  function drawPerson(g, p, frame) {
    const set = p.set || me.sprites;
    const img = p.sit ? set.sit[p.dir === 'up' ? 'up' : 'down'] : set.walk[p.dir][frame];
    const x = Math.round(p.x - img.width / 2), y = Math.round(p.y - img.height + 2);
    if (!p.sit) { g.fillStyle = C.avatarShadow; g.beginPath(); g.ellipse(p.x, p.y, 12, 4, 0, 0, Math.PI * 2); g.fill(); }
    g.drawImage(img, x, y);
    return y;
  }

  // ---- screens on the ceiling: route info between ad slots ----
  // Each slide shows for SLIDE_S seconds; neighbouring screens are a slide apart.
  // An ad is { title, body } or { img: 'ads/file.png' } (4:1, e.g. 640x160, reads best); add to ADS to fill a slot.
  const ADS = [
    { title: '광고 자리', body: '이 화면에 광고가 들어가요' },
    { title: '오늘의 지하철', body: '초대 링크로 동료와 같은 지하철에 타요' },
  ];
  ADS.forEach((ad) => { if (ad.img) { ad.image = new Image(); ad.image.src = ad.img; } });
  const SLIDE_S = 6;
  const SCREENS = CARS.flatMap((cx) => [cx + 7.5, cx + 21.5]).map((x) => ({ x: x * T, y: 8.95 * T }));
  const LINE_INK = v('--line-2-ink');
  function drawScreens(g, s, now) {
    const sw = 5 * T, sh = 40;
    SCREENS.forEach((sc, i) => {
      const x = Math.round(sc.x - sw / 2), y = Math.round(sc.y - sh / 2);
      const k = (Math.floor(now / 1000 / SLIDE_S) + i) % (ADS.length + 1);
      g.fillStyle = C.subShade; g.fillRect(x + 3, y + 4, sw, sh);
      g.fillStyle = C.subWallDark; g.fillRect(x - 3, y - 3, sw + 6, sh + 6);
      g.fillStyle = C.ledBg; g.fillRect(x, y, sw, sh);
      g.textBaseline = 'middle'; g.textAlign = 'start';
      if (k === 0) {
        // route slide: the green band, where we are or what comes next
        g.fillStyle = C.line2; g.fillRect(x, y, 6, sh);
        const here = s.phase === 'dwell';
        g.font = `500 10px ${FONT}`; g.fillStyle = C.ledDim;
        g.fillText(here ? '이번 역' : '다음 역', x + 14, y + 12);
        g.font = `700 14px ${FONT}`; g.fillStyle = LINE_INK;
        g.fillText(STATIONS[s.at], x + 14, y + 28, sw - 22);
      } else {
        const ad = ADS[k - 1];
        if (ad.image && ad.image.complete && ad.image.naturalWidth) g.drawImage(ad.image, x, y, sw, sh);
        else {
          g.font = `700 13px ${FONT}`; g.fillStyle = C.ledInk; g.fillText(ad.title, x + 10, y + 13, sw - 20);
          g.font = `500 10px ${FONT}`; g.fillStyle = C.ledDim; g.fillText(ad.body, x + 10, y + 29, sw - 20);
        }
      }
    });
    drawGangwayAds(g, now);
  }

  // Two light boxes on the gangway, above and below the passage, three tiles wide across both end walls.
  // An ad may carry { poster: 'ads/file.png' } (about 1:1, e.g. 352x320) for these; otherwise its words show.
  ADS.forEach((ad) => { if (ad.poster) { ad.posterImage = new Image(); ad.posterImage.src = ad.poster; } });
  const GANG_ADS = [(CAR_TOP + 1) * T + 6, 10 * T + 10].map((y) => ({ x: (GANG - 1) * T + 4, y, w: 3 * T - 8, h: 2.6 * T }));
  function wrapText(g, text, maxW) {
    const lines = [];
    let line = '';
    text.split(' ').forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > maxW) { lines.push(line); line = word; } else line = next;
    });
    if (line) lines.push(line);
    return lines;
  }
  function drawGangwayAds(g, now) {
    GANG_ADS.forEach((p, i) => {
      const ad = ADS[(Math.floor(now / 1000 / SLIDE_S) + i) % ADS.length];
      const x = Math.round(p.x), y = Math.round(p.y), w = Math.round(p.w), h = Math.round(p.h);
      g.fillStyle = C.subWallDark; g.fillRect(x - 3, y - 3, w + 6, h + 6);
      g.fillStyle = C.ledBg; g.fillRect(x, y, w, h);
      if (ad.posterImage && ad.posterImage.complete && ad.posterImage.naturalWidth) { g.drawImage(ad.posterImage, x, y, w, h); return; }
      g.fillStyle = C.line2; g.fillRect(x, y, w, 4);
      g.textAlign = 'start'; g.textBaseline = 'top';
      g.font = `700 12px ${FONT}`; g.fillStyle = C.ledInk;
      const title = wrapText(g, ad.title, w - 14).slice(0, 2);
      title.forEach((l, k) => g.fillText(l, x + 7, y + 12 + k * 15, w - 14));
      g.font = `500 10px ${FONT}`; g.fillStyle = C.ledDim;
      wrapText(g, ad.body, w - 14).slice(0, 3).forEach((l, k) => g.fillText(l, x + 7, y + 16 + title.length * 15 + k * 13, w - 14));
    });
  }

  function draw(s, now) {
    const { dpr, z } = view;
    const vw = view.w / z, vh = view.h / z;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -cam.x * dpr * z, -cam.y * dpr * z);
    ctx.imageSmoothingEnabled = false;
    const left = cam.x, right = cam.x + vw, top = cam.y, bottom = cam.y + vh;
    drawScenery(ctx, s, left, right, top, bottom);

    // the car holds still; only the scenery outside moves
    ctx.save();
    ctx.drawImage(car, 0, 0);
    drawDoors(ctx, s);

    const cycle = [0, 1, 2, 3];
    const people = [...npcs, { ...me, sit: !!me.seat, set: me.sprites, isMe: true }].sort((a, b) => a.y - b.y);
    let meTop = 0;
    people.forEach((p) => {
      let frame = 0;
      if (p.isMe && me.moving) frame = cycle[Math.floor(me.walkT / 0.12) % 4];
      const top0 = drawPerson(ctx, p, frame);
      if (p.isMe) meTop = top0;
    });
    ctx.drawImage(overhead, 0, 0);
    drawScreens(ctx, s, now);

    // name tag and speech bubble, crisp at any zoom
    // the tag sits under your feet; the head stays clear for speech
    const sx = Math.round(me.x), ty = Math.round(me.y) + 4;
    ctx.font = `600 11px ${FONT}`;
    const tw = ctx.measureText(me.name).width + 12;
    ctx.fillStyle = C.colorPlate; ctx.fillRect(sx - tw / 2, ty, tw, 16);
    ctx.strokeStyle = C.colorInk; ctx.lineWidth = 1; ctx.strokeRect(sx - tw / 2 + 0.5, ty + 0.5, tw - 1, 15);
    ctx.fillStyle = C.colorInk; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(me.name, sx, ty + 8.5);
    if (me.bubble) {
      ctx.font = `500 12px ${FONT}`;
      const bw = Math.min(ctx.measureText(me.bubble.text).width + 18, 220);
      const by = meTop - 32;
      ctx.fillStyle = C.colorPlate; ctx.fillRect(sx - bw / 2, by, bw, 26);
      ctx.strokeStyle = C.colorInk; ctx.lineWidth = 1.5; ctx.strokeRect(sx - bw / 2 + 0.75, by + 0.75, bw - 1.5, 24.5);
      ctx.fillStyle = C.colorPlate; ctx.fillRect(sx - 5, by + 24, 10, 5);
      ctx.beginPath(); ctx.moveTo(sx - 5, by + 25); ctx.lineTo(sx, by + 31); ctx.lineTo(sx + 5, by + 25); ctx.stroke();
      ctx.fillStyle = C.colorInk; ctx.fillText(me.bubble.text, sx, by + 13.5, bw - 14);
    }
    ctx.textAlign = 'start';
    ctx.restore();

    drawMinimap();
  }

  // ---- minimap ----
  const mini = $('#minimap');
  const m = mini.getContext('2d');
  function drawMinimap() {
    if ($('#minimap-wrap').hidden) return;
    const sc = mini.width / W;
    const oy = (mini.height - H * sc) / 2;
    m.fillStyle = P('Water'); m.fillRect(0, 0, mini.width, mini.height);
    m.imageSmoothingEnabled = true;
    m.drawImage(car, 0, oy, W * sc, H * sc);
    m.strokeStyle = C.colorAccent; m.lineWidth = 1.5;
    m.strokeRect(Math.max(0, cam.x) * sc, oy + Math.max(0, cam.y) * sc, Math.min(view.w / view.z, W) * sc, Math.min(view.h / view.z, H) * sc);
    m.fillStyle = C.colorAccent; m.fillRect(me.x * sc - 3, oy + me.y * sc - 4, 6, 6);
  }

  // ---- the LED strip above the map ----
  let ledKey = '';
  // open on a first visit; once someone folds it, it stays folded
  let ledOpen = localStorage.getItem('subway:led') !== 'closed';
  function setLed(open) {
    ledOpen = open; ledKey = '';
    $('#led').dataset.open = String(open);
    $('#led-btn').setAttribute('aria-expanded', String(open));
    $('#led-hint').textContent = open ? '노선 접기' : '노선 펼치기';
    $('#route').hidden = !open;
    localStorage.setItem('subway:led', open ? 'open' : 'closed');
  }
  setLed(ledOpen);
  $('#led-btn').addEventListener('click', () => setLed(!ledOpen));
  function updateLed(s) {
    const cur = STATIONS[s.at];
    const open = ledOpen;
    let main, sub;
    // the real running time, counted down in the half minutes the timetable uses
    const half = Math.ceil(s.left / 30), mins = Math.floor(half / 2);
    const left = `${mins ? `${mins}분` : ''}${half % 2 ? `${mins ? ' ' : ''}30초` : ''}`;
    const closing = s.phase === 'dwell' && s.dwellT > TD - 2.4;
    if (open) {
      // the full announcement, as the car's own LED reads it
      if (s.phase === 'dwell') { main = `이번 역은 ${cur}역입니다`; sub = closing ? '문이 닫힙니다' : '내리실 문은 왼쪽입니다'; }
      else if (s.phase === 'brake') { main = `곧 ${cur}역에 도착합니다`; sub = '내리실 문은 왼쪽입니다'; }
      else { main = `다음 역은 ${cur}역입니다`; sub = s.phase === 'depart' ? `${STATIONS[mod(s.at - 1)]}역 출발` : `도착까지 약 ${left}`; }
    } else {
      // one slim line: where, and how long
      if (s.phase === 'dwell') { main = `이번 역 ${cur}`; sub = closing ? '문이 닫혀요' : '정차 중'; }
      else if (s.phase === 'brake') { main = `곧 ${cur}`; sub = '도착'; }
      else { main = `다음 역 ${cur}`; sub = left ? `약 ${left}` : '곧 도착'; }
    }
    const key = main + sub + s.at + open;
    if (key === ledKey) return;
    ledKey = key;
    // the strip map over the doors: two stations back, where we are or are heading, two ahead
    const route = $('#route');
    route.replaceChildren(...[-2, -1, 0, 1, 2].map((d) => {
      const li = document.createElement('li');
      li.textContent = STATIONS[mod(s.at + d)];
      li.className = d < 0 ? (d === -1 && s.phase !== 'dwell' ? 'is-left' : 'is-past') : d === 0 ? (s.phase === 'dwell' ? 'is-here' : 'is-next') : '';
      return li;
    }));
    $('#led-main').textContent = main;
    $('#led-sub').textContent = sub;
  }

  // ---- loop ----
  let last = performance.now();
  // The display's frame period, learned as we go. The train clock moves in whole frames of it, so the
  // jitter in rAF timestamps never turns into a scenery that speeds up and slows down from frame to frame.
  let framePeriod = 1 / 60;
  function loop(now) {
    const raw = (now - last) / 1000;
    last = now;
    if (raw > 0.004 && raw < 0.05) framePeriod += (Math.min(raw, framePeriod * 1.5) - framePeriod) * 0.05;
    const dt = Math.min(0.05, Math.max(1, Math.round(raw / framePeriod)) * framePeriod);
    const hold = reduceMotion.matches;
    if (!hold) train.clock += dt;
    const s = trainState();
    step(dt, s);
    draw(s, now);
    sound.update(hold ? 0 : dt, s.vel, s.vel / VMAX, kindAt(s.track + W / 2) === 'river');
    requestAnimationFrame(loop);
  }

  // ---- input ----
  const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  addEventListener('keydown', (e) => {
    if (typing()) { if (e.key === 'Escape') { document.activeElement.blur(); canvas.focus({ preventScroll: true }); } return; }
    const k = KEYMAP[e.key];
    if (k) { keys.add(k); e.preventDefault(); return; }
    const onMap = document.activeElement === canvas || document.activeElement === document.body;
    if (e.key === 'Enter' && onMap) { e.preventDefault(); openChat(); }
    // e.code, not e.key: with the Korean keyboard on, E arrives as 'ㄷ'
    else if ((e.code === 'Space' || e.code === 'KeyE') && onMap) { e.preventDefault(); if (!e.repeat) sitOrStand(); }
    else if (e.code === 'KeyM') toggle('minimap');
    else if (e.code === 'KeyP') toggle('panel');
    else if (e.code === 'KeyS') setSound(isOn(sound.state) ? { music: 'none', train: false } : lastSound);
  });
  addEventListener('keyup', (e) => { const k = KEYMAP[e.key]; if (k) keys.delete(k); });
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / view.z + cam.x, y = (e.clientY - r.top) / view.z + cam.y;
    if (x < 0 || y < 0 || x > W || y > H) return;
    me.target = { x, y };
    canvas.focus({ preventScroll: true });
  });

  // ---- UI ----
  let zoneTimer, toastTimer;
  function showZone(text) {
    const el = $('#zone'); el.textContent = text; el.classList.add('is-on');
    clearTimeout(zoneTimer); zoneTimer = setTimeout(() => el.classList.remove('is-on'), 2200);
  }
  function toast(text) {
    const el = $('#toast'); el.textContent = text; el.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-on'), 2000);
  }
  function toggle(which) {
    const btn = document.querySelector(`[data-toggle="${which}"]`);
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    if (which === 'minimap') $('#minimap-wrap').hidden = !on;
    if (which === 'panel') { $('#panel').hidden = !on; requestAnimationFrame(resize); syncChatBtn(); }
  }
  function syncChatBtn() {
    const b = $('[data-focus-chat]'), t = $('#tab-chat');
    if (b && t) b.setAttribute('aria-pressed', String(!$('#panel').hidden && t.getAttribute('aria-selected') === 'true'));
  }
  document.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => toggle(b.dataset.toggle)));
  // on a phone the window is the point: start with the panel shut, one tap opens it
  if (matchMedia('(max-width: 40rem)').matches) toggle('panel');
  $('[data-sit]').addEventListener('click', () => { sitOrStand(); canvas.focus({ preventScroll: true }); });

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    const url = new URL(location.href);
    url.searchParams.set('tab', tab.id === 'tab-chat' ? 'chat' : 'people');
    history.replaceState(null, '', url);
    if (focus) tab.focus();
    syncChatBtn();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  selectTab(new URL(location.href).searchParams.get('tab') === 'chat' ? tabs[1] : tabs[0]);
  function openChat() { if ($('#panel').hidden) toggle('panel'); selectTab(tabs[1]); $('#say').focus(); }
  const chatOpen = () => !$('#panel').hidden && tabs[1].getAttribute('aria-selected') === 'true';
  // the dock's chat button is a switch: a second press puts the panel away (and the phone keyboard with it)
  $('[data-focus-chat]').addEventListener('click', () => {
    if (chatOpen()) { $('#say').blur(); toggle('panel'); canvas.focus({ preventScroll: true }); } else openChat();
  });

  const nameInput = $('#me-name');
  nameInput.value = me.name;
  $('#me-label').textContent = me.name;
  $('#me-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = nameInput.value.trim();
    if (!val) { nameInput.focus(); return; }
    me.name = val.slice(0, 10);
    localStorage.setItem('subway:name', me.name);
    $('#me-label').textContent = me.name;
    toast('이름을 바꿨어요');
  });

  $('#say-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#say');
    const text = input.value.trim();
    if (!text) return;
    $('#log-empty')?.remove();
    const now = new Date();
    const li = document.createElement('li');
    const who = document.createElement('span'); who.className = 'log__who'; who.textContent = me.name;
    const time = document.createElement('time'); time.dateTime = now.toISOString(); time.textContent = now.toTimeString().slice(0, 5);
    who.append(time);
    const p = document.createElement('span'); p.className = 'log__text'; p.textContent = text;
    li.append(who, p);
    $('#log').append(li);
    li.scrollIntoView({ block: 'nearest' });
    me.bubble = { text, until: performance.now() + 4000 };
    input.value = '';
  });

  document.querySelectorAll('[data-copy-link]').forEach((b) => b.addEventListener('click', async () => {
    // the link carries the room (line, direction, time slot, boarding station), never one person's own view
    const link = new URL(location.origin + location.pathname);
    ['line', 'dir', 'time', 'from'].forEach((k) => { if (params.get(k)) link.searchParams.set(k, params.get(k)); });
    try { await navigator.clipboard.writeText(link.href); toast('초대 링크를 복사했어요'); }
    catch { toast('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요'); }
  }));

  // ---- the window: view, time of day and weather, all in one menu; each pick rides in the address ----
  // The sky follows Seoul's clock and the view follows where the train is, unless one is picked.
  // The view and the weather are a rider's taste and are kept on the device for the next ride; a time of
  // day is a preview, so every ride starts on Seoul's real clock.
  function updateSky() {
    const t = seoulTime();
    sky.phase = sky.manual || phaseOf(t.h);
    $('#clock').textContent = t.label;
    $('#sky-name').textContent = (sky.manual ? `${PHASES[sky.phase]} 미리보기` : PHASES[sky.phase]) + (weather.snow ? ' · 눈' : '');
  }
  const LOOK = {
    view: { ok: SCENES, keep: true, set: (v) => { scene.manual = v; } },
    sky: { ok: PHASES, set: (v) => { sky.manual = v; } },
    weather: { ok: { snow: '눈' }, keep: true, set: (v) => { weather.snow = v === 'snow'; } },
  };
  const lookBtn = $('#look-btn'), lookMenu = $('#look-menu');
  {
    const q = new URL(location.href).searchParams;
    Object.entries(LOOK).forEach(([k, { ok, keep, set }]) => {
      const v = q.get(k) || (keep ? localStorage.getItem('subway:' + k) : null);
      if (!v || !ok[v]) return;
      set(v);
      lookMenu.querySelector(`[name="${k}"][value="${v}"]`).checked = true;
    });
  }
  lookMenu.addEventListener('change', (e) => {
    const k = e.target.name, v = e.target.value || null;
    LOOK[k].set(v);
    if (LOOK[k].keep) { if (v) localStorage.setItem('subway:' + k, v); else localStorage.removeItem('subway:' + k); }
    const url = new URL(location.href);
    if (v) url.searchParams.set(k, v); else url.searchParams.delete(k);
    history.replaceState(null, '', url);
    updateSky();
  });
  updateSky();
  setInterval(updateSky, 20000);

  // ---- the room: which train this is, from the boarding screen's choice ----
  {
    // one room for all of Line 2 for now; a ?time= slot still names its own train when rooms split later
    const slot = /^\d{2}:\d{2}$/.test(params.get('time') || '') ? params.get('time') : null;
    const end = slot ? (() => { const m = Number(slot.slice(0, 2)) * 60 + Number(slot.slice(3)) + 30; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; })() : '';
    // the room is the line for now; direction, a time slot and later a channel join it as rooms split
    $('#room').textContent = `${LINE.name}${params.get('dir') ? ` ${LINE.dirs[DIR]}` : ''}${slot ? ` ${slot}~${end}` : ''}`;
    document.title = `${$('#room').textContent}: 오늘의 지하철`;
    canvas.setAttribute('aria-label', canvas.getAttribute('aria-label').replace('내선순환', LINE.dirs[DIR]));
  }

  // ---- a word on the way in, and one on the way out ----
  const greet = $('#greet');
  const say = (text, ms) => { greet.textContent = text; greet.classList.add('is-on'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => greet.classList.remove('is-on'), ms); };
  // on screen as long as the car notice (showZone), so the two leave together
  const NOTICE_MS = 2200;
  // getting off: the whole screen answers at once with the send-off, then the boarding screen
  const OFF_MS = 1300;
  document.querySelectorAll('[data-get-off]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const href = a.href, off = $('#farewell');
    sound.fadeOut(OFF_MS / 1000);
    off.hidden = false;
    requestAnimationFrame(() => off.classList.add('is-on'));
    setTimeout(() => { location.href = href; }, OFF_MS);
  }));

  // ---- sound: off until asked; the choice is remembered, and comes back with the first touch ----
  // music (none, the piano made here, or recorded pieces) and the train's own sound are picked apart
  const sound = window.MadangSound;
  const soundBtn = $('#sound-btn'), soundMenu = $('#sound-menu');
  const MUSIC = ['none', 'synth', 'tracks'];
  const savedMusic = MUSIC.includes(localStorage.getItem('subway:music')) ? localStorage.getItem('subway:music') : 'none';
  const savedTrain = localStorage.getItem('subway:train') === 'on';
  let lastSound = savedMusic !== 'none' || savedTrain ? { music: savedMusic, train: savedTrain } : { music: 'none', train: true };
  const isOn = (st) => st.train || st.music !== 'none';
  function syncSoundUI(st) {
    soundBtn.setAttribute('aria-pressed', String(isOn(st)));
    soundMenu.querySelector(`[name="music"][value="${st.music}"]`).checked = true;
    soundMenu.querySelector('[name="train"]').checked = st.train;
  }
  function setSound(next) {
    sound.set(next);
    const st = sound.state;
    if (isOn(st)) lastSound = st;
    localStorage.setItem('subway:music', st.music);
    localStorage.setItem('subway:train', st.train ? 'on' : 'off');
    syncSoundUI(st);
  }
  sound.onTrack((t) => {
    const p = $('#sound-now');
    p.hidden = !t;
    if (t) { p.replaceChildren(Object.assign(document.createElement('strong'), { textContent: `${t.by}, ${t.title}` }), Object.assign(document.createElement('span'), { textContent: `연주 ${t.player}, 퍼블릭 도메인` })); }
  });
  // a button and the menu it opens: one open at a time, shut by Escape or a touch anywhere else
  function popover(btn, menu) {
    const open = (on) => {
      menu.hidden = !on;
      btn.setAttribute('aria-expanded', String(on));
      if (on) menu.querySelector(':checked').focus({ preventScroll: true });
    };
    btn.addEventListener('click', () => open(menu.hidden));
    menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); open(false); btn.focus(); } });
    document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !btn.parentElement.contains(e.target)) open(false); });
  }
  if (!sound.supported) soundBtn.disabled = true;
  popover(soundBtn, soundMenu);
  popover(lookBtn, lookMenu);
  soundMenu.addEventListener('change', (e) => setSound(e.target.name === 'train' ? { train: e.target.checked } : { music: e.target.value }));
  // a browser starts sound only from a gesture: a ride that had it on resumes it with the first one
  syncSoundUI({ music: savedMusic, train: savedTrain });
  soundBtn.setAttribute('aria-pressed', 'false');
  if (isOn({ music: savedMusic, train: savedTrain })) {
    const resume = () => { if (!isOn(sound.state)) setSound({ music: savedMusic, train: savedTrain }); };
    addEventListener('pointerdown', resume, { once: true, capture: true });
    addEventListener('keydown', resume, { once: true, capture: true });
  }

  // ---- start ----
  new ResizeObserver(resize).observe(stage);
  resize();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    repaintPeople();
    paintCar();
    $('#loading').hidden = true;
    say('오늘도 좋은 하루 보내세요', NOTICE_MS); // with the first frame, when the car notice also appears
    requestAnimationFrame((t) => { last = t; loop(t); });
    canvas.focus({ preventScroll: true });
  });

})();
