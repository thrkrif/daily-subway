/* 오늘의 지하철 · the boarding screen
   Line 2's loop drawn as a stadium, the way Seoul's own line maps draw it. Each station sits where the
   real inner-circle running time puts it, starting at 영등포구청 on the west and running clockwise;
   the Han crosses under the two bridges, 당산철교 and 잠실철교. */
(() => {
  const LINE = window.MADANG_LINES && window.MADANG_LINES.line2;
  const svg = document.querySelector('#route-map');
  if (!svg || !LINE) return;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent = svg) => {
    const n = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent.append(n);
    return n;
  };

  // the stadium: two straights joined by half circles
  const L = 230, R = 770, CY = 220, RAD = 150;
  const STRAIGHT = R - L, ARC = Math.PI * RAD, PERIM = 2 * STRAIGHT + 2 * ARC;
  const arcPt = (cx, a) => ({ x: cx + RAD * Math.cos(a), y: CY + RAD * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
  // a walk round the loop from the west point, clockwise (screen y points down):
  // the west arc's upper half, the top straight, the east arc, the bottom straight, the west arc's lower half
  const parts = [
    { len: ARC / 2, pt: (u) => arcPt(L, Math.PI + u * (Math.PI / 2)) },
    { len: STRAIGHT, pt: (u) => ({ x: L + u * STRAIGHT, y: CY - RAD, nx: 0, ny: -1 }) },
    { len: ARC, pt: (u) => arcPt(R, -Math.PI / 2 + u * Math.PI) },
    { len: STRAIGHT, pt: (u) => ({ x: R - u * STRAIGHT, y: CY + RAD, nx: 0, ny: 1 }) },
    { len: ARC / 2, pt: (u) => arcPt(L, Math.PI / 2 + u * (Math.PI / 2)) },
  ];
  function point(s) {
    s = ((s % PERIM) + PERIM) % PERIM;
    for (const p of parts) { if (s <= p.len) return p.pt(s / p.len); s -= p.len; }
    return parts[0].pt(0);
  }

  // where each station falls: cumulative running time, scaled to the loop
  const N = LINE.stations.length;
  const gaps = LINE.stations.map((_, i) => LINE.run[LINE.stations[(i + 1) % N]]);
  const total = gaps.reduce((a, b) => a + b, 0);
  let acc = 0;
  const pos = LINE.stations.map((_, i) => { const s = (acc / total) * PERIM; acc += gaps[i]; return s; });
  const posOf = (name) => pos[LINE.stations.indexOf(name)];
  const between = (a, b) => { const sa = posOf(a); let sb = posOf(b); if (sb < sa) sb += PERIM; return point((sa + sb) / 2); };

  // the Han: in from the west between 당산 and 합정, out to the east between 강변 and 잠실나루
  const w = between('당산', '합정'), e = between('강변', '잠실나루');
  el('path', { class: 'rm__river', d: `M -20 ${w.y + 36} C 120 ${w.y + 30}, ${w.x - 40} ${w.y}, ${w.x} ${w.y} S 420 ${CY + 14}, 520 ${CY + 20} S ${e.x - 40} ${e.y}, ${e.x} ${e.y} S 980 ${e.y + 30}, 1020 ${e.y + 36}` });
  el('text', { class: 'rm__river-name', x: 500, y: CY + 54, 'text-anchor': 'middle' }).textContent = '한강';

  // the line itself
  el('path', { class: 'rm__line', d: `M ${L} ${CY - RAD} H ${R} A ${RAD} ${RAD} 0 0 1 ${R} ${CY + RAD} H ${L} A ${RAD} ${RAD} 0 0 1 ${L} ${CY - RAD} Z` });

  // the two bridges, named inside the loop where the line meets the river
  [[w, '당산철교', 1], [e, '잠실철교', -1]].forEach(([p, name, side]) => {
    el('text', { class: 'rm__bridge', x: p.x + side * 20, y: p.y + 4, 'text-anchor': side > 0 ? 'start' : 'end' }).textContent = name;
  });

  // stations: a dot each; names for the ones people steer by, set outside the loop
  const NAMED = ['당산', '합정', '홍대입구', '신촌', '시청', '동대문역사문화공원', '왕십리', '건대입구', '잠실', '삼성', '강남', '사당', '서울대입구', '신림', '구로디지털단지', '신도림'];
  // on a phone the map is a third its size: only these keep their names, set larger
  const KEY = ['당산', '홍대입구', '시청', '왕십리', '잠실', '강남', '사당', '신도림'];
  LINE.stations.forEach((name, i) => {
    const p = point(pos[i]);
    const named = NAMED.includes(name);
    el('circle', { class: named ? 'rm__stop rm__stop--named' : 'rm__stop', cx: p.x, cy: p.y, r: named ? 6 : 4 });
    if (!named) return;
    const lx = p.x + p.nx * 18, ly = p.y + p.ny * 18;
    const anchor = Math.abs(p.nx) < 0.35 ? 'middle' : p.nx > 0 ? 'start' : 'end';
    // baselines by side, so the names clear the line at any font size: below hangs, sides centre
    const base = p.ny < -0.35 ? 'alphabetic' : p.ny > 0.35 ? 'hanging' : 'central';
    el('text', { class: KEY.includes(name) ? 'rm__name rm__name--key' : 'rm__name', x: lx, y: ly, 'text-anchor': anchor, 'dominant-baseline': base }).textContent = name;
  });
})();

/* The first screen follows the line picked: the round sign (its number and colour), the title, and the
   photograph when that line has one. Only 2호선 runs today; 1호선 and 수인분당선 switch on by setting
   open: true in lines.js and taking the disabled off their radio. */
(() => {
  const LINES = window.MADANG_LINES;
  const form = document.querySelector('#ticket');
  if (!LINES || !form) return;
  const $ = (s) => document.querySelector(s);
  const hero = $('.hero'), badge = $('#line-badge'), title = $('#line-title');
  const photo = $('#line-photo'), credit = $('#line-credit');
  function show(key) {
    const line = LINES[key];
    if (!line) return;
    hero.dataset.tone = line.tone;
    badge.textContent = line.badge;
    badge.toggleAttribute('data-long', line.badge.length > 2);
    title.textContent = `${line.name} 열차`;
    const p = line.photo;
    if (!p) return; // keep the last picture until the line has its own
    photo.src = `${p.base}-1280.jpg`;
    photo.srcset = [960, 1280, 1920].map((w) => `${p.base}-${w}.jpg ${w}w`).join(', ');
    photo.alt = p.alt;
    credit.replaceChildren('사진: ', Object.assign(document.createElement('a'), { href: p.credit.href, textContent: p.credit.by }), `, ${p.credit.license}, 위키미디어 공용`);
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'line') show(e.target.value); });
  show(form.line.value);
})();
